import { useRef, useState, type Ref } from 'react';
import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import type { RouteNegativeCase } from '@evidence-poc/desktop-contracts/delivery';
import {
  Badge,
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence-poc/desktop-ui-kit';
import type { HypermediaFormat } from '@evidence-poc/evidence-api/delivery';
import type { AttributeAST } from '@evidence-poc/evidence-schema';
import { FlowChainTable } from './FlowChainTable';
import { NegativeCasesTable } from './NegativeCasesTable';
import type { EntityApiView } from '@evidence-poc/evidence-api/delivery';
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

type ViewMode = 'table' | 'json';

function ViewToggle({
  mode,
  onChange,
  jsonRef,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  jsonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <ToggleGroup
      type="single"
      aria-label="接口样例视图"
      value={mode}
      onValueChange={(value) => {
        if (value === 'table' || value === 'json') onChange(value);
      }}
    >
      <ToggleGroupItem value="table">表格</ToggleGroupItem>
      <ToggleGroupItem ref={jsonRef} value="json">
        JSON
      </ToggleGroupItem>
    </ToggleGroup>
  );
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
  const [tab, setTab] = useState('flow');
  const [mode, setMode] = useState<ViewMode>('table');
  const [previousSelection, setPreviousSelection] = useState(selectedAttribute);
  const jsonToggle = useRef<HTMLButtonElement>(null);
  if (previousSelection !== selectedAttribute) {
    setPreviousSelection(selectedAttribute);
    if (selectedAttribute) {
      setTab('flow');
      setMode('table');
    }
  }
  if (view.kind === 'none') return null;
  const flowChain = view.kind === 'flow_chain';
  const checks = negativeChecks.filter(({ cases }) => cases.length > 0);
  const count = checks.reduce((total, { cases }) => total + cases.length, 0);
  return (
    <Card
      asChild
      className="flex shrink-0 flex-col border-border border-l-[3px] border-l-dev-accent bg-surface p-2.5 shadow-inspector-card"
    >
      <section aria-label={flowChain ? '完成本业务所需接口' : '对象投影接口'}>
        <Tabs
          value={count ? tab : 'flow'}
          onValueChange={setTab}
          className="flex min-w-0 flex-col gap-1.5"
        >
          <header className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {flowChain ? (
                <Badge variant="info">
                  {hypermediaFormat === 'hal' ? 'HAL' : 'HAL-FORMS'}
                </Badge>
              ) : (
                <h3 className="font-semibold">对象投影接口</h3>
              )}
              {routesStale && <Badge variant="warning">API 待刷新</Badge>}
            </div>
            {onOpenDelivery && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-primary"
                onClick={onOpenDelivery}
              >
                契约详情 →
              </Button>
            )}
          </header>
          <TabsList
            variant="underline"
            aria-label="接口视图"
            className="overflow-x-auto whitespace-nowrap"
          >
            <TabsTrigger value="flow">接口流</TabsTrigger>
            <TabsTrigger
              value="negative"
              disabled={!count}
              className="group/negative"
            >
              负向用例{' '}
              <span className="rounded-full bg-muted px-1.5 group-data-[state=active]/negative:bg-accent">
                {count}
              </span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="flow" className="space-y-1.5">
            {flowChain ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-muted-foreground">
                    {view.preHandoff
                      ? 'HATEOAS 3 段式业务流'
                      : '业务接口调用链'}
                  </p>
                  <ViewToggle mode={mode} onChange={setMode} />
                </div>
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
          </TabsContent>
          <TabsContent value="negative">
            <NegativeCasesTable
              checks={checks}
              preferredRouteId={
                flowChain ? view.write.route.id : view.primary.id
              }
              json={mode === 'json'}
              viewToggle={
                <ViewToggle
                  mode={mode}
                  onChange={setMode}
                  jsonRef={jsonToggle}
                />
              }
              onShowJson={() => {
                setMode('json');
                jsonToggle.current?.focus();
              }}
            />
          </TabsContent>
        </Tabs>
      </section>
    </Card>
  );
}
