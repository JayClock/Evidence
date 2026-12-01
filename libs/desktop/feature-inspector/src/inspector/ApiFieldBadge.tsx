import { fieldFor } from '@evidence-poc/evidence-api/delivery';
import type { AttributeAST } from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';

export const ApiFieldBadge = ({
  attribute,
  entityRef,
  graph,
}: {
  attribute: AttributeAST;
  entityRef: string;
  graph: DomainGraph;
}) => {
  const field = fieldFor(attribute, graph, entityRef);
  const label =
    field.reason === 'derived'
      ? '按公式计算'
      : field.reason === 'service-time'
        ? '自动记录时间'
        : field.reason === 'service-value'
          ? '服务端提供'
          : '填写要素';
  const title =
    field.reason === 'derived'
      ? (field.ruleRef && graph.getRule(field.ruleRef)?.label) ||
        '计算规则待确认'
      : field.reason === 'service-time'
        ? '办理时自动记录此时刻。'
        : field.reason === 'service-value'
          ? '建档时由服务端填充。'
          : '办理时按业务规则填写。';
  return (
    <span
      aria-label={`${attribute.label}：${label}`}
      title={title}
      className={`rounded px-1 text-[8px] ${field.reason === 'derived' ? 'bg-info-subtle text-info' : field.reason === 'service-time' ? 'bg-success-subtle text-success' : 'bg-muted text-secondary-foreground'}`}
    >
      {field.reason === 'derived'
        ? '🔒 '
        : field.reason === 'service-time'
          ? '◷ '
          : ''}
      {label}
    </span>
  );
};
