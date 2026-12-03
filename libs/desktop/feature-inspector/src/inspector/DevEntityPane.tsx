import { useEffect, useMemo, useRef, useState } from 'react';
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
import { whatIfRulesForStep } from '@evidence-poc/evidence-model-core';
import type { EntityAST } from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { AttributeDataGridCard } from './AttributeDataGrid';
import { CelRuleDetails } from './CelRuleDetails';
import { ClauseCard } from './ClauseCard';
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

export function DevEntityPane({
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
  const [tab, setTab] = useState('fields');
  const ruleTab = useRef<HTMLButtonElement>(null);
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
        <section aria-label="工程元信息">
          <div className="flex flex-wrap items-center gap-1">
            <code className="min-w-0 wrap-anywhere text-dev-accent">
              {entity.id}
            </code>
            <CopyEntityId id={entity.id} />
            <Badge className="ml-auto">{`<${entity.kind}>`}</Badge>
          </div>
          <div className="flex items-center gap-1 font-semibold">
            {(['label', 'name'] as const).map((field, index) => (
              <div key={field} className="flex min-w-0 items-center gap-1">
                {index === 1 && '·'}
                {quickMutate ? (
                  <InlineName
                    label={field === 'name' ? '英文业务名' : '业务名称'}
                    value={entity[field]}
                    commit={(text) =>
                      quickMutate.renameEntity(entity.id, field, text)
                    }
                  />
                ) : (
                  <span className="wrap-anywhere">{entity[field]}</span>
                )}
              </div>
            ))}
          </div>
          {first && (
            <code className="rounded-md border border-dev-border bg-dev-subtle px-2 py-1 wrap-anywhere text-dev-accent">
              {first.method} {first.path}
            </code>
          )}
        </section>
      </Card>
      <Tabs
        value={tab}
        onValueChange={setTab}
        className="flex min-w-0 flex-col gap-2.5"
      >
        <TabsList
          aria-label="工程规格"
          className="grid w-full grid-cols-3 rounded-lg"
        >
          {(
            [
              ['fields', '契约与字段'],
              ['rules', '规则与履约'],
              ['relations', '关系与接口'],
            ] as const
          ).map(([value, label]) => (
            <TabsTrigger
              ref={value === 'rules' ? ruleTab : undefined}
              className="h-auto min-h-7 min-w-0 px-1"
              key={value}
              value={value}
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="fields" className="flex flex-col gap-2.5">
          <AttributeDataGridCard
            entity={entity}
            graph={graph}
            selectedAttribute={selectedAttribute}
            quickMutate={quickMutate}
            onDispatchIntent={onDispatchIntent}
          />
          <Card
            asChild
            className="flex flex-col gap-1 bg-background p-2.5 text-left hover:border-dev-border"
          >
            <button
              type="button"
              onClick={() => {
                setTab('rules');
                ruleTab.current?.focus();
              }}
            >
              <strong>履约与合规状态</strong>
              <span>
                完成规则{' '}
                {decisions.filter((rule) => rule.kind === 'completion').length}{' '}
                条 · 违约规则{' '}
                {decisions.filter((rule) => rule.kind === 'breach').length} 条 ·
                不变式 {invariants.length} 条
              </span>
              <span className="text-dev-accent">查看规则与履约 →</span>
            </button>
          </Card>
        </TabsContent>
        <TabsContent value="rules" className="flex flex-col gap-2.5">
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
          {entity.sourceSnippet && (
            <ClauseCard snippet={entity.sourceSnippet} />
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
