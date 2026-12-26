import {
  buildStoryDependencyGraph,
  storyLineage,
} from '../queries/storyLineage.js';
import { equalJsonData, type DomainModelDocument } from '@evidence/schema';
import { quantitativeKeyDataKind } from '../keyData/quantitativeKeyData.js';

/** Validate modeled quantitative sources using the causal receipts in the rehearsal. */
export function storyBusinessEvidenceErrors(
  model: DomainModelDocument,
): string[] {
  const stories = new Map(model.stories.map((story) => [story.id, story]));
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const graph = buildStoryDependencyGraph(stories.values());
  return model.stories.flatMap((story) => {
    const { steps, fixtures } = storyLineage(stories, story.id, graph);
    const facts = new Map([
      ...fixtures.map(
        ({ ref, fixture }) =>
          [
            ref,
            {
              entityId: fixture.workObjectRef,
              values: fixture.values,
              causes: fixture.dependsOn ?? [],
            },
          ] as const,
      ),
      ...steps.map(
        ({ ref, step }) =>
          [
            ref,
            {
              entityId: step.workObjectRef,
              values: step.values,
              causes: step.basedOn,
            },
          ] as const,
      ),
    ]);
    return steps.flatMap(({ ref, step, origin }) => {
      if (origin !== 'local') return [];
      const fields = entities.get(step.workObjectRef)?.attributes ?? [];
      const references = fields.filter(
        (field) =>
          field.source?.kind === 'reference' && quantitativeKeyDataKind(field),
      );
      if (!references.length) return [];
      const lineage = new Set(step.basedOn);
      for (const prior of lineage)
        for (const ancestor of facts.get(prior)?.causes ?? [])
          lineage.add(ancestor);
      return references.flatMap(({ name, label, source }) => {
        if (source?.kind !== 'reference' || !Object.hasOwn(step.values, name))
          return [];
        const values = [...lineage].flatMap((prior) => {
          const fact = facts.get(prior);
          return fact?.entityId === source.entityRef &&
            Object.hasOwn(fact.values, source.attribute)
            ? [fact.values[source.attribute]]
            : [];
        });
        if (
          !values.length ||
          values.some((value) => equalJsonData(value, step.values[name]))
        )
          return [];
        return [`${ref}: 「${label}」和用于核对的前置单据数值不一致。`];
      });
    });
  });
}
