import { useMemo, useState } from 'react';
import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import { Badge } from '@evidence/desktop-ui-kit';
import type { DeliveryField } from '@evidence/fulfillment';
import {
  buildKeyDataLedger,
  type DomainGraph,
  type KeyDataEntry,
} from '@evidence/model-core';
import type { EntityAST } from '@evidence/schema';
import { ChevronRight } from 'lucide-react';
import { ApiFieldBadge } from './ApiFieldBadge';
import { DerivedRuleSection } from './DerivedRuleSection';
import { FieldSourceEditor } from './FieldSourceEditor';
import { KeyDataProvenanceView } from './KeyDataProvenanceView';

const originLabels = {
  caller: '调用方入参',
  derived: '服务端派生',
  'service-time': '服务端打点',
  'service-id': '服务端生成',
  'service-value': '服务端赋值',
} satisfies Record<DeliveryField['reason'], string>;

type FieldActions = {
  quickMutate?: Pick<CanvasQuickMutatorActions, 'lockRequestInput'>;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
};

export function ContractFieldList({
  fields,
  graph,
  entity,
  output,
  selectedField,
  ...actions
}: FieldActions & {
  fields: readonly DeliveryField[];
  graph?: DomainGraph;
  entity?: EntityAST;
  output: boolean;
  selectedField?: string;
}) {
  const entries = useMemo(() => {
    if (!graph || !entity?.attributes?.some(({ keyData }) => keyData)) return;
    return new Map(
      buildKeyDataLedger(graph.document)
        .entries.filter(({ entityRef }) => entityRef === entity.id)
        .map((entry) => [entry.attribute, entry]),
    );
  }, [graph, entity]);
  const title = output ? '输出字段' : '字段契约与来源锁';
  return (
    <section aria-label={title} className="space-y-1.5">
      <h4 className="font-semibold">{title}</h4>
      {fields.length === 0 && <p className="text-muted-foreground">无</p>}
      <div className="space-y-1">
        {fields.map((field) => (
          <ContractField
            key={field.name}
            field={field}
            selected={selectedField === field.name}
            graph={graph}
            entity={entity}
            output={output}
            entry={entries?.get(field.name)}
            {...actions}
          />
        ))}
      </div>
    </section>
  );
}

function ContractField({
  field,
  selected,
  graph,
  entity,
  output,
  entry,
  quickMutate,
  onDispatchIntent,
}: FieldActions & {
  field: DeliveryField;
  selected?: boolean;
  graph?: DomainGraph;
  entity?: EntityAST;
  output: boolean;
  entry?: KeyDataEntry;
}) {
  const [open, setOpen] = useState(false);
  const attribute = entity?.attributes?.find(({ name }) => name === field.name);
  const source = entry?.decisionOwed
    ? '待确认'
    : output && field.reason === 'caller'
      ? '输出'
      : originLabels[field.reason];
  return (
    <details
      data-story-field={field.name}
      tabIndex={-1}
      aria-current={selected || undefined}
      className="group rounded-md border border-border bg-surface aria-current:border-primary"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-1 px-2 py-1.5 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <span className="flex min-w-0 items-center gap-1 wrap-anywhere">
          <ChevronRight
            className="size-3 shrink-0 group-open:rotate-90"
            aria-hidden="true"
          />
          <span>
            <code className="font-medium">{field.name}</code>
            <code className="text-muted-foreground">: {field.valueType}</code>
            {field.label !== field.name && (
              <span className="ml-1.5 text-muted-foreground">
                {field.label}
              </span>
            )}
          </span>
        </span>
        <span className="flex flex-wrap gap-1">
          <Badge
            variant={
              entry?.decisionOwed
                ? 'warning'
                : field.reason === 'caller'
                  ? 'outline'
                  : 'info'
            }
          >
            {source}
          </Badge>
          <ApiFieldBadge field={field} readOnly={output} />
        </span>
      </summary>
      {open && (
        <div className="space-y-2 border-t border-border bg-muted/30 p-2 wrap-anywhere">
          <p>{field.meaning || field.label}</p>
          {field.ruleRef &&
            (graph &&
            entity &&
            attribute &&
            graph.derivationRule(entity.id, attribute.name) ? (
              <DerivedRuleSection
                entity={entity}
                graph={graph}
                attribute={attribute}
              />
            ) : (
              <p>
                派生规则 · <code>{field.ruleExpression ?? field.ruleRef}</code>
              </p>
            ))}
          {graph && entity && attribute && (
            <>
              <KeyDataProvenanceView
                entity={entity}
                graph={graph}
                attribute={attribute}
                entry={entry}
              />
              {!output &&
                entity.category === 'evidence' &&
                attribute.keyData &&
                field.reason !== 'service-id' &&
                field.reason !== 'service-time' &&
                (quickMutate || onDispatchIntent) && (
                  <FieldSourceEditor
                    graph={graph}
                    entity={entity}
                    attribute={attribute}
                    quick={quickMutate}
                    onDispatchIntent={onDispatchIntent}
                  />
                )}
            </>
          )}
        </div>
      )}
    </details>
  );
}
