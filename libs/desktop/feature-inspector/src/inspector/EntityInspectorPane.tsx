import { useEffect, useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import {
  Badge,
  Checkbox,
  Button,
  Card,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@evidence-poc/desktop-ui-kit';
import {
  deriveRenamedEntityKey,
  whatIfRulesForStep,
} from '@evidence-poc/evidence-model-core';
import { entityKindLabel, type EntityAST } from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { AttributeDataGridCard } from './AttributeDataGrid';
import { CelRuleDetails } from './CelRuleDetails';
import { EntityResponsibilities } from './EntityResponsibilities';
import { InlineName } from './InlineName';
import { InspectorCard } from './InspectorCard';
import { InvariantRulesSection } from './InvariantRulesSection';
import { FulfillmentPairSection } from './FulfillmentPairSection';
import { RelationshipFlowSection } from './RelationshipFlowSection';
import { RegistryGroups } from './RegistryGroups';

function CopyEntityId({ id }: { id: string }) {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 1800);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setNotice('已复制');
    } catch {
      setNotice('复制失败');
    }
  };
  return (
    <>
      <Button
        size="icon"
        variant="ghost"
        aria-label="复制对象编号"
        onClick={copy}
      >
        <Copy aria-hidden="true" />
      </Button>
      <span role="status" className="text-muted-foreground">
        {notice}
      </span>
    </>
  );
}

