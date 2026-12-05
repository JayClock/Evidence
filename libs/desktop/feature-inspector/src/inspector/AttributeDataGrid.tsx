import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  Badge,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import { fieldFor } from '@evidence-poc/evidence-api/delivery';
import { buildKeyDataLedger } from '@evidence-poc/evidence-model-core';
import type { EntityAST, TimeRole } from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { ApiFieldBadge } from './ApiFieldBadge';
import { DerivedRuleSection } from './DerivedRuleSection';
import { FieldSourceEditor } from './FieldSourceEditor';
import { KeyDataProvenanceView } from './KeyDataProvenanceView';

const timeLabels: Record<TimeRole, string> = {
  start: '开始时间',
  deadline: '截止时间',
  occurrence: '发生时刻',
};
const columns = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2';
type AttributeFocus = { readonly name: string };
const originLabels = {
  caller: '外部入参',
  derived: '服务端派生',
  'service-id': '服务端生成',
  'service-time': '服务端打点',
  'service-value': '服务端派生',
} satisfies Record<ReturnType<typeof fieldFor>['reason'], string>;

export function AttributeDataGridCard({
  entity,
  graph,
  quickMutate,
  onDispatchIntent,
  selectedAttribute,
  attributeFocus = null,
}: Pick<RightInspectorProps, 'graph' | 'quickMutate' | 'onDispatchIntent'> & {
  entity: EntityAST;
  selectedAttribute?: string | null;
  attributeFocus?: AttributeFocus | null;
}) {
  const [disclosures, setDisclosures] = useState<
    ReadonlyMap<string, { open: boolean; focus: AttributeFocus | null }>
  >(new Map());
  const selectedRow = useRef<HTMLLIElement>(null);
  const selectedTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (attributeFocus) {
      selectedTrigger.current?.focus({ preventScroll: true });
      selectedTrigger.current?.scrollIntoView?.({ block: 'nearest' });
    } else {
      selectedRow.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [attributeFocus, selectedAttribute]);
  const entries = useMemo(
    () =>
      new Map(
        buildKeyDataLedger(graph.document)
          .entries.filter((entry) => entry.entityRef === entity.id)
          .map((entry) => [entry.attribute, entry]),
      ),
    [graph.document, entity.id],
  );
  const attributes = entity.attributes ?? [];
  return (
    <Card asChild className="shrink-0 overflow-hidden bg-background">
      <section aria-label="字段清单">
        <div className={cn(columns, 'bg-muted px-2 py-1.5 font-medium')}>
          <span>字段名 / 类型</span>
          <span>来源锁 · API</span>
        </div>
        {attributes.length === 0 && (
          <p className="p-2 text-muted-foreground">未声明业务属性</p>
        )}
        <ul>
          {attributes.map((attribute) => {
            const entry = entries.get(attribute.name);
            const field = fieldFor(attribute, graph, entity.id);
            const source = entry?.decisionOwed
              ? '待确认'
              : field.reason === 'service-value' &&
                  entity.category === 'participant'
                ? '领域只读'
                : originLabels[field.reason];
            const selected =
              attribute.name === (attributeFocus?.name ?? selectedAttribute);
            const focus =
              attributeFocus?.name === attribute.name ? attributeFocus : null;
            const disclosure = disclosures.get(attribute.name);
            return (
              <Collapsible
                asChild
                key={attribute.name}
                open={
                  (focus !== null && focus !== disclosure?.focus) ||
                  (disclosure?.open ?? false)
                }
                onOpenChange={(open) =>
                  setDisclosures((current) =>
                    new Map(current).set(attribute.name, { open, focus }),
                  )
                }
              >
                <li
                  ref={selected ? selectedRow : undefined}
                  data-attribute-name={attribute.name}
                  aria-current={selected || undefined}
                  className={cn(
                    'border-t border-border',
                    selected && 'bg-accent',
                  )}
                >
                  <CollapsibleTrigger
                    ref={focus ? selectedTrigger : undefined}
                    className={cn(
                      columns,
                      'group w-full px-2 py-2 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    )}
                    aria-label={`${attribute.name} 字段详情`}
                  >
                    <span className="flex min-w-0 items-center gap-1">
                      <ChevronRight
                        className="size-3 shrink-0 group-data-[state=open]:rotate-90"
                        aria-hidden="true"
                      />
                      <code className="wrap-anywhere">
                        {field.name}: {field.valueType}
                      </code>
                    </span>
                    <span className="flex flex-wrap justify-end gap-0.5">
                      <Badge
                        variant={
                          source === '待确认'
                            ? 'warning'
                            : field.reason === 'caller'
                              ? 'outline'
                              : 'info'
                        }
                      >
                        {source}
                      </Badge>
                      <ApiFieldBadge field={field} />
                    </span>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="flex flex-col gap-1.5 border-t border-border bg-surface px-2.5 py-2">
                    <p className="wrap-anywhere">
                      <strong>{attribute.label}</strong>
                      {attribute.timeRole &&
                        ` · ${timeLabels[attribute.timeRole]}`}
                      {attribute.keyData && ' · 核心要素'}
                    </p>
                    <p className="wrap-anywhere text-secondary-foreground">
                      {attribute.meaning}
                    </p>
                    <DerivedRuleSection
                      entity={entity}
                      graph={graph}
                      attribute={attribute}
                    />
                    <KeyDataProvenanceView
                      entity={entity}
                      attribute={attribute}
                      graph={graph}
                      entry={entry}
                    />
                    {(quickMutate || onDispatchIntent) &&
                      entity.category === 'evidence' &&
                      attribute.keyData && (
                        <FieldSourceEditor
                          graph={graph}
                          entity={entity}
                          attribute={attribute}
                          quick={quickMutate}
                          onDispatchIntent={onDispatchIntent}
                        />
                      )}
                  </CollapsibleContent>
                </li>
              </Collapsible>
            );
          })}
        </ul>
      </section>
    </Card>
  );
}
