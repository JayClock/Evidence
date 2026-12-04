import {
  formatBusinessQuantity,
  type DomainGraph,
  type FlowStepTrace,
} from '@evidence-poc/evidence-model-core';
import {
  compactCanonicalJson,
  type AttributeAST,
} from '@evidence-poc/evidence-schema';
import type { DocumentCardField, StoryScene } from './types.js';

/** Use the wall clock and offset declared by the example, not the machine's timezone. */
export const businessDate = (value: string): string | undefined => {
  const parts =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/iu.exec(
      value,
    );
  if (!parts || !Number.isFinite(Date.parse(value))) return undefined;
  const [, year, month, day, minute, second, zone] = parts;
  return `${year}年${Number(month)}月${Number(day)}日${minute ? ` ${minute}${second === '00' ? '' : `:${second}`} ${zone?.toUpperCase() === 'Z' ? 'UTC' : `UTC${zone}`}` : ''}`;
};

export const documentReferenceOf = ({
  values,
}: FlowStepTrace): string | undefined => {
  for (const value of [values.ref, values.id]) {
    if (
      typeof value === 'string' &&
      value.trim() &&
      !/^[a-f0-9]{32,}$/iu.test(value)
    )
      return value;
  }
  return undefined;
};

export function businessTextValue(
  value: string,
  field: Pick<AttributeAST, 'name' | 'valueType' | 'source'>,
  graph?: DomainGraph,
  referenceLabel?: (ref: string) => string | undefined,
): string {
  const date = businessDate(value);
  if (date) return date;
  if (
    field.name !== 'id' &&
    field.name !== 'ref' &&
    (field.valueType === 'id' ||
      (field.valueType === 'list' && field.name.endsWith('_ids')) ||
      field.source?.kind === 'preceding-evidence' ||
      value.includes('#'))
  ) {
    return (
      referenceLabel?.(value) ??
      graph?.getEntity(value)?.label ??
      (/^(?:[^#]+#|[a-f0-9]{32,}$)/iu.test(value) ? '关联单据待明确' : value)
    );
  }
  return /^[a-f0-9]{32,}$/iu.test(value) ? '未提供业务编号' : value;
}

export const buildStoryDocument = (
  step: FlowStepTrace,
  graph: DomainGraph | undefined,
  referenceLabel: (ref: string) => string | undefined,
): StoryScene['documentCard'] => {
  const attributes = new Map(
    graph
      ?.attributesOf(step.entityId)
      .map((attribute) => [attribute.name, attribute]),
  );

  const displayValue = (
    value: unknown,
    attribute: AttributeAST | undefined,
    name: string,
  ): string => {
    if (value === null) return '未填写';
    if (typeof value === 'boolean') return value ? '是' : '否';
    if (
      attribute?.valueType === 'money' ||
      attribute?.valueType === 'int' ||
      attribute?.valueType === 'uint'
    ) {
      const money = formatBusinessQuantity(attribute, value, 'symbol');
      if (money) return money;
    }
    if (Array.isArray(value))
      return value
        .map((item: unknown) => displayValue(item, attribute, name))
        .join('、');
    if (typeof value !== 'string') return compactCanonicalJson(value);
    return businessTextValue(
      value,
      attribute ?? { name },
      graph,
      referenceLabel,
    );
  };
  const priority = (name: string): number => {
    const attribute = attributes.get(name);
    if (attribute?.timeRole)
      return { start: 2, deadline: 3, occurrence: 4 }[attribute.timeRole];
    if (attribute?.valueType === 'timestamp' || attribute?.valueType === 'date')
      return 4;
    const value = step.values[name];
    if (
      attribute?.valueType === 'id' ||
      (attribute?.valueType === 'list' && name.endsWith('_ids')) ||
      (typeof value === 'string' &&
        value.includes('#') &&
        referenceLabel(value))
    )
      return 1;
    if (
      attribute?.keyData ||
      ['money', 'int', 'uint', 'decimal', 'double', 'enum'].includes(
        attribute?.valueType ?? '',
      )
    )
      return 0;
    return 5;
  };
  const fields = Object.keys(step.values)
    .filter((name) => name !== 'id' && name !== 'ref')
    .sort()
    .sort((a, b) => priority(a) - priority(b))
    .map((name): DocumentCardField => {
      const attribute = attributes.get(name);
      const note =
        attribute?.derivedByRuleRef &&
        graph?.getRule(attribute.derivedByRuleRef)?.label;
      return {
        name,
        label: attribute?.label ?? name,
        value: displayValue(step.values[name], attribute, name),
        ...(note && { note }),
      };
    });
  return { title: step.entityLabel, fields };
};
