import { useMemo } from 'react';
import {
  Badge,
  Card,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@evidence-poc/desktop-ui-kit';
import { whatIfRulesForStep } from '@evidence-poc/evidence-model-core';
import { entityKindLabel, type EntityAST } from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { AttributeDataGridCard } from './AttributeDataGrid';
import { CelRuleDetails } from './CelRuleDetails';
import { EntityResponsibilities } from './EntityResponsibilities';
import { InlineName } from './InlineName';
import { InspectorCard } from './InspectorCard';
import { InvariantRulesSection } from './InvariantRulesSection';
import { FulfillmentPairSection } from './FulfillmentPairSection';

export function EntityInspectorPane({
  entity,
  graph,
  quickMutate,
  onDispatchIntent,
  selectedAttribute,
}: Pick<RightInspectorProps, 'graph' | 'quickMutate' | 'onDispatchIntent'> & {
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
        </section>
      </Card>
      <Tabs defaultValue={initialTab} className="flex min-w-0 flex-col gap-2.5">
        <TabsList
          aria-label="对象详情分区"
          className="grid w-full grid-cols-2 rounded-lg"
        >
          {(
            [
              ['business', '业务与权责'],
              ['fields', '规则与字段'],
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
      </Tabs>
    </>
  );
}
