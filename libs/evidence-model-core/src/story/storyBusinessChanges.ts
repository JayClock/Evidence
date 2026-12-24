import {
  compactCanonicalJson,
  equalJsonData,
  isFulfillmentRequest,
  isStoryValueOfType,
  type AttributeAST,
} from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import { formatBusinessQuantity } from '../trace/businessQuantity.js';
import { businessDate, receiptFieldValue } from './storyDocument.js';
import type {
  StoryBusinessChange,
  StoryStateChangeObservation,
} from './types.js';

const lifecycleLabels: Readonly<Record<string, string>> = {
  open: '待履约',
  completed: '已完成',
  breached: '已违约',
};

function displayValue(attribute: AttributeAST, value: unknown) {
  const text =
    formatBusinessQuantity(attribute, value, 'symbol') ??
    (typeof value === 'string'
      ? value === ''
        ? '（空字符串）'
        : attribute.valueType === 'date' || attribute.valueType === 'timestamp'
          ? (businessDate(value) ?? value)
          : value
      : compactCanonicalJson(value));
  return receiptFieldValue(attribute, value, text);
}

export function projectStoryBusinessChanges(
  graph: DomainGraph,
  stepRef: string,
  observations?: readonly StoryStateChangeObservation[],
): readonly StoryBusinessChange[] | undefined {
  if (!observations?.length) return;
  const rows = new Map<string, StoryBusinessChange | undefined>();
  for (const observation of observations) {
    const { entityRef, instanceId, field, before, after, source } = observation;
    if (
      source.stepRef !== stepRef ||
      !instanceId.trim() ||
      before == null ||
      after == null ||
      equalJsonData(before, after)
    )
      continue;
    const entity = graph.getEntity(entityRef);
    if (!entity) continue;
    let row: StoryBusinessChange;
    if (source.kind === 'offline-lifecycle') {
      if (
        !isFulfillmentRequest(entity) ||
        field !== 'requestState' ||
        typeof before !== 'string' ||
        typeof after !== 'string' ||
        !Object.hasOwn(lifecycleLabels, before) ||
        !Object.hasOwn(lifecycleLabels, after)
      )
        continue;
      row = {
        ...observation,
        entityLabel: entity.label,
        fieldLabel: '履约请求状态',
        beforeLabel: lifecycleLabels[before]!,
        afterLabel: lifecycleLabels[after]!,
      };
    } else {
      const attribute = graph.attribute(entityRef, field);
      if (
        !attribute ||
        !isStoryValueOfType(before, attribute.valueType) ||
        !isStoryValueOfType(after, attribute.valueType)
      )
        continue;
      const previous = displayValue(attribute, before);
      const next = displayValue(attribute, after);
      row = {
        ...observation,
        entityLabel: entity.label,
        fieldLabel: attribute.label,
        beforeLabel: previous.value,
        afterLabel: next.value,
        ...(previous.unit &&
          previous.unit === next.unit && {
            unit: previous.unit,
          }),
      };
    }
    const key = JSON.stringify([entityRef, instanceId, field]);
    const prior = rows.get(key);
    if (!rows.has(key)) rows.set(key, row);
    else if (
      !prior ||
      !equalJsonData(prior.before, before) ||
      !equalJsonData(prior.after, after)
    ) {
      // Different pairs without an established ordering are ambiguous, not a net change.
      rows.set(key, undefined);
    }
  }
  const changes = [...rows.values()].filter((row) => row !== undefined);
  return changes.length ? changes : undefined;
}
