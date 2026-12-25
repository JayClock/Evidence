import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { useMemo, useState } from 'react';
import { findAttribute, type DomainModelDocument } from '@evidence/schema';
import type { DeliveryConceptLookup } from '../../model/conceptNavigation';
import type {
  DeliveryStoryStepBinding,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import {
  Badge,
  Button,
  FlowDot,
  FLOW_KIND_TO_ROLE,
  FLOW_SECTION_LABELS,
  Separator,
  STORY_ROLE_BADGES,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { resolveAcceptanceTarget } from '../../model/acceptanceCases';
import type { AcceptanceReceipts } from '../../model/acceptanceReceipts';
import {
  buildFlowReviewTree,
  type FlowReviewTree,
} from '../../model/buildFlowReviewTree';
import {
  filterFlowSpine,
  flowFilters,
  type FlowFilter,
} from '../../model/filterFlowSpine';
import { FlowSpineTree } from './FlowSpineTree';
import { RouteContractInspector } from './RouteContractInspector';
import { RouteEvidencePane } from './RouteEvidencePane';
import { RouteNegativeChecks } from './RouteNegativeChecks';

const missingCase = (
  <p role="status" className="bg-surface p-4 text-xs text-muted-foreground">
    所选验收用例已失效，请重新选择。
  </p>
);

const reviewColumns =
  'grid content-start gap-px bg-border @min-[56rem]/delivery-main:grid-cols-[minmax(0,min(27%,20.75rem))_minmax(0,1fr)_minmax(0,min(28%,21.25rem))]';

function DerivedDefenseReview({
  tree,
  routeId,
  stale,
  comparable,
}: {
  tree: FlowReviewTree;
  routeId: string | undefined;
  stale: boolean;
  comparable: boolean;
}) {
  const routes = [...tree.byRouteId.values()].filter(
    ({ derivedDefenses }) => derivedDefenses.length > 0,
  );
  const [selection, setSelection] = useState({
    routeId,
    caseId: undefined as string | undefined,
  });
  const node =
    routes.find(({ route }) => route.id === selection.routeId) ?? routes[0];
  if (!node && selection.caseId !== undefined) return missingCase;
  if (!node)
    return (
      <p className="bg-surface p-5 text-xs text-muted-foreground">
        当前预览没有可用的自动派生校验。
      </p>
    );
  const cases = node.negativeCases.filter(({ origin }) => origin === 'derived');
  const active =
    selection.caseId === undefined
      ? cases[0]
      : node.route.id === selection.routeId
        ? cases.find(({ id }) => id === selection.caseId)
        : undefined;
  return (
    <div className={reviewColumns}>
      <nav
        aria-label="含自动派生校验的接口"
        className="flex min-w-0 flex-col gap-1.5 bg-surface p-3 text-xs"
      >
        {routes.map(({ route, derivedDefenses }) => (
          <Button
            key={route.id}
            type="button"
            size="xs"
            variant="outline"
            aria-current={node.route.id === route.id ? 'true' : undefined}
            className="h-auto min-h-6 flex-col items-start whitespace-normal wrap-anywhere aria-current:border-primary aria-current:bg-accent"
            onClick={() =>
              setSelection({ routeId: route.id, caseId: undefined })
            }
          >
            <span>
              {route.summary} · {derivedDefenses.length}
            </span>
            <code>
              {route.method} {route.path}
            </code>
          </Button>
        ))}
      </nav>
      <section
        aria-label="自动派生校验清单"
        className="flex min-w-0 flex-col gap-3 bg-surface p-4 text-xs wrap-anywhere"
      >
        <h2 className="text-sm font-semibold">{node.route.summary}</h2>
        <RouteNegativeChecks
          cases={cases}
          selectedId={active?.id}
          onSelect={(caseId) =>
            setSelection({ routeId: node.route.id, caseId })
          }
        />
      </section>
      {selection.caseId !== undefined && !active ? (
        missingCase
      ) : (
        <RouteEvidencePane
          node={node}
          activeStoryId={null}
          activeStepId={null}
          negativeCase={active}
          stale={stale}
          comparable={comparable}
        />
      )}
    </div>
  );
}

function revealsAttachedReads(tree: FlowReviewTree, id: string) {
  const resource = tree.domainNodeByRouteId.get(id);
  return (
    tree.byRouteId.get(id)?.route.method === 'GET' &&
    resource?.primaryRoute.route.method !== 'GET'
  );
}

export function FlowReviewWorkspace({
  analysis,
  activeStoryId,
  onSelectStory,
  selectedRouteId,
  selectedStepRef,
  focusSelectedRoute = false,
  onSelectRoute,
  onReturnToStories,
  selectedNegativeId,
  onSelectNegative: setSelectedNegativeId,
  filter,
  onFilter: setFilter,
  mode,
  onMode: setMode,
  showReads: readsPreference,
  onShowReads: setShowReads,
  stale,
  acceptanceReceipts,
  onFocusEntity,
  onDebugStep,
  onViewConcept,
  document,
}: {
  analysis: LiveDeliveryPreview;
  activeStoryId: string | null;
  onSelectStory: (id: string | null) => void;
  selectedRouteId: string | null;
  selectedStepRef: string | undefined;
  focusSelectedRoute?: boolean | undefined;
  onSelectRoute: (
    id: string | null,
    stepRef?: string,
    focus?: boolean,
    storyId?: string | null,
  ) => void;
  onReturnToStories: () => void;
  selectedNegativeId?: string;
  onSelectNegative: (id?: string) => void;
  filter: FlowFilter;
  onFilter: (filter: FlowFilter) => void;
  mode: string;
  onMode: (mode: string) => void;
  showReads?: boolean;
  onShowReads: (show: boolean) => void;
  stale: boolean;
  acceptanceReceipts?: AcceptanceReceipts | null | undefined;
  onFocusEntity?: ((ref: string) => void) | undefined;
  onViewConcept?: (
    focusKey: string,
    ...args: Parameters<DeliveryConceptLookup>
  ) => void;
  document?: DomainModelDocument;
  onDebugStep?:
    | ((storyId: string, intent: ChainStepOpenIntent) => void)
    | undefined;
}) {
  const tree = useMemo(() => buildFlowReviewTree(analysis), [analysis]);
  const showReads =
    readsPreference ??
    (selectedRouteId !== null && revealsAttachedReads(tree, selectedRouteId));
  const result = useMemo(
    () => filterFlowSpine(tree, filter, activeStoryId),
    [tree, filter, activeStoryId],
  );
  const matchingSteps = result.steps.filter(({ ref, routeId }) =>
    selectedRouteId === null && selectedStepRef !== undefined
      ? ref === selectedStepRef
      : routeId === selectedRouteId &&
        (selectedStepRef === undefined || ref === selectedStepRef),
  );
  const selectedStep =
    selectedRouteId === null && selectedStepRef === undefined
      ? result.steps[0]
      : matchingSteps.length === 1
        ? matchingSteps[0]
        : undefined;
  const selectedId = result.story
    ? (selectedStep?.routeId ??
      (selectedRouteId && result.matches.has(selectedRouteId)
        ? selectedRouteId
        : undefined))
    : selectedRouteId && result.matches.has(selectedRouteId)
      ? selectedRouteId
      : result.firstId;
  const selected = selectedId ? tree.byRouteId.get(selectedId) : undefined;
  const entity =
    selected &&
    document?.entities.find(({ id }) => id === selected.route.entityRef);
  const instance =
    result.story && selectedStep?.routeId === selectedId && selectedStep
      ? { flowId: result.story.storyId, stepKey: selectedStep.ref }
      : undefined;
  const negativeCase = selected?.negativeCases.find(
    ({ id }) => id === selectedNegativeId,
  );
  const debugTarget =
    !stale &&
    onDebugStep &&
    selectedId &&
    (selectedRouteId === null || selectedRouteId === selectedId) &&
    (selectedStepRef === undefined || selectedStep?.ref === selectedStepRef)
      ? resolveAcceptanceTarget(
          analysis,
          selectedNegativeId !== undefined
            ? {
                routeId: selectedId,
                caseId: selectedNegativeId,
                storyId: result.story?.storyId,
                stepRef: selectedStep?.ref,
              }
            : {
                routeId: selectedId,
                storyId: result.story?.storyId,
                stepRef: selectedStep?.ref,
              },
          acceptanceReceipts,
        ).target
      : undefined;
  const debug =
    debugTarget && onDebugStep
      ? () => onDebugStep(debugTarget.storyId, debugTarget.intent)
      : undefined;
  const selectStep = (step: DeliveryStoryStepBinding) => {
    setSelectedNegativeId(undefined);
    onSelectRoute(step.routeId, step.ref);
  };
  const selectStory = (id: string | null, step?: DeliveryStoryStepBinding) => {
    setMode('routes');
    setSelectedNegativeId(undefined);
    setFilter('all');
    onSelectStory(id);
    onSelectRoute(step?.routeId ?? null, step?.ref, undefined, id);
  };
  const select = (id: string, focus = false) => {
    setSelectedNegativeId(undefined);
    if (result.story && !result.story.steps.some((s) => s.routeId === id))
      onSelectStory(null);
    if (!result.matches.has(id)) setFilter('all');
    if (revealsAttachedReads(tree, id)) setShowReads(true);
    onSelectRoute(id, undefined, focus);
  };
  const { limitations } = analysis.preview;
  const byFlowType = {
    journeys: tree.storyFlows.filter(({ journey }) => journey),
    stories: tree.storyFlows.filter(({ journey }) => !journey),
  };
  const readinessByFlow = new Map(
    analysis.storyReadiness?.map((item) => [item.storyId, item]),
  );
  const selectedJourney = result.story?.journey ? result.story : undefined;
  const journeyStep = selectedJourney ? selectedStep : undefined;
  const acceptanceStatus =
    selectedJourney &&
    journeyStep &&
    readinessByFlow
      .get(selectedJourney.storyId)
      ?.steps.find(
        ({ stepKey, stepSequence }) =>
          stepKey === journeyStep.ref && stepSequence === journeyStep.sequence,
      )?.status;
  return (
    <Tabs
      value={mode}
      onValueChange={setMode}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-border bg-background px-4 py-2">
        <div
          role="group"
          aria-label="审核业务流"
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          <Button size="xs" variant="outline" onClick={onReturnToStories}>
            返回故事与接口
          </Button>
          {(['journeys', 'stories'] as const).map((group) => {
            const flows = byFlowType[group];
            if (!flows.length) return null;
            return (
              <div
                key={group}
                className="flex min-w-0 flex-wrap items-center gap-1.5"
              >
                {group === 'stories' && byFlowType.journeys.length > 0 && (
                  <Separator
                    orientation="vertical"
                    className="data-[orientation=vertical]:h-4"
                  />
                )}
                <div
                  role="group"
                  aria-label={FLOW_SECTION_LABELS[group]}
                  className="flex min-w-0 flex-wrap items-center gap-1.5"
                >
                  <span
                    aria-hidden="true"
                    className="text-xs text-muted-foreground"
                  >
                    {FLOW_SECTION_LABELS[group]}
                  </span>
                  {flows.map((flow) => {
                    const parent =
                      flow.forkedFrom &&
                      tree.byStoryId.get(flow.forkedFrom.storyId);
                    const active =
                      mode === 'routes' &&
                      flow.storyId === result.story?.storyId;
                    const progress = readinessByFlow.get(flow.storyId);
                    const role = flow.journey
                      ? 'journey'
                      : flow.template
                        ? 'fragment'
                        : FLOW_KIND_TO_ROLE[flow.kind];
                    return (
                      <Button
                        key={flow.storyId}
                        size="xs"
                        className="max-w-full rounded-full aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold"
                        variant="outline"
                        aria-pressed={active}
                        title={[
                          flow.title,
                          STORY_ROLE_BADGES[role].label,
                          parent &&
                            `自「${parent.title}」${flow.forkSequence === undefined ? '' : ` #${flow.forkSequence}`} 分叉`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        onClick={() => selectStory(flow.storyId)}
                      >
                        {parent && <span aria-hidden="true">↳</span>}
                        {flow.journey ? (
                          <Badge variant={STORY_ROLE_BADGES.journey.variant}>
                            {STORY_ROLE_BADGES.journey.label}
                          </Badge>
                        ) : (
                          <FlowDot role={FLOW_KIND_TO_ROLE[flow.kind]} />
                        )}
                        <span className="truncate">{flow.title}</span>
                        {progress && (
                          <span className="shrink-0 text-muted-foreground">
                            {progress.compiledPrefixLength}/
                            {progress.totalSteps}
                          </span>
                        )}
                      </Button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <TabsList
          aria-label="接口评审视角"
          className="max-w-full overflow-x-auto"
        >
          <TabsTrigger
            className="shrink-0 data-[state=active]:underline"
            value="routes"
          >
            按接口浏览
          </TabsTrigger>
          <TabsTrigger
            className="shrink-0 data-[state=active]:underline"
            value="derived"
          >
            异常校验 · 自动派生 {tree.negativeStats.derived} · 规则反例{' '}
            {tree.negativeStats.ruleCounterexamples}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="routes" className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center border-b border-border bg-surface px-4 py-1">
          <ToggleGroup
            type="single"
            aria-label={result.story ? '筛选故事步骤' : '筛选接口'}
            value={filter}
            onValueChange={(value) => {
              if (value) setFilter(value as FlowFilter);
            }}
            className="flex-wrap"
          >
            {(Object.keys(flowFilters) as FlowFilter[])
              .filter(
                (key) =>
                  !result.story || (key !== 'domain' && key !== 'contract'),
              )
              .map((key) => (
                <ToggleGroupItem key={key} value={key}>
                  {flowFilters[key]}
                </ToggleGroupItem>
              ))}
          </ToggleGroup>
        </div>
        {limitations.length ? (
          <details className="shrink-0 border-b border-border bg-warning-subtle px-4 py-1.5 text-xs text-warning">
            <summary className="cursor-pointer font-semibold">
              尚未闭环的能力（{limitations.length}）
            </summary>
            <ul className="mt-1 list-disc ps-4">
              {limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
        ) : null}
        <div className={reviewColumns}>
          <FlowSpineTree
            tree={tree}
            result={result}
            selectedId={selectedId}
            focusSelectedRoute={
              focusSelectedRoute && selectedRouteId === selectedId
            }
            selectedStep={selectedStep}
            onSelectStep={selectStep}
            showReads={showReads}
            showAttachedReads={
              showReads ||
              filter === 'branches' ||
              filter === 'changes' ||
              filter === 'blocks'
            }
            onSelect={select}
            onShowReads={setShowReads}
          />
          {selected ? (
            <>
              <RouteContractInspector
                key={selected.route.id}
                node={selected}
                tree={tree}
                stale={stale}
                step={selectedStep}
                onSelect={(id) => select(id, true)}
                onSelectStory={(id, role) =>
                  selectStory(
                    id,
                    tree.byStoryId
                      .get(id)
                      ?.steps.find(
                        (s) => s.routeId === selectedId && s.role === role,
                      ),
                  )
                }
                onFocusEntity={onFocusEntity}
                onViewConcept={
                  entity && onViewConcept
                    ? (focusKey, attribute) =>
                        onViewConcept(focusKey, entity.id, attribute, instance)
                    : undefined
                }
                hasAttribute={(name) => !!findAttribute(entity, name)}
                onDebug={debug}
                debugLabel={negativeCase ? '复测反例' : undefined}
                selectedNegativeId={negativeCase?.id}
                onSelectNegative={setSelectedNegativeId}
              />
              {selectedNegativeId !== undefined && !negativeCase ? (
                missingCase
              ) : (
                <RouteEvidencePane
                  node={selected}
                  activeStoryId={result.story?.storyId ?? null}
                  activeStepId={selectedStep?.ref ?? null}
                  journeyStep={journeyStep}
                  acceptanceStatus={acceptanceStatus}
                  stale={stale}
                  comparable={analysis.diff !== null}
                  negativeCase={negativeCase}
                />
              )}
            </>
          ) : (
            <div className="bg-surface p-5 text-xs text-muted-foreground @min-[56rem]/delivery-main:col-span-2">
              {selectedStep
                ? (selectedStep.bindingError ?? '该步骤尚未绑定路由。')
                : tree.byRouteId.size
                  ? '选择其他筛选条件以审核接口。'
                  : '模型生成接口后可在此审核契约。'}
            </div>
          )}
        </div>
      </TabsContent>
      <TabsContent value="derived" className="flex min-h-0 flex-1 flex-col">
        <DerivedDefenseReview
          tree={tree}
          routeId={selectedId}
          stale={stale}
          comparable={analysis.diff !== null}
        />
      </TabsContent>
    </Tabs>
  );
}
