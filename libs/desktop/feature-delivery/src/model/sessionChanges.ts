import type { ModelDiff } from '@evidence/model-core';
import { KEY_DATA_SOURCE_LABELS } from '@evidence/schema';
import type { DeliveryStoryFlow } from '@evidence/desktop-contracts/delivery';

interface Difference {
  field: string;
  before: unknown;
  after: unknown;
}

interface SessionChange {
  key: string;
  name: string;
  category: string;
  change: string;
  differences: Difference[];
  entityId?: string;
  locations: {
    flowId: string;
    label: string;
    stepRef?: string;
    fieldName?: string;
  }[];
}

const kinds = {
  added: '新增',
  removed: '删除',
  modified: '修改',
  unchanged: '未变化',
};

function changedFields(item: {
  fields?: readonly string[];
  base?: object;
  target?: object;
}): Difference[] {
  if (!item.fields?.length)
    return [{ field: '内容', before: item.base, after: item.target }];
  return item.fields.map((field) => ({
    field,
    before: item.base && Reflect.get(item.base, field),
    after: item.target && Reflect.get(item.target, field),
  }));
}

export function sessionChanges(
  diff: ModelDiff,
  flows: readonly DeliveryStoryFlow[],
) {
  const changes: SessionChange[] = [];
  const groups = [
    { label: '业务边界', items: diff.contexts },
    { label: '业务对象', items: diff.entities },
    { label: '业务关系', items: diff.relationships },
    { label: '业务规则', items: diff.rules },
    { label: '故事与流程', items: diff.stories },
  ];
  const fieldLocations = (entityId: string, fieldName: string) =>
    flows.flatMap((flow) =>
      flow.steps
        .filter(
          (step) =>
            step.workObjectRef === entityId &&
            (flow.journey || step.origin === 'local'),
        )
        .map((step) => ({
          flowId: flow.storyId,
          stepRef: step.ref,
          fieldName,
          label: flow.title + ' · 第 ' + step.sequence + ' 步 · ' + fieldName,
        })),
    );
  for (const { label, items } of groups) {
    for (const item of items) {
      if (item.changeType === 'unchanged') continue;
      const locations: SessionChange['locations'] = [];
      const differences = changedFields(item);
      if ('attributeDiffs' in item && item.attributeDiffs?.length) {
        if (!item.fields?.length && item.changeType === 'modified')
          differences.length = 0;
        for (const attribute of item.attributeDiffs) {
          if (attribute.changeType === 'unchanged') continue;
          differences.push({
            field: attribute.label + ' · ' + attribute.name,
            before: attribute.base,
            after: attribute.target,
          });
          if (attribute.target)
            locations.push(...fieldLocations(item.id, attribute.name));
        }
      }
      if ('baseExpression' in item || 'targetExpression' in item) {
        if (!item.fields?.length || item.fields.includes('expression')) {
          const expression = {
            field: 'expression',
            before: item.baseExpression,
            after: item.targetExpression,
          };
          const index = differences.findIndex((d) => d.field === 'expression');
          if (index >= 0) differences[index] = expression;
          else if (item.baseExpression !== item.targetExpression)
            differences.unshift(expression);
        }
      }
      if ('title' in item && item.target) {
        const flow = flows.find((flow) => flow.storyId === item.id);
        if (flow) {
          const base = item.base && 'steps' in item.base ? item.base.steps : [];
          const target = 'steps' in item.target ? item.target.steps : [];
          for (const step of target) {
            const previous = base.find((entry) => entry.id === step.id);
            if (JSON.stringify(previous) === JSON.stringify(step)) continue;
            for (const binding of flow.steps.filter(
              (s) => s.storyId === item.id && s.stepId === step.id,
            )) {
              locations.push({
                flowId: item.id,
                stepRef: binding.ref,
                label:
                  '第 ' + binding.sequence + ' 步 · ' + binding.workObjectLabel,
              });
            }
          }
          if (!locations.length)
            locations.push({ flowId: item.id, label: flow.title });
        }
      }
      changes.push({
        key: label + ':' + item.id,
        name: 'title' in item ? item.title : item.label,
        category: label,
        change: kinds[item.changeType],
        differences,
        locations,
        entityId: 'category' in item && item.target ? item.id : undefined,
      });
    }
  }
  for (const entry of diff.keyData) {
    const decision = (owed?: boolean) =>
      owed === undefined ? undefined : owed ? '待决' : '已确定';
    changes.push({
      key: JSON.stringify(['keyData', entry.entityRef, entry.attribute]),
      category: '关键数据',
      name: entry.label,
      change: kinds[entry.changeType],
      differences: [
        {
          field: entry.attribute,
          before: entry.baseSource && KEY_DATA_SOURCE_LABELS[entry.baseSource],
          after:
            entry.targetSource && KEY_DATA_SOURCE_LABELS[entry.targetSource],
        },
        {
          field: '来源决议',
          before: decision(entry.baseDecisionOwed),
          after: decision(entry.targetDecisionOwed),
        },
        {
          field: '表达式',
          before: entry.baseExpression,
          after: entry.targetExpression,
        },
      ],
      locations: entry.targetSource
        ? fieldLocations(entry.entityRef, entry.attribute)
        : [],
      entityId: entry.targetSource ? entry.entityRef : undefined,
    });
  }
  return changes;
}