export function EntityInspectorPane({
  entity,
  graph,
  quickMutate,
  onDispatchIntent,
  selectedAttribute,
  onToggleRoute,
  onOpenDelivery,
  routes,
}: Pick<
  RightInspectorProps,
  | 'graph'
  | 'quickMutate'
  | 'onDispatchIntent'
  | 'routes'
  | 'onToggleRoute'
  | 'onOpenDelivery'
> & {
  entity: EntityAST;
  selectedAttribute: string | null;
}) {
  const context =
    entity.category !== 'context' && entity.contextRef
      ? graph.getEntity(entity.contextRef)
      : undefined;
  const initialTab = selectedAttribute ? 'fields' : 'business';
  const boundRules = useMemo(
    () => graph.rulesReferencing(entity.id),
    [graph, entity.id],
  );
  const decisions = useMemo(
    () =>
      entity.kind === 'fulfillment_request'
        ? whatIfRulesForStep(graph, entity.id)
        : boundRules.filter(
            (rule) => rule.kind === 'completion' || rule.kind === 'breach',
          ),
    [graph, entity.id, entity.kind, boundRules],
  );
  const invariants = boundRules.filter((rule) => rule.kind === 'invariant');
  const endpoints =
    routes?.filter((route) => route.entityRef === entity.id) ?? [];
  const first =
    endpoints.find((route) => route.selected && route.method === 'POST') ??
    endpoints.find((route) => route.selected) ??
    endpoints[0];
  return (
    <>
      <Card asChild className="flex flex-col gap-2 bg-background p-2.5">
        <section aria-label="对象摘要">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={entity.category === 'context' ? 'info' : entity.category}
            >
              {entityKindLabel(entity)}
            </Badge>
            {context?.category === 'context' && (
              <span className="text-muted-foreground">{context.label}</span>
            )}
          </div>
          {quickMutate ? (
            <InlineName
              label="业务名称"
              value={entity.label}
              commit={(text) =>
                quickMutate.renameEntity({ entityId: entity.id, label: text })
              }
            />
          ) : (
            <h3 className="font-semibold">{entity.label}</h3>
          )}
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
            <span className="flex min-w-0 max-w-full items-center gap-1">
              <code className="min-w-0 wrap-anywhere">{entity.id}</code>
              <CopyEntityId id={entity.id} />
            </span>
          </div>
          {quickMutate ? (
            <>
              <InlineName
                label="英文业务名"
                value={entity.name}
                commit={(name) => {
                  const key = deriveRenamedEntityKey(
                    entity,
                    name,
                    graph.entities(),
                  );
                  return quickMutate.renameEntity({
                    entityId: entity.id,
                    name,
                    ...(key && key !== entity.key && { key }),
                  });
                }}
              />
              <InlineName
                label="业务键"
                value={entity.key}
                commit={(key) =>
                  quickMutate.renameEntity({ entityId: entity.id, key })
                }
              />
            </>
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-2">
              <dt>英文业务名</dt>
              <dd>{entity.name}</dd>
              <dt>业务键</dt>
              <dd>
                <code className="wrap-anywhere">{entity.key}</code>
              </dd>
            </dl>
          )}
          {first && (
            <>
              <code className="rounded-md border border-dev-border bg-dev-subtle px-2 py-1 wrap-anywhere text-dev-accent">
                {first.method} {first.path}
              </code>
              {quickMutate && (
                <p className="text-xs text-muted-foreground">
                  修改英文名或业务键会同步更新衍生路由和故事路径参数。已有发布契约时，请在交付中心核对兼容性变更。
                </p>
              )}
            </>
          )}
        </section>
      </Card>
      <Tabs defaultValue={initialTab} className="flex min-w-0 flex-col gap-2.5">
        <TabsList
          aria-label="对象详情分区"
          className="grid w-full grid-cols-3 rounded-lg"
        >
          {(
            [
              ['business', '业务与权责'],
              ['fields', '规则与字段'],
              ['relations', '关系与接口'],
            ] as const
          ).map(([value, label]) => (
            <TabsTrigger
              className="h-auto min-h-7 min-w-0 px-1"
              key={value}
              value={value}
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="business" className="flex flex-col gap-2.5">
          <EntityResponsibilities
            entity={entity}
            graph={graph}
            quickMutate={quickMutate}
          />
        </TabsContent>
        <TabsContent value="fields" className="flex flex-col gap-2.5">
          <AttributeDataGridCard
            entity={entity}
            graph={graph}
            selectedAttribute={selectedAttribute}
            quickMutate={quickMutate}
            onDispatchIntent={onDispatchIntent}
          />
          <InvariantRulesSection
            entityId={entity.id}
            graph={graph}
            rules={invariants}
          />
          {entity.kind === 'fulfillment_request' ? (
            <FulfillmentPairSection
              entity={entity}
              graph={graph}
              decisions={decisions}
            />
          ) : (
            decisions.length > 0 && (
              <InspectorCard title="关联履约规则">
                {decisions.map((rule) => (
                  <CelRuleDetails
                    key={rule.id}
                    rule={rule}
                    graph={graph}
                    entityRef={entity.id}
                  />
                ))}
              </InspectorCard>
            )
          )}
        </TabsContent>
        <TabsContent value="relations" className="flex flex-col gap-2.5">
          <RelationshipFlowSection entityId={entity.id} graph={graph} />
          <InspectorCard title="关联接口">
            {endpoints.length ? (
              <ul>
                {endpoints.map((route) => (
                  <li key={route.id} className="flex items-center gap-1 py-1">
                    <Checkbox
                      aria-label={`${route.method} ${route.path}`}
                      checked={route.selected}
                      disabled={route.locked || !onToggleRoute}
                      onCheckedChange={(checked) =>
                        onToggleRoute?.(route.id, checked === true)
                      }
                    />
                    {route.locked && (
                      <span role="img" aria-label="必选">
                        🔒
                      </span>
                    )}
                    <code>
                      {route.method} {route.path}
                    </code>
                  </li>
                ))}
              </ul>
            ) : (
              <p>暂无关联接口</p>
            )}
            {onOpenDelivery && (
              <Button size="xs" onClick={onOpenDelivery}>
                打开工程交付中心
              </Button>
            )}
          </InspectorCard>
          <RegistryGroups
            entity={entity}
            graph={graph}
            quickMutate={quickMutate}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}
