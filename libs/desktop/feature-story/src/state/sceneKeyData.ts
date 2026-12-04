import type {
  DocumentCardField,
  StoryScene,
} from '@evidence-poc/evidence-agent/browser';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import {
  classifyKeyDataSource,
  KEY_DATA_SOURCE_LABELS,
} from '@evidence-poc/evidence-schema';

/** Merge modeled key fields and their sources into the projected document card. */
export function sceneKeyData(
  graph: DomainGraph,
  scene: StoryScene,
): readonly DocumentCardField[] {
  const entity = graph.getEntity(scene.activity.workObject.entityId);
  const fields = new Map(
    scene.documentCard.keyAttributes.map((field) => [field.name, field]),
  );
  if (entity) {
    for (const attribute of entity.attributes ?? []) {
      if (!attribute.keyData) continue;
      const field = fields.get(attribute.name);
      const { source, derivedByRuleRef } = attribute;
      let origin: string =
        KEY_DATA_SOURCE_LABELS[classifyKeyDataSource(entity, attribute)];
      if (derivedByRuleRef) {
        origin = graph.getRule(derivedByRuleRef)?.label ?? '派生规则待核对';
      } else if (source && 'entityRef' in source) {
        const provider = graph.getEntity(source.entityRef);
        const input = graph.attribute(source.entityRef, source.attribute);
        origin =
          provider && input
            ? `《${provider.label}》 · ${input.label}`
            : '引用字段待核对';
      }
      fields.set(attribute.name, {
        name: attribute.name,
        label: attribute.label,
        value: field?.value ?? '示例未提供',
        sourceOrigin: origin,
      });
    }
  }
  return [...fields.values()];
}
