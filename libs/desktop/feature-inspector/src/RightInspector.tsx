import { useEffect, useMemo, useState } from 'react';
import { Button, SelectField, SelectItem } from '@evidence-poc/desktop-ui-kit';

import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import { InlineName } from './inspector/InlineName';
import { MultiSelectionSummary } from './inspector/MultiSelectionSummary';
import { RelationshipInspector } from './inspector/RelationshipInspector';
import type { EntityAST } from '@evidence-poc/evidence-schema';
import {
  getInspectorGroups,
  type InspectorPropertyDefinition,
} from './inspector/registry.js';
import {
  responsibleRoleOptions,
  type DomainGraph,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';

import { RelationshipFlowSection } from './inspector/RelationshipFlowSection';
import { AttributeDataGrid } from './inspector/AttributeDataGrid';
import { FulfillmentPairSection } from './inspector/FulfillmentPairSection';
import { KeyDataLedgerSheet } from './inspector/KeyDataLedgerSheet';
import { InvariantRulesSection } from './inspector/InvariantRulesSection';

export interface RightInspectorProps {
  devMode: boolean;
  ledgerHeaderAction?: React.ReactNode;
  routes?: readonly { entityRef: string; method: string; path: string }[];
  exposedCouplingCount?: number;
  onOpenDelivery?: () => void;
  onPlayStory?: (storyId?: string) => void;
  active?: boolean;
  gateReport?: {
    blockCount: number;
    warnCount: number;
    isStageGateReady: boolean;
    breakingChangeCount?: number;
  } | null;
  graph: DomainGraph;
  selection: ModelSelection;
  quickMutate?: CanvasQuickMutatorActions;
  onSelectNode?: (id: string) => void;
  selectionActions?: React.ReactNode;
}

import { BusinessOverviewPane } from './inspector/BusinessOverviewPane';
import { DevOverviewPane } from './inspector/DevOverviewPane';
import { footerClass, paneClass } from './inspector/InspectorCard';

const fieldValue = (entity: EntityAST, field: string): unknown =>
  (entity as unknown as Record<string, unknown>)[field];

/** Schema-driven entity inspection inside the workbench’s right pane. */
export const RightInspector = ({
  devMode,
  ledgerHeaderAction,
  routes,
  exposedCouplingCount,
  onOpenDelivery,
  onPlayStory,
  active = true,
  gateReport = null,
  graph,
  selection,
  quickMutate,
  onSelectNode,
  selectionActions,
}: RightInspectorProps) => {
  if (selection.kind === 'relationship') {
    const edge = graph.getRelationship(selection.edgeId);
    if (edge)
      return (
        <div className={paneClass}>
          <RelationshipInspector
            devMode={devMode}
            graph={graph}
            edge={edge}
            quick={quickMutate}
            onSelectNode={onSelectNode}
          />
        </div>
      );
  }
  if (selection.kind === 'entities') {
    if (graph.getEntity(selection.primaryId) && selection.nodeIds.length > 1)
      return (
        <div className={paneClass}>
          <MultiSelectionSummary
            graph={graph}
            ids={selection.nodeIds}
            actions={selectionActions}
          />
        </div>
      );
    const entity = graph.getEntity(selection.primaryId);
    if (entity)
      return (
        <SelectedInspector
          key={`${entity.id}:${devMode}`}
          devMode={devMode}
          routes={routes}
          ledgerHeaderAction={ledgerHeaderAction}
          entity={entity}
          active={active}
          graph={graph}
          quickMutate={quickMutate}
          selection={selection}
        />
      );
  }
  return devMode ? (
    <DevOverviewPane
      graph={graph}
      routes={routes}
      gateReport={gateReport}
      exposedCouplingCount={exposedCouplingCount}
      onOpenDelivery={onOpenDelivery}
    />
  ) : (
    <BusinessOverviewPane graph={graph} onPlayStory={onPlayStory} />
  );
};

const SelectedInspector = ({
  devMode,
  ledgerHeaderAction,
  routes,
  entity,
  active,
  graph,
  selection,
  quickMutate,
}: RightInspectorProps & {
  selection: Extract<ModelSelection, { kind: 'entities' }>;
  entity: EntityAST;
  active: boolean;
}) => {
  const [studioOpen, setStudioOpen] = useState(false);
  const attributeCount = entity.attributes?.length ?? 0;

  useEffect(() => {
    if (!devMode || !active || attributeCount === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !event.altKey ||
        event.code !== 'KeyL' ||
        (target instanceof Element &&
          target.closest(
            'input, textarea, select, [contenteditable="true"], [role="dialog"]',
          ))
      )
        return;
      event.preventDefault();
      setStudioOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [devMode, active, attributeCount]);

  return (
    <>
      <div className={paneClass}>
        {devMode && (
          <div className="flex min-w-0 items-baseline gap-2 text-muted-foreground">
            <span>对象编号</span>
            <code title={entity.id} className="min-w-0 truncate">
              {entity.id}
            </code>
          </div>
        )}
        {entity.sourceSnippet === undefined ? null : (
          <section
            aria-label="依据条款原文"
            className="flex flex-col gap-1.5 rounded-md border border-border bg-background p-3"
          >
            <h3 className="font-semibold">依据条款原文</h3>
            <p className="text-secondary-foreground wrap-anywhere whitespace-pre-wrap">
              {entity.sourceSnippet.text}
            </p>
            <p className="wrap-anywhere text-muted-foreground">
              {entity.sourceSnippet.locator ?? '未记录定位信息'}
            </p>
          </section>
        )}
        {devMode ? (
          <>
            <InspectorBody
              graph={graph}
              entity={entity}
              quickMutate={quickMutate}
              selectedAttribute={selection.attributeName}
              onOpenStudio={() => setStudioOpen(true)}
            />
            {routes?.some((route) => route.entityRef === entity.id) && (
              <section>
                <h3>关联接口</h3>
                <ul>
                  {routes
                    .filter((route) => route.entityRef === entity.id)
                    .map((route) => (
                      <li key={`${route.method} ${route.path}`}>
                        <code>
                          {route.method} {route.path}
                        </code>
                      </li>
                    ))}
                </ul>
              </section>
            )}
          </>
        ) : (
          <BusinessCard
            graph={graph}
            entity={entity}
            quickMutate={quickMutate}
          />
        )}
      </div>
      {devMode && attributeCount > 0 && (
        <footer className={footerClass}>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full justify-between"
            onClick={() => setStudioOpen(true)}
          >
            <span className="truncate">查看核心要素台账</span>
            <kbd className="shrink-0 text-[10px] text-muted-foreground">
              Alt+L
            </kbd>
          </Button>
        </footer>
      )}
      {devMode && active && studioOpen ? (
        <KeyDataLedgerSheet
          headerAction={ledgerHeaderAction}
          entity={entity}
          graph={graph}
          initialAttribute={selection.attributeName}
          onClose={() => setStudioOpen(false)}
        />
      ) : null}
    </>
  );
};

function BusinessCard({
  entity,
  graph,
  quickMutate,
}: Pick<RightInspectorProps, 'graph' | 'quickMutate'> & { entity: EntityAST }) {
  const role =
    entity.category === 'evidence' && entity.kind !== 'contract'
      ? entity.responsibleRoleRef
      : undefined;
  return (
    <section aria-label="业务名片" className="flex flex-col gap-3">
      <h3 className="font-semibold">业务名片</h3>
      {quickMutate ? (
        <InlineName
          label="业务名称"
          value={entity.label}
          commit={(text) => quickMutate.renameEntity(entity.id, 'label', text)}
        />
      ) : (
        <p>{entity.label}</p>
      )}
      {entity.category === 'evidence' && entity.kind !== 'contract' && (
        <div>
          签署/经办角色
          {quickMutate ? (
            <SelectField
              aria-label="签署/经办角色"
              size="xs"
              value={role ?? ''}
              onValueChange={(id) =>
                quickMutate.rebindResponsibleRole(entity.id, id || undefined)
              }
            >
              <SelectItem value="">未绑定</SelectItem>
              {responsibleRoleOptions(graph, entity).map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectField>
          ) : (
            <p>
              {role ? (graph.getEntity(role)?.label ?? '待明确') : '待明确'}
            </p>
          )}
        </div>
      )}
      {entity.category === 'evidence' && entity.kind === 'contract' && (
        <p>
          合同双方：
          {entity.roleRefs
            ?.map((ref) => graph.getEntity(ref)?.label)
            .filter(Boolean)
            .join('、') || '待明确'}
        </p>
      )}
      {entity.category === 'evidence' &&
        entity.kind === 'fulfillment_request' && (
          <p>履约承诺：{entity.fulfillmentAction ?? '待明确'}</p>
        )}
      {entity.attributes?.length ? (
        <section>
          <h4>业务要素</h4>
          <ul>
            {entity.attributes.map((field) => (
              <li key={field.name}>
                {field.label}
                {field.timeRole === 'deadline' && '（履约时限）'}
                {field.meaning && ` · ${field.meaning}`}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}

const InspectorBody = ({
  graph,
  entity,
  selectedAttribute,
  onOpenStudio,
  quickMutate,
}: {
  quickMutate?: CanvasQuickMutatorActions;
  graph: DomainGraph;
  entity: EntityAST;
  selectedAttribute: string | null;
  onOpenStudio: () => void;
}) => {
  const groups = useMemo(
    () => getInspectorGroups(entity.category),
    [entity.category],
  );

  const renderGroup = (group: (typeof groups)[number]) => {
    const properties = group.properties.filter(
      (property) =>
        property.editor !== 'readonly-id' &&
        property.editor !== 'attribute-table',
    );
    if (properties.length === 0) return null;
    return (
      <section key={group.id} className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold text-secondary-foreground">
          {group.label}
        </h3>
        <dl className="flex flex-col gap-2">
          {properties.map((property) => (
            <PropertyRow
              key={property.field}
              graph={graph}
              entity={entity}
              property={property}
              quickMutate={quickMutate}
            />
          ))}
        </dl>
      </section>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {groups.filter((group) => group.id === 'general').map(renderGroup)}
      {groups.some((group) =>
        group.properties.some(
          (property) => property.editor === 'attribute-table',
        ),
      ) ? (
        <section aria-label="模型属性" className="flex flex-col gap-2">
          <h3 className="text-[11px] font-semibold text-secondary-foreground">
            业务属性与核心要素（{entity.attributes?.length ?? 0} 个字段）
          </h3>
          <AttributeDataGrid
            entity={entity}
            graph={graph}
            selectedAttribute={selectedAttribute}
            quickMutate={quickMutate}
            onOpenStudio={onOpenStudio}
          />
        </section>
      ) : null}
      <InvariantRulesSection entityId={entity.id} graph={graph} />
      {groups.filter((group) => group.id !== 'general').map(renderGroup)}
      <RelationshipFlowSection entityId={entity.id} graph={graph} />
      {entity.category === 'evidence' &&
      entity.kind === 'fulfillment_request' ? (
        <FulfillmentPairSection entity={entity} graph={graph} />
      ) : null}
    </div>
  );
};

const ReferenceValue = ({ graph, id }: { graph: DomainGraph; id: string }) => {
  const target = graph.getEntity(id);
  return (
    <span>
      {target ? <>{target.label} · </> : <span>关联对象缺失 · </span>}
      <code>{id}</code>
    </span>
  );
};

const PropertyRow = ({
  graph,
  entity,
  property,
  quickMutate,
}: {
  quickMutate?: CanvasQuickMutatorActions;
  graph: DomainGraph;
  entity: EntityAST;
  property: InspectorPropertyDefinition;
}) => {
  const value = fieldValue(entity, property.field);
  let content: React.ReactNode = '未声明';

  switch (property.editor) {
    case 'text':
      if (typeof value === 'string' && value.trim() !== '') content = value;
      break;
    case 'select':
      if (typeof value === 'string') {
        content =
          property.options?.find((option) => option.value === value)?.label ??
          value;
      }
      break;
    case 'boolean':
      if (typeof value === 'boolean') content = value ? '是' : '否';
      break;
    case 'reference-picker':
      if (typeof value === 'string' && value !== '')
        content = <ReferenceValue graph={graph} id={value} />;
      break;
    case 'reference-list': {
      const ids = Array.isArray(value)
        ? value.filter((id): id is string => typeof id === 'string')
        : [];
      if (ids.length > 0) {
        content = (
          <ul className="list-disc pl-4">
            {ids.map((id) => (
              <li key={id}>
                <ReferenceValue graph={graph} id={id} />
              </li>
            ))}
          </ul>
        );
      }
      break;
    }
    default:
      return null;
  }

  if (
    quickMutate &&
    (property.field === 'label' || property.field === 'name')
  ) {
    const field = property.field;
    content = (
      <InlineName
        label={property.label}
        value={entity[field]}
        commit={(text) => quickMutate.renameEntity(entity.id, field, text)}
      />
    );
  }
  if (
    quickMutate &&
    property.field === 'responsibleRoleRef' &&
    entity.category === 'evidence' &&
    entity.kind !== 'contract'
  ) {
    const roles = responsibleRoleOptions(graph, entity);
    content = (
      <SelectField
        aria-label={property.label}
        placeholder="未绑定"
        size="xs"
        value={entity.responsibleRoleRef ?? ''}
        disabled={!roles.length && !entity.responsibleRoleRef}
        onValueChange={(id) =>
          quickMutate.rebindResponsibleRole(entity.id, id || undefined)
        }
      >
        <SelectItem value="">未绑定</SelectItem>
        {entity.responsibleRoleRef &&
          !roles.some((role) => role.id === entity.responsibleRoleRef) && (
            <SelectItem disabled value={entity.responsibleRoleRef}>
              {graph.getEntity(entity.responsibleRoleRef)?.label ??
                entity.responsibleRoleRef}
            </SelectItem>
          )}
        {roles.map((role) => (
          <SelectItem key={role.id} value={role.id}>
            {role.label}
          </SelectItem>
        ))}
      </SelectField>
    );
  }
  return (
    <div>
      <dt className="text-[10px] text-secondary-foreground">
        {property.label}
      </dt>
      <dd className="wrap-anywhere whitespace-pre-wrap text-secondary-foreground">
        {content}
      </dd>
      {property.helper === undefined ? null : (
        <dd className="mt-0.5 text-[9px] leading-snug text-muted-foreground">
          {property.helper}
        </dd>
      )}
    </div>
  );
};
