import {
  type DomainGraph,
  type FlowScenarioTrace,
  validateAttributeSource,
} from '@evidence/model-core';
import {
  canonicalStepRef,
  isEvidenceEntity,
  isRoleEntity,
  type AttributeAST,
} from '@evidence/schema';

export interface SupportingStoryTarget {
  flowId: string;
  stepRef: string;
  label: string;
  fieldName: string;
  fieldLabel: string;
  candidate: boolean;
}

export interface SupportingCredential {
  id: string;
  label: string;
  terms: readonly string[];
  targets: readonly SupportingStoryTarget[];
}

export interface SupportingService {
  id: string;
  label: string;
  terms: readonly string[];
  credentials: readonly SupportingCredential[];
}

export function supportingStorySources(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
): SupportingService[] {
  const entities = new Map(
    graph.entities().map((entity) => [entity.id, entity]),
  );
  const relationships = graph.relationships();
  const authoredValues = new Map(
    graph.document.stories.flatMap((story) =>
      story.steps.map(
        (step) => [canonicalStepRef(story.id, step.id), step.values] as const,
      ),
    ),
  );
  const referenceIds = (id: string) =>
    new Set([
      ...graph
        .incoming(id)
        .filter(({ kind }) => kind === 'references')
        .map(({ sourceRef }) => sourceRef),
      ...graph
        .outgoing(id)
        .filter(({ kind }) => kind === 'references')
        .map(({ targetRef }) => targetRef),
    ]);
  const steps = flows.flatMap((flow) =>
    flow.source === 'authored' && !flow.journey
      ? flow.steps.flatMap((step) => {
          const entity = entities.get(step.entityId);
          if (step.origin !== 'local' || !isEvidenceEntity(entity)) return [];
          const fields = graph
            .attributesOf(entity.id)
            .filter(
              ({ name }) =>
                name !== 'id' &&
                name !== 'ref' &&
                Object.hasOwn(step.values, name),
            );
          return [{ flow, step, entity, fields }];
        })
      : [],
  );
  const target = (
    { flow, step }: (typeof steps)[number],
    field: AttributeAST,
    candidate: boolean,
  ): SupportingStoryTarget => ({
    flowId: flow.flowId,
    stepRef: step.ref,
    label: `${flow.flowTitle} · 第 ${step.sequence} 步 · ${step.entityLabel} · ${field.label}`,
    fieldName: field.name,
    fieldLabel: field.label,
    candidate,
  });
  const services: SupportingService[] = [];
  for (const service of entities.values()) {
    if (
      !isRoleEntity(service) ||
      (service.kind !== 'context' && service.kind !== 'third_party')
    )
      continue;
    const credentialIds = referenceIds(service.id);
    for (const edge of graph.outgoing(service.id)) {
      if (edge.kind === 'plays_role') credentialIds.add(edge.targetRef);
    }
    const credentials: SupportingCredential[] = [];
    const coveredOutputs = new Set<AttributeAST>();
    for (const id of credentialIds) {
      const credential = entities.get(id);
      if (
        !isEvidenceEntity(credential) &&
        !(isRoleEntity(credential) && credential.kind === 'evidence')
      )
        continue;
      const linkedEvidence = referenceIds(id);
      const outputs = new Set(
        graph.attributesOf(id).flatMap((field) => {
          const source = field.source;
          return source?.kind === 'capability-output' &&
            source.roleRef === service.id &&
            !validateAttributeSource(credential, field, entities, relationships)
            ? [JSON.stringify([source.operation, source.output])]
            : [];
        }),
      );
      const targets = steps.flatMap((entry) => {
        const { entity, fields } = entry;
        const linked = linkedEvidence.has(entity.id) || entity.id === id;
        const bound = graph.attributesOf(entity.id).filter((field) => {
          const source = field.source;
          if (source?.kind === 'reference' && source.entityRef === id)
            return !validateAttributeSource(
              entity,
              field,
              entities,
              relationships,
            );
          if (
            linked &&
            source?.kind === 'capability-output' &&
            source.roleRef === service.id &&
            outputs.has(JSON.stringify([source.operation, source.output])) &&
            !validateAttributeSource(entity, field, entities, relationships)
          ) {
            coveredOutputs.add(field);
            return true;
          }
          return false;
        });
        if (bound.length)
          return fields
            .filter((field) => bound.includes(field))
            .map((field) => target(entry, field, false));
        if (!linked) return [];
        // A document relationship alone leaves field provenance unspecified.
        const values = authoredValues.get(entry.step.ref);
        if (!values) return [];
        return fields
          .filter(
            ({ name, source, derivedByRuleRef }) =>
              Object.hasOwn(values, name) && !source && !derivedByRuleRef,
          )
          .map((field) => target(entry, field, true));
      });
      credentials.push({
        id,
        label: credential.label,
        terms: [id, credential.key, credential.name],
        targets,
      });
    }
    for (const operation of service.capabilities ?? []) {
      const targets = steps.flatMap((entry) =>
        entry.fields.flatMap((field) => {
          const source = field.source;
          return source?.kind === 'capability-output' &&
            source.roleRef === service.id &&
            source.operation === operation.name &&
            !coveredOutputs.has(field) &&
            !validateAttributeSource(
              entry.entity,
              field,
              entities,
              relationships,
            )
            ? [target(entry, field, false)]
            : [];
        }),
      );
      if (targets.length)
        credentials.push({
          id: operation.name,
          label: operation.label,
          terms: [operation.name],
          targets,
        });
    }
    if (credentials.length)
      services.push({
        id: service.id,
        label: service.label,
        terms: [service.id, service.key, service.name],
        credentials,
      });
  }
  return services;
}
