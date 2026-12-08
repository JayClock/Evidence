import { useMemo } from 'react';
import {
  API_NETWORK_DIAGNOSTIC_CODES,
  indexApiNetwork,
} from '@evidence-poc/evidence-api/delivery';
import { Badge, Card, CATEGORY_TOKENS } from '@evidence-poc/desktop-ui-kit';
import { routeNegativeCasesOf } from '@evidence-poc/evidence-acceptance/projection';
import { whatIfRulesForStep } from '@evidence-poc/evidence-model-core';
import { entityKindLabel, type EntityAST } from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { AttributeDataGridCard } from './AttributeDataGrid';
import { CelRuleDetails } from './CelRuleDetails';
import { ClauseCard } from './ClauseCard';
import { InlineName } from './InlineName';
import { InspectorCard } from './InspectorCard';
import { InvariantRulesSection } from './InvariantRulesSection';
import { FulfillmentPairSection } from './FulfillmentPairSection';
import { EntityRoutesSection } from './EntityRoutesSection';
import { resolveEntityApiView } from '@evidence-poc/evidence-api/delivery';

export function EntityInspectorPane({
  entity,
  graph,
  quickMutate,
  onDispatchIntent,
  selectedAttribute,
  delivery,
  onOpenDelivery,
  onSelectNode,
}: Pick<
  RightInspectorProps,
  | 'graph'
  | 'quickMutate'
  | 'onDispatchIntent'
  | 'delivery'
  | 'onOpenDelivery'
  | 'onSelectNode'
> & {
  entity: EntityAST;
  selectedAttribute: string | null;
}) {
  const preview = delivery?.engineeringLens ? delivery.preview : null;
  const flowStepRoute = delivery?.flowStepRoute ?? null;
  const apiView = useMemo(
    () =>
      preview &&
      resolveEntityApiView({
        entityRef: entity.id,
        routes: preview.candidateRoutes,
        network: preview.preview.network,
        hypermediaFormat: preview.hypermediaFormat,
        flowStepRoute,
      }),
    [entity.id, flowStepRoute, preview],
  );
  const routeConnectivity = useMemo(() => {
    if (!preview) return undefined;
    const network = preview.preview.network;
    const { nodes } = indexApiNetwork(network);
    const disconnected = new Set(
      network.prunedEdges
        .filter(({ brokenByOverlay }) => brokenByOverlay)
        .flatMap(({ sourceId, targetId }) => [sourceId, targetId]),
    );
    const issues = preview.issues.filter(
      (issue) =>
        issue.targetNodeId === entity.id &&
        API_NETWORK_DIAGNOSTIC_CODES.some((code) => code === issue.code),
    );
    return new Map(
      preview.candidateRoutes
        .filter(({ entityRef }) => entityRef === entity.id)
        .flatMap((route) => {
          const node = nodes.get(route.id);
          if (!node) return [];
          return [
            [
              route.id,
              {
                node,
                broken: disconnected.has(route.id),
                messages: issues
                  .filter(({ apiOperation }) =>
                    apiOperation
                      ? apiOperation.method === route.method &&
                        apiOperation.path === route.path
                      : route.method === 'POST',
                  )
                  .map(({ message }) => message),
              },
            ] as const,
          ];
        }),
    );
  }, [entity.id, preview]);
  const negativeChecks = useMemo(() => {
    if (!preview) return [];
    return preview.candidateRoutes
      .filter(
        (route) => route.entityRef === entity.id && route.method === 'POST',
      )
      .map((route) => ({
        route,
        cases: routeNegativeCasesOf(
          route,
          preview.preview.negativeDefenses[route.id] ?? [],
        ),
      }));
  }, [entity.id, preview]);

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
      {apiView?.kind !== 'flow_chain' && (
        <Card
          asChild
          className="flex flex-col gap-2 border-l-[3px] p-2.5 shadow-inspector-card"
          style={{ borderLeftColor: CATEGORY_TOKENS[entity.category].stroke }}
        >
          <section aria-label="对象摘要">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={
                  entity.category === 'context' ? 'info' : entity.category
                }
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
      )}
      {preview && apiView && (
        <EntityRoutesSection
          key={JSON.stringify([
            entity.id,
            flowStepRoute?.storyId,
            flowStepRoute?.stepId,
          ])}
          view={apiView}
          negativeChecks={negativeChecks}
          hypermediaFormat={preview.hypermediaFormat}
          routesStale={delivery?.stale}
          connectivity={routeConnectivity}
          onOpenDelivery={onOpenDelivery}
          onSelectNode={onSelectNode}
          entityAttributes={entity.attributes}
          selectedAttribute={selectedAttribute}
        />
      )}
      {apiView?.kind !== 'flow_chain' && (
        <AttributeDataGridCard
          entity={entity}
          graph={graph}
          selectedAttribute={selectedAttribute}
          quickMutate={quickMutate}
          onDispatchIntent={onDispatchIntent}
        />
      )}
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
