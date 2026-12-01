import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import { FieldSourceEditor } from './FieldSourceEditor';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { EntityAST, TimeRole } from '@evidence-poc/evidence-schema';
import {
  buildKeyDataLedger,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  Button,
  cn,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@evidence-poc/desktop-ui-kit';
import { ApiFieldBadge } from './ApiFieldBadge';
import { DerivedRuleSection } from './DerivedRuleSection';
import { KeyDataProvenanceView } from './KeyDataProvenanceView';

interface AttributeDataGridProps {
  entity: EntityAST;
  graph: DomainGraph;
  quickMutate?: CanvasQuickMutatorActions;
  onOpenStudio?: () => void;
  selectedAttribute?: string | null;
}

const TIME_ROLE_LABELS: Record<TimeRole, string> = {
  start: '开始时间',
  deadline: '截止时间',
  occurrence: '发生时刻',
};

/** A compact attribute table with expandable source and rule details. */
export const AttributeDataGrid = ({
  entity,
  graph,
  onOpenStudio,
  quickMutate,
  selectedAttribute = null,
}: AttributeDataGridProps) => {
  const selectedRow = useRef<HTMLTableRowElement>(null);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  useEffect(() => {
    selectedRow.current?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedAttribute]);

  const entries = useMemo(
    () =>
      buildKeyDataLedger(graph.document).entries.filter(
        (entry) => entry.entityRef === entity.id,
      ),
    [graph.document, entity.id],
  );
  const decisionOwed = entries.filter((entry) => entry.decisionOwed).length;
  const entryByAttribute = useMemo(
    () => new Map(entries.map((entry) => [entry.attribute, entry])),
    [entries],
  );
  const attributes = entity.attributes ?? [];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-muted-foreground">
        <span data-ledger-summary={entity.id}>
          核心要素 {entries.length} 项
          {decisionOwed > 0 ? ` · ${decisionOwed} 项依据待确认` : ''}
        </span>
        {onOpenStudio !== undefined && attributes.length > 0 ? (
          <Button
            size="xs"
            variant="outline"
            type="button"
            onClick={onOpenStudio}
            className="rounded border border-border px-1.5 py-0.5 hover:border-primary hover:text-foreground"
            title="查看核心要素台账（Alt+L）"
          >
            ⛶ 要素台账
          </Button>
        ) : null}
      </div>
      {attributes.length === 0 ? (
        <p className="text-muted-foreground">未声明业务属性</p>
      ) : (
        <div className="overflow-hidden rounded border border-border bg-surface">
          <table className="w-full table-fixed border-collapse text-left text-[10px]">
            <caption className="sr-only">{entity.label}的属性清单</caption>
            <thead className="bg-background text-secondary-foreground">
              <tr>
                <th scope="col" className="w-[42%] px-1.5 py-1 font-medium">
                  属性名
                </th>
                <th scope="col" className="px-1.5 py-1 font-medium">
                  业务名称 / 类型
                </th>
                <th scope="col" className="w-10 px-1.5 py-1 font-medium">
                  要素
                </th>
              </tr>
            </thead>
            {attributes.map((attribute) => {
              const {
                name,
                label,
                required,
                timeRole,
                derivedByRuleRef,
                keyData,
                meaning,
                valueType,
              } = attribute;
              const open = expanded.has(name);
              const selected = name === selectedAttribute;
              return (
                <Collapsible
                  key={name}
                  asChild
                  open={open}
                  onOpenChange={(nextOpen) =>
                    setExpanded((current) => {
                      const next = new Set(current);
                      if (nextOpen) next.add(name);
                      else next.delete(name);
                      return next;
                    })
                  }
                >
                  <tbody>
                    <tr
                      data-attribute-name={name}
                      ref={selected ? selectedRow : undefined}
                      aria-current={selected || undefined}
                      className={cn(
                        'border-t border-border/70 align-top',
                        selected ? 'bg-accent' : open && 'bg-background',
                      )}
                    >
                      <th scope="row" className="px-1.5 py-1 font-normal">
                        <CollapsibleTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            aria-label={`${name} ${open ? '收起' : '展开'}`}
                            className="flex min-h-6 w-full items-center gap-1 text-left text-foreground hover:text-primary"
                          >
                            <span aria-hidden="true" className="shrink-0">
                              {open ? '▼' : '▶'}
                            </span>
                            <code className="wrap-anywhere">{name}</code>
                          </Button>
                        </CollapsibleTrigger>
                        <div className="flex flex-wrap items-center gap-1">
                          <ApiFieldBadge
                            attribute={attribute}
                            entityRef={entity.id}
                            graph={graph}
                          />
                          {timeRole !== undefined ? (
                            <span className="text-secondary-foreground">
                              {TIME_ROLE_LABELS[timeRole]}
                            </span>
                          ) : null}
                          {derivedByRuleRef !== undefined ? (
                            <span className="text-primary">派生</span>
                          ) : null}
                        </div>
                      </th>
                      <td className="px-1.5 py-1">
                        <p className="wrap-anywhere text-secondary-foreground">
                          {label}
                        </p>
                        <p className="wrap-anywhere text-muted-foreground">
                          <code>{valueType ?? 'string'}</code>
                          {required === true ? ' · 必填' : ''}
                        </p>
                      </td>
                      <td className="px-1.5 py-1 text-secondary-foreground">
                        {keyData === true ? '核心' : '—'}
                      </td>
                    </tr>
                    <CollapsibleContent asChild>
                      <tr>
                        <td
                          colSpan={3}
                          className="border-t border-border bg-background px-2 py-1.5"
                        >
                          <div className="flex flex-col gap-1">
                            <p className="wrap-anywhere whitespace-pre-wrap text-secondary-foreground">
                              {meaning}
                            </p>
                            <KeyDataProvenanceView
                              entity={entity}
                              attribute={attribute}
                              graph={graph}
                              entry={entryByAttribute.get(name)}
                            />
                            {quickMutate &&
                              entity.category === 'evidence' &&
                              attribute.keyData && (
                                <FieldSourceEditor
                                  graph={graph}
                                  entity={entity}
                                  attribute={attribute}
                                  quick={quickMutate}
                                />
                              )}
                            <DerivedRuleSection
                              entity={entity}
                              graph={graph}
                              attribute={attribute}
                            />
                          </div>
                        </td>
                      </tr>
                    </CollapsibleContent>
                  </tbody>
                </Collapsible>
              );
            })}
          </table>
        </div>
      )}
    </div>
  );
};
