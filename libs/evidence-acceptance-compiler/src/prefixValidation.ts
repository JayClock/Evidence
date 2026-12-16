import type { BoundStoryStep } from '@evidence/api/delivery';
import type { DomainGraph } from '@evidence/model-core';
import type { ValidationResult } from '@evidence/schema';

type PrefixCheck = (
  step: BoundStoryStep,
  causalEntities: readonly string[],
  flowId: string,
) => Readonly<ValidationResult['issues']>;

/** Match diagnostics to the evidence, inputs, actors and rules used by one receipt. */
export function prefixValidation(
  graph: DomainGraph,
  issues: Readonly<ValidationResult['issues']>,
): PrefixCheck {
  const model = graph.document;
  return (
    step: BoundStoryStep,
    causalEntities: readonly string[],
    flowId: string,
  ) => {
    if (!issues.length) return [];
    const refs = new Set([...causalEntities, step.source.actorRef]);
    if (step.source.targetActorRef) refs.add(step.source.targetActorRef);
    const dependencyRefs = new Set(refs);
    for (const id of refs) {
      for (const rule of graph.rulesAffecting(id)) {
        dependencyRefs.add(rule.id);
        for (const binding of Object.values(rule.bindings)) {
          if ('ref' in binding) dependencyRefs.add(binding.ref);
        }
      }
    }
    for (const id of dependencyRefs) {
      const entity = graph.getEntity(id);
      if (!entity) continue;
      if ('contextRef' in entity) dependencyRefs.add(entity.contextRef);
      if (entity.category === 'context') {
        for (const root of entity.rootRefs ?? []) dependencyRefs.add(root);
      }
      if (entity.category === 'evidence') {
        if (entity.responsibleRoleRef)
          dependencyRefs.add(entity.responsibleRoleRef);
        for (const role of [
          ...(entity.roleRefs ?? []),
          ...(entity.callbackRoleRefs ?? []),
        ])
          dependencyRefs.add(role);
      }
      for (const field of entity.attributes ?? []) {
        if (field.source?.kind === 'reference')
          dependencyRefs.add(field.source.entityRef);
        if (field.source?.kind === 'capability-output')
          dependencyRefs.add(field.source.roleRef);
        if (field.derivedByRuleRef) dependencyRefs.add(field.derivedByRuleRef);
      }
      for (const edge of graph.outgoing(id)) {
        if (
          edge.kind !== 'references' ||
          (edge.flowKind ?? 'primary') !== 'primary'
        )
          continue;
        dependencyRefs.add(edge.id);
        dependencyRefs.add(edge.targetRef);
      }
    }
    return issues.filter(({ path, objectId, code }) => {
      // Readiness reports resolved sample values separately, with field-level gaps.
      if (
        (code === 'story.value' ||
          code === 'story.input.required' ||
          code === 'story.observation.required') &&
        /^stories\[\d+\]\.steps\[\d+\]\.values\./u.test(path)
      )
        return false;
      const storyPath = /^stories\[(\d+)\](?:\.steps\[(\d+)\])?/u.exec(path);
      if (storyPath) {
        const story = model.stories[Number(storyPath[1])];
        return (
          story?.id === step.storyId &&
          (storyPath[2] === undefined ||
            story.steps[Number(storyPath[2])]?.id === step.stepId)
        );
      }
      return (
        objectId === undefined ||
        objectId === flowId ||
        dependencyRefs.has(objectId)
      );
    });
  };
}
