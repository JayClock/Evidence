import { useId, useState } from 'react';
import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import {
  RouteNegativeChecks,
  type RouteNegativeCase,
} from '@evidence-poc/desktop-feature-delivery';
import {
  Badge,
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import type { HypermediaFormat } from '@evidence-poc/evidence-api/delivery';
import type { AttributeAST } from '@evidence-poc/evidence-schema';
import { FlowChainTable } from './FlowChainTable';
import type { EntityApiView } from './resolveEntityApiView';
import { EndpointTable, type RouteConnectivity } from './RouteTable';

interface EntityRoutesSectionProps {
  view: EntityApiView;
  negativeChecks: readonly {
    route: DeliveryCandidateRoute;
    cases: readonly RouteNegativeCase[];
  }[];
  hypermediaFormat: HypermediaFormat;
  routesStale?: boolean;
  connectivity?: ReadonlyMap<string, RouteConnectivity>;
  onSelectNode?: (entityRef: string) => void;
  entityAttributes?: readonly AttributeAST[];
  selectedAttribute?: string | null;
  onOpenDelivery?: () => void;
}

function AdditionalReads({
  routes,
}: {
  routes: readonly DeliveryCandidateRoute[];
}) {
  if (routes.length === 0) return null;
  return (
    <details>
      <summary className="min-h-6 cursor-pointer rounded py-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        另有 {routes.length} 条可选查询端点
      </summary>
      <EndpointTable routes={routes} />
    </details>
  );
}

export function EntityRoutesSection({
  view,
  negativeChecks,
  hypermediaFormat,
  routesStale,
  connectivity,
  onSelectNode,
  entityAttributes,
  selectedAttribute,
  onOpenDelivery,
}: EntityRoutesSectionProps) {
  const titleId = useId();
  const [mode, setMode] = useState('table');
  const [previousSelection, setPreviousSelection] = useState(selectedAttribute);
  if (previousSelection !== selectedAttribute) {
    setPreviousSelection(selectedAttribute);
    if (selectedAttribute) setMode('table');
  }
  if (view.kind === 'none') return null;
  const flowChain = view.kind === 'flow_chain';
  return (
    <Card
      asChild
      className={cn(
        'flex shrink-0 flex-col gap-1.5 bg-background p-2.5',
        flowChain && 'border-dev-border',
      )}
    >
      <section aria-labelledby={titleId}>
        <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 id={titleId} className="font-semibold">
              {flowChain ? '完成本业务所需接口' : '对象投影接口'}
            </h3>
            {flowChain && (
              <Badge variant="info">
                {hypermediaFormat === 'hal' ? 'HAL' : 'HAL-FORMS'}
              </Badge>
            )}
            {routesStale && <Badge variant="warning">API 待刷新</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {flowChain && (
              <ToggleGroup
                type="single"
                aria-label="接口样例视图"
                value={mode}
                onValueChange={(value) => {
                  if (value) setMode(value);
                }}
              >
                <ToggleGroupItem value="table">表格</ToggleGroupItem>
                <ToggleGroupItem value="json">JSON</ToggleGroupItem>
              </ToggleGroup>
            )}
            {onOpenDelivery && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onOpenDelivery}
              >
                契约详情 →
              </Button>
            )}
          </div>
        </header>
        {flowChain ? (
          <>
            <FlowChainTable
              view={view}
              json={mode === 'json'}
              hypermediaFormat={hypermediaFormat}
              onSelectNode={onSelectNode}
              entityAttributes={entityAttributes}
              selectedAttribute={selectedAttribute}
            />
            {connectivity ? (
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button type="button" size="xs" variant="ghost">
                    路由连通性
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <EndpointTable
                    label="路由连通性明细"
                    routes={[
                      view.write.route,
                      ...view.extraWrites,
                      ...view.postReads.map(({ route }) => route),
                      ...view.extraReads,
                    ]}
                    connectivity={connectivity}
                  />
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <AdditionalReads routes={view.extraReads} />
            )}
          </>
        ) : (
          <EndpointTable
            routes={[
              view.primary,
              ...view.secondaryWrites,
              ...view.secondaryReads,
            ]}
            connectivity={connectivity}
          />
        )}
        {negativeChecks.map(({ route, cases }) => {
          const authored = cases.filter(
            ({ origin }) => origin === 'authored',
          ).length;
          return (
            <details
              key={route.id}
              className="rounded-md border border-border px-2 py-1.5"
            >
              <summary className="cursor-pointer rounded font-medium focus-visible:outline-2 focus-visible:outline-ring">
                接口异常校验（业务反例 {authored} · 自动派生{' '}
                {cases.length - authored}）
                {negativeChecks.length > 1 ? (
                  <code className="ms-1.5">
                    {route.method} {route.path}
                  </code>
                ) : null}
              </summary>
              <div className="mt-2">
                <RouteNegativeChecks
                  cases={cases}
                  stale={routesStale ?? false}
                />
              </div>
            </details>
          );
        })}
      </section>
    </Card>
  );
}
