import type { DomainStorySource } from '@evidence/desktop-feature-story';
import type { DomainGraph, FlowScenarioTrace } from '@evidence/model-core';
import { isAttributeSourceReference } from '@evidence/schema';

export function domainStorySources(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  contextRef: string,
  entityRef?: string,
): DomainStorySource[] {
  const sources: DomainStorySource[] = [];
  const entityFields = graph.getEntity(entityRef ?? '')?.attributes ?? [];
  for (const flow of flows) {
    if (flow.source !== 'authored' || flow.journey) continue;
    for (const step of flow.steps) {
      if (step.origin !== 'local') continue;
      const attributes = graph.getEntity(step.entityId)?.attributes ?? [];
      const fields = new Set<string>();
      for (const field of entityFields) {
        if (
          isAttributeSourceReference(field.source) &&
          field.source.entityRef === step.entityId
        )
          fields.add(field.source.attribute);
      }
      for (const { name, source } of attributes) {
        if (
          entityRef &&
          isAttributeSourceReference(source) &&
          source.entityRef === entityRef
        )
          fields.add(name);
      }
      const locate = (fieldName?: string, fieldLabel?: string) => {
        sources.push({
          flowId: flow.flowId,
          stepRef: step.ref,
          fieldName,
          label: `${flow.flowTitle} · 第 ${step.sequence} 步 · ${step.entityLabel}${fieldName ? ` · ${fieldLabel ?? fieldName}` : ''}`,
        });
      };
      if (fields.size) {
        for (const field of attributes) {
          if (fields.has(field.name)) locate(field.name, field.label);
        }
      } else if (
        step.contextRef === contextRef ||
        step.entityId === entityRef
      ) {
        locate();
      }
    }
  }
  return sources;
}
