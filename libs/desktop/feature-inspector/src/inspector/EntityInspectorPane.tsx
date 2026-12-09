import { useMemo } from 'react';
import { Badge, Card, CATEGORY_TOKENS } from '@evidence/desktop-ui-kit';
import { whatIfRulesForStep } from '@evidence/model-core';
import { entityKindLabel, type EntityAST } from '@evidence/schema';
import type { RightInspectorProps } from '../RightInspector';
import { AttributeDataGridCard } from './AttributeDataGrid';
import { CelRuleDetails } from './CelRuleDetails';
import { ClauseCard } from './ClauseCard';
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
      <Card
        asChild
        className="flex flex-col gap-2 border-l-[3px] p-2.5 shadow-inspector-card"
        style={{ borderLeftColor: CATEGORY_TOKENS[entity.category].stroke }}
      >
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
      {entity.sourceSnippet && <ClauseCard snippet={entity.sourceSnippet} />}
      {entity.notes?.trim() && (
        <InspectorCard title="备注">
          <p className="wrap-anywhere whitespace-pre-wrap">{entity.notes}</p>
        </InspectorCard>
      )}
    </>
  );
}
