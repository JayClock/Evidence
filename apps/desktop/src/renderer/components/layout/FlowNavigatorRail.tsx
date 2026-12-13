import type { AggregateStory } from '@evidence/schema';
import { IncrementalHardeningBadge } from '@evidence/desktop-feature-agent';
import type { HardeningJob } from '@evidence/model-session';
import type { DeliveryStoryFlow } from '@evidence/desktop-contracts/delivery';
import {
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ContextKind, DomainStoryAST } from '@evidence/schema';
import type { FlowHighlightResult } from '@evidence/canvas-interaction';
import {
  buildStoryFlowGroups,
  storyActKeyOf,
  type FlattenedBreachStory,
  type FlowScenarioTrace,
  type StoryActSummary,
  type StoryScene,
  type StoryFlowGroup,
  type FlowPrefixProgress,
} from '@evidence/model-core';
import { hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import { ChevronRight, ChevronsUp, ListFilter } from 'lucide-react';
import {
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  cn,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_SECTION_LABELS,
  FlowDot,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  STORY_ROLE_BADGES,
  storyRoleOf,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';

const filters = {
  all: '全部',
  journeys: STORY_ROLE_BADGES.journey.label,
  stories: '短故事',
  breach: STORY_ROLE_BADGES.breach.label,
} as const;
type Filter = keyof typeof filters;

type FlowNavigatorRailProps = {
  pendingCount?: number;
  onReviewPending?: () => void;
  flowProgress?: ReadonlyMap<string, FlowPrefixProgress>;
  coverage?: readonly DeliveryStoryFlow[];
  frontierFlowIds?: ReadonlySet<string>;
  stories: readonly DomainStoryAST[];
  structuralFlows?: readonly FlowScenarioTrace[];
  journeys?: readonly FlowScenarioTrace[];
  activeJourneyActs?: readonly StoryActSummary[];
  activeActKey?: string;
  reviewScenes?: readonly StoryScene[];
  hardening?: HardeningJob;
  contextLabels?: ReadonlyMap<string, string>;
  contextKinds?: ReadonlyMap<string, ContextKind>;
  domainStories?: readonly AggregateStory[];
  activeDomainRef?: string;
  activeDomainStoryId?: string;
  onOpenDomain?: (contextRef: string, domainStoryId?: string) => void;
  terminalWorkObjectRefs?: ReadonlySet<string>;
  flow: FlowHighlightResult | null;
  selectedStoryId: string | null;
  activeStep: number | null;
  canPlay?: boolean;
  onPlay?: () => void;
  onSelectFlow: (storyId: string | null) => void;
  onSelectStep: (sequence: number) => void;
  onPreviewStep: (sequence: number | null) => void;
};

type FlowControls = Pick<
  FlowNavigatorRailProps,
  | 'flow'
  | 'reviewScenes'
  | 'hardening'
  | 'selectedStoryId'
  | 'activeStep'
  | 'canPlay'
  | 'onPlay'
  | 'onSelectFlow'
  | 'onSelectStep'
  | 'onPreviewStep'
>;
type Steps = FlowHighlightResult['orderedSteps'];
type Coverage = { bound: number; total: number };

const rowClass =
  'w-full rounded-md px-2 py-1.5 text-start text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary';
const selectionClass =
  'border-primary/20 bg-accent font-semibold text-primary hover:bg-accent';
const headingClass =
  'px-1.5 pt-2 pb-0.5 text-[11px] font-semibold text-muted-foreground';

function NavigatorSteps({ children }: { children: ReactNode }) {
  return (
    <details className="my-1 text-xs">
      <summary className="cursor-pointer rounded px-2 py-1 text-muted-foreground hover:bg-background focus-visible:outline-primary">
        流程步骤
      </summary>
      {children}
    </details>
  );
}

function FlowPlaybackDetails({
  flow,
  canPlay,
  onPlay,
}: Pick<FlowControls, 'onPlay' | 'canPlay'> & {
  flow: FlowHighlightResult;
}) {
  return (
    <>
      {flow.preconditions.length > 0 && (
        <section className="mx-2 my-2 border-l border-border pl-2 text-xs text-muted-foreground">
          <h3 className="font-semibold">既定领域前提</h3>
          <ul className="list-disc space-y-0.5 pl-4">
            {flow.preconditions.map(({ ref, label, detail }) => (
              <li key={ref} className="break-words">
                已有{label}
                {detail ? `《${detail}》` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
      {onPlay && (
        <Button
          variant="outline"
          size="xs"
          className="mt-1 ml-2"
          onClick={onPlay}
          disabled={!canPlay}
        >
          播放模拟
        </Button>
      )}
    </>
  );
}

function FlowSteps({
  flow,
  steps,
  activeStep,
  onSelectStep,
  onPreviewStep,
  reviewScenes,
  hardening,
  title,
  journey,
}: Pick<
  FlowControls,
  'activeStep' | 'onSelectStep' | 'onPreviewStep' | 'reviewScenes' | 'hardening'
> & {
  flow: FlowHighlightResult;
  steps: Steps;
  title: string;
  journey?: boolean;
}) {
  const scenesByIndex = new Map(
    reviewScenes?.map((scene) => [scene.stepIndex, scene]),
  );
  return (
    <ol aria-label={`${title}的步骤`} className="my-1">
      {steps.map((step, index) => {
        const acceptance = step.acceptanceStatus
          ? ACCEPTANCE_STATUS_LABELS[step.acceptanceStatus]
          : undefined;
        const scene = scenesByIndex.get(step.sequence);
        const stage =
          scene &&
          hardening?.storyId === scene.storyId &&
          hardening?.stepId === scene.stepId
            ? 'working'
            : scene?.hardeningStatus;
        return (
          <li key={step.sequence}>
            <button
              type="button"
              aria-current={activeStep === step.sequence ? 'step' : undefined}
              disabled={step.progressState === 'blocked'}
              title={step.summary}
              onMouseEnter={() => onPreviewStep(step.sequence)}
              onMouseLeave={() => onPreviewStep(null)}
              onFocus={() => onPreviewStep(step.sequence)}
              onBlur={() => onPreviewStep(null)}
              onClick={() => onSelectStep(step.sequence)}
              className={cn(
                rowClass,
                'flex gap-2 text-secondary-foreground aria-[current=step]:bg-accent',
              )}
            >
              <span
                className="inline-flex shrink-0 items-baseline gap-1 self-start rounded bg-surface px-1 font-semibold tabular-nums"
                style={{ color: FLOW_HIGHLIGHT_STYLES[step.role] }}
              >
                <FlowDot role={step.role} />
                {journey ? step.sequence : index + 1}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 wrap-anywhere">
                  {step.summary}
                </span>
                <span className="flex flex-wrap items-center gap-1 empty:hidden">
                  {flow.stepParticipants.get(step.sequence)?.roleifyEdgeIds
                    .length ? (
                    <Badge variant="outline">跨合同变化点</Badge>
                  ) : null}
                  {stage ? (
                    <IncrementalHardeningBadge status={stage} />
                  ) : (
                    acceptance && (
                      <Badge variant={acceptance.variant}>
                        {acceptance.label}
                      </Badge>
                    )
                  )}
                  {step.breached && (
                    <Badge variant="destructive">触发违约</Badge>
                  )}
                  {step.progressState === 'blocked' && (
                    <Badge variant="outline">已冻结</Badge>
                  )}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function ShortFlowSteps({
  flow,
  title,
  ...controls
}: FlowControls & { flow: FlowHighlightResult; title: string }) {
  return (
    <>
      <FlowPlaybackDetails {...controls} flow={flow} />
      <FlowSteps
        {...controls}
        flow={flow}
        title={title}
        steps={flow.orderedSteps.filter(({ inherited }) => !inherited)}
      />
    </>
  );
}

function JourneyActs({
  acts,
  activeActKey,
  flow,
  ...controls
}: FlowControls & {
  flow: FlowHighlightResult;
  acts: readonly StoryActSummary[];
  activeActKey?: string;
}) {
  const stepsId = useId();
  const openActKey = activeActKey ?? acts.at(-1)?.actKey;
  return (
    <>
      <FlowPlaybackDetails {...controls} flow={flow} />
      <ol aria-label="旅程分幕" className="mt-1 grid gap-0.5">
        {acts.map(
          (
            { actKey, storyTitle, alias, instanceLabel, stepIndexes },
            index,
          ) => {
            const open = openActKey === actKey;
            const id = `${stepsId}-${index}`;
            const title = alias ? `${storyTitle} [${alias}]` : storyTitle;
            const firstStep = stepIndexes[0];
            const scenes =
              controls.reviewScenes?.filter(({ stepIndex }) =>
                stepIndexes.includes(stepIndex),
              ) ?? [];
            const statuses = scenes.map(
              ({ hardeningStatus }) => hardeningStatus,
            );
            const active =
              controls.hardening &&
              scenes.some(
                ({ storyId, stepId }) =>
                  storyId === controls.hardening?.storyId &&
                  stepId === controls.hardening.stepId,
              );
            const status = active
              ? 'working'
              : (statuses.find((value) => value === 'awaiting_decision') ??
                statuses.find(
                  (value) => value === 'pending' || value === 'stale',
                ) ??
                statuses.find((value) => value === 'ready'));
            return (
              <li key={actKey} className="min-w-0">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-current={activeActKey === actKey ? 'true' : undefined}
                  aria-controls={id}
                  title={[title, instanceLabel].filter(Boolean).join(' · ')}
                  disabled={firstStep === undefined}
                  onClick={() =>
                    firstStep !== undefined && controls.onSelectStep(firstStep)
                  }
                  className={cn(
                    rowClass,
                    'flex min-h-6 items-center gap-1 border border-transparent aria-expanded:bg-accent/60',
                  )}
                >
                  <ChevronRight
                    aria-hidden="true"
                    className={cn(
                      'size-3 shrink-0 text-muted-foreground',
                      open && 'rotate-90',
                    )}
                  />
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {index + 1}.
                  </span>
                  <span className="min-w-0 flex-1 truncate">{storyTitle}</span>
                  {status && <IncrementalHardeningBadge status={status} />}
                  {alias && (
                    <Badge
                      variant="outline"
                      title={alias}
                      className="max-w-[35%] overflow-hidden"
                    >
                      <span className="truncate">{alias}</span>
                    </Badge>
                  )}
                  <span
                    className="shrink-0 tabular-nums text-muted-foreground"
                    aria-label={`${stepIndexes.length} 步`}
                  >
                    {stepIndexes.length}
                  </span>
                </button>
                <div
                  id={id}
                  hidden={!open}
                  className="ms-2 border-s border-border ps-1"
                >
                  {open && (
                    <FlowSteps
                      {...controls}
                      flow={flow}
                      title={title}
                      journey
                      steps={flow.orderedSteps.filter(({ sequence }) =>
                        stepIndexes.includes(sequence),
                      )}
                    />
                  )}
                </div>
              </li>
            );
          },
        )}
      </ol>
    </>
  );
}

type TreeRow = {
  story: DomainStoryAST;
  branch?: FlattenedBreachStory;
  draft?: StoryFlowGroup['lineageStatus'];
};

function branchSummary({ branch, draft, story }: TreeRow) {
  if (!branch) {
    return draft
      ? [
          '异常草稿',
          draft,
          story.forkedFrom?.triggerRuleRef,
          story.forkedFrom?.reason,
        ]
          .filter(Boolean)
          .join(' · ')
      : '';
  }
  const anchor =
    branch.depth === 1 && branch.forkSequence !== undefined
      ? `自第 ${branch.forkSequence} 步转入`
      : `接续《${branch.parentStoryTitle}》${branch.forkSequence === undefined ? '' : `第 ${branch.forkSequence} 步`}`;
  return [
    anchor,
    `L${branch.depth}`,
    branch.crossContextFromParent && '跨合同',
    branch.triggerRuleRef,
    branch.forkReason,
  ]
    .filter(Boolean)
    .join(' · ');
}

function FlowStatusDot({ progress }: { progress?: FlowPrefixProgress }) {
  const ready =
    progress && progress.totalCount > 0
      ? progress.compiledCount >= progress.totalCount
      : undefined;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'size-1.5 shrink-0 rounded-full',
        ready === undefined
          ? 'bg-neutral-dot'
          : ready
            ? 'bg-success'
            : 'bg-warning',
      )}
    />
  );
}

function StoryTree({
  rows,
  coverage,
  flowProgress,
  contextKind,
  terminalWorkObjectRefs,
  collapseToSelection,
  ...controls
}: FlowControls & {
  rows: readonly TreeRow[];
  flowProgress?: ReadonlyMap<string, FlowPrefixProgress>;
  coverage: ReadonlyMap<string, Coverage>;
  contextKind?: ContextKind;
  terminalWorkObjectRefs?: ReadonlySet<string>;
  collapseToSelection: boolean;
}) {
  const stepsId = useId();
  const { byId, children } = useMemo(() => {
    const byId = new Map(rows.map((row) => [row.story.id, row]));
    const children = new Map<string, string[]>();
    for (const { story, branch } of rows) {
      const root =
        branch && byId.has(branch.rootStoryId) ? branch.rootStoryId : '';
      const items = children.get(root) ?? [];
      items.push(story.id);
      children.set(root, items);
    }
    return { byId, children };
  }, [rows]);
  const { flow, selectedStoryId } = controls;
  const rootId = selectedStoryId
    ? byId.get(selectedStoryId)?.branch?.rootStoryId
    : undefined;
  const selectedRootId = rootId && byId.has(rootId) ? rootId : undefined;
  const tree = useTree<TreeRow>({
    rootItemId: '',
    initialState: {
      expandedItems: collapseToSelection
        ? selectedRootId
          ? [selectedRootId]
          : []
        : [...children.keys()].filter(Boolean),
    },
    getItemName: (item) => item.getItemData().story.title,
    isItemFolder: (item) => Boolean(children.get(item.getId())?.length),
    dataLoader: {
      getItem: (id) => byId.get(id)!,
      getChildren: (id) => children.get(id) ?? [],
    },
    features: [syncDataLoaderFeature, hotkeysCoreFeature],
    onPrimaryAction: (item) => controls.onSelectFlow(item.getId()),
    hotkeys: {
      expandOrDown: {
        hotkey: 'ArrowRight',
        canRepeat: true,
        preventDefault: true,
        handler: (_, tree) => {
          const item = tree.getFocusedItem();
          if (!item.isFolder()) return;
          if (!item.isExpanded()) item.expand();
          else {
            item.getChildren()[0]?.setFocused();
            tree.updateDomFocus();
          }
        },
      },
      collapseOrUp: { hotkey: 'ArrowLeft', preventDefault: true },
    },
  });
  useLayoutEffect(() => {
    tree.rebuildTree();
    const focused = tree.getState().focusedItem;
    if (focused && !tree.getItems().some((item) => item.getId() === focused))
      tree.applySubStateUpdate('focusedItem', null);
  }, [tree, byId]);
  useLayoutEffect(() => {
    if (!selectedRootId) return;
    const root = tree.getItemInstance(selectedRootId);
    if (!root.isExpanded()) root.expand();
  }, [tree, selectedRootId, selectedStoryId]);
  const items = tree.getItems().filter((item) => byId.has(item.getId()));
  const selectedIndex = items.findIndex(
    (item) => item.getId() === selectedStoryId,
  );
  const stepsIndex = flow?.storyId === selectedStoryId ? selectedIndex : -1;
  const selectedItem = items[stepsIndex];
  const selectedSummary =
    selectedItem && branchSummary(selectedItem.getItemData());
  return (
    <div className="grid min-w-0 gap-0.5">
      {/* Put step controls on their own grid row outside the ARIA tree. */}
      <div
        {...tree.getContainerProps('短故事列表')}
        className="col-start-1 row-start-1 grid min-w-0 grid-rows-subgrid"
        style={{ gridRowEnd: items.length + (stepsIndex < 0 ? 1 : 2) }}
      >
        {items.map((item, index) => {
          const id = item.getId();
          const row = item.getItemData();
          const { story } = row;
          const summary = branchSummary(row);
          const counts = coverage.get(id);
          const badge =
            STORY_ROLE_BADGES[
              storyRoleOf(story, contextKind, terminalWorkObjectRefs)
            ];
          return (
            <button
              {...item.getProps()}
              key={id}
              type="button"
              aria-label={`${badge.label} · ${story.title}${counts ? ` · 验收覆盖 ${counts.bound}/${counts.total}` : ''}${flowProgress?.get(id) ? ` · 已就绪 ${flowProgress.get(id)?.compiledCount}/${flowProgress.get(id)?.totalCount}` : ''}`}
              aria-selected={index === selectedIndex}
              aria-controls={index === stepsIndex ? stepsId : undefined}
              title={[story.title, summary].filter(Boolean).join(' · ')}
              onFocus={() => item.setFocused()}
              onClick={(event) => {
                item.setFocused();
                if (
                  item.isFolder() &&
                  event.target instanceof Element &&
                  event.target.closest('[data-branch-toggle]')
                ) {
                  if (item.isExpanded()) item.collapse();
                  else item.expand();
                } else item.primaryAction();
              }}
              className={cn(
                rowClass,
                'flex min-h-6 w-auto min-w-0 items-center gap-1 border border-transparent',
                item.getItemMeta().level === 1 && 'ms-1.5',
                index === selectedIndex && selectionClass,
              )}
              style={{
                gridRow:
                  index + (stepsIndex >= 0 && index > stepsIndex ? 2 : 1),
              }}
            >
              <FlowStatusDot progress={flowProgress?.get(id)} />
              <span className="min-w-0 flex-1 truncate">{story.title}</span>
              {!item.isFolder() && (
                <Badge variant={badge.variant} className="shrink-0 px-1.5">
                  {badge.label}
                </Badge>
              )}
              {item.isFolder() && (
                <span
                  data-branch-toggle=""
                  aria-hidden="true"
                  className="-my-1 -me-1.5 self-stretch px-1 py-1.5 text-muted-foreground"
                >
                  <ChevronRight
                    className={cn('size-3', item.isExpanded() && 'rotate-90')}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {selectedItem && flow && (
        <div
          id={stepsId}
          className="relative col-start-1 ms-1.5 min-w-0"
          style={{ gridRow: stepsIndex + 2 }}
        >
          <NavigatorSteps>
            {selectedSummary && (
              <p
                title={selectedSummary}
                className="truncate px-1.5 py-1 text-[10px] text-muted-foreground"
              >
                {selectedSummary}
              </p>
            )}
            <ShortFlowSteps
              {...controls}
              flow={flow}
              title={selectedItem.getItemName()}
            />
          </NavigatorSteps>
        </div>
      )}
    </div>
  );
}

export function FlowNavigatorRail({
  stories,
  coverage,
  pendingCount = 0,
  onReviewPending,
  flowProgress,
  frontierFlowIds,
  structuralFlows = [],
  journeys = [],
  activeJourneyActs,
  activeActKey,
  contextLabels,
  contextKinds,
  domainStories = [],
  activeDomainRef,
  activeDomainStoryId,
  onOpenDomain,
  terminalWorkObjectRefs,
  ...controls
}: FlowNavigatorRailProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [onlyUnready, setOnlyUnready] = useState(false);
  const [collapseCount, setCollapseCount] = useState(0);
  const [contextOverrides, setContextOverrides] = useState(
    new Map<string, { expanded: boolean; selectedStoryId: string | null }>(),
  );
  const contextId = useId();
  const search = query.trim().toLowerCase();
  const supportingDomains = [...(contextKinds ?? [])].flatMap(([id, kind]) => {
    if (kind !== 'domain' || filter !== 'all' || onlyUnready) return [];
    const label = contextLabels?.get(id) ?? id;
    const stories = domainStories.filter((story) => story.contextRef === id);
    const matching =
      !search || label.toLowerCase().includes(search)
        ? stories
        : stories.filter(({ title }) => title.toLowerCase().includes(search));
    return matching.length || !search || label.toLowerCase().includes(search)
      ? [{ id, label, stories: matching }]
      : [];
  });
  const groups = useMemo(() => buildStoryFlowGroups(stories), [stories]);
  const { stepsByFlow, countsByFlow } = useMemo(() => {
    const stepsByFlow = new Map<string, DeliveryStoryFlow['steps']>();
    const countsByFlow = new Map<string, Coverage>();
    for (const { storyId, steps, journey } of coverage ?? []) {
      const local = journey
        ? steps
        : steps.filter(({ origin }) => origin === 'local');
      const bound = local.filter(({ routeId }) => routeId !== null).length;
      stepsByFlow.set(storyId, local);
      countsByFlow.set(storyId, { bound, total: local.length });
    }
    return { stepsByFlow, countsByFlow };
  }, [coverage]);
  const { byContext, visibleJourneys, visibleStructural } = useMemo(() => {
    const isUnready = (id: string) => {
      const counts = countsByFlow.get(id);
      return (
        frontierFlowIds?.has(id) || (counts && counts.bound < counts.total)
      );
    };
    const matchesQuery = (...values: (string | undefined)[]) =>
      !search || values.some((value) => value?.toLowerCase().includes(search));
    const byContext = new Map<string, TreeRow[]>();
    const addStory = (row: TreeRow) => {
      const { story } = row;
      if (filter === 'breach' && story.kind !== 'breach_branch') return;
      if (onlyUnready && !isUnready(story.id)) return;
      if (
        !matchesQuery(
          story.title,
          story.id,
          branchSummary(row),
          ...story.steps.flatMap(({ activity, workObjectRef }) => [
            activity,
            workObjectRef,
          ]),
          ...(stepsByFlow.get(story.id) ?? []).map(
            ({ workObjectLabel }) => workObjectLabel,
          ),
        )
      )
        return;
      const rows = byContext.get(story.primaryContextRef) ?? [];
      rows.push(row);
      byContext.set(story.primaryContextRef, rows);
    };
    if (filter !== 'journeys') {
      for (const { root, branches, isOrphanDraft, lineageStatus } of groups) {
        addStory({
          story: root,
          draft: isOrphanDraft ? lineageStatus : undefined,
        });
        for (const branch of branches)
          addStory({ story: branch.story, branch });
      }
    }
    const visibleJourneys =
      filter === 'stories'
        ? []
        : journeys.filter(
            ({ flowTitle, flowId, kind, steps }) =>
              (filter !== 'breach' || kind === 'breach_branch') &&
              (!onlyUnready || isUnready(flowId)) &&
              matchesQuery(
                flowTitle,
                flowId,
                ...steps.flatMap(
                  ({ activity, entityLabel, prerequisiteAlias }) => [
                    activity,
                    entityLabel,
                    prerequisiteAlias,
                  ],
                ),
              ),
          );
    const visibleStructural =
      filter === 'all' && !onlyUnready
        ? structuralFlows.filter(({ flowTitle }) => matchesQuery(flowTitle))
        : [];
    return { byContext, visibleJourneys, visibleStructural };
  }, [
    countsByFlow,
    filter,
    frontierFlowIds,
    groups,
    journeys,
    onlyUnready,
    search,
    stepsByFlow,
    structuralFlows,
  ]);
  const resetDisclosure = () => {
    setCollapseCount(0);
    setContextOverrides(new Map());
    controls.onPreviewStep(null);
  };

  return (
    <aside
      aria-label="业务流"
      className="flex h-full w-full min-w-0 flex-col border-r border-border bg-surface"
    >
      <div className="flex h-[38px] shrink-0 items-center justify-between gap-1 px-3">
        <h2 className="min-w-0 truncate text-xs font-semibold text-muted-foreground">
          流程导航
        </h2>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="筛选流程"
              title="筛选流程"
              className={cn(
                (search || filter !== 'all' || onlyUnready) &&
                  'bg-accent text-primary',
              )}
            >
              <ListFilter aria-hidden="true" className="size-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            aria-label="流程筛选"
            className="flex w-60 flex-col gap-2.5 rounded-[10px] p-3"
          >
            <Input
              type="search"
              aria-label="搜索流程或步骤"
              placeholder="搜索流程或步骤…"
              className="h-7 text-xs"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                resetDisclosure();
              }}
            />
            <div className="flex items-center gap-1">
              <ToggleGroup
                type="single"
                aria-label="流程类型"
                value={filter}
                onValueChange={(value: Filter | '') => {
                  if (value) {
                    setFilter(value);
                    resetDisclosure();
                  }
                }}
                className="grid w-auto min-w-0 flex-1 grid-cols-4"
              >
                {(Object.keys(filters) as Filter[]).map((key) => (
                  <ToggleGroupItem
                    key={key}
                    value={key}
                    className="min-w-0 px-0 text-[11px] whitespace-nowrap"
                  >
                    {filters[key]}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="size-6 p-0 aria-pressed:bg-accent aria-pressed:text-primary"
                aria-label="仅未齐备"
                title="仅未齐备"
                aria-pressed={onlyUnready}
                onClick={() => {
                  setOnlyUnready((value) => !value);
                  resetDisclosure();
                }}
              >
                <ListFilter aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="self-start"
              onClick={() => {
                setCollapseCount((count) => count + 1);
                setContextOverrides(new Map());
                controls.onPreviewStep(null);
              }}
            >
              <ChevronsUp aria-hidden="true" /> 折叠全部
            </Button>
          </PopoverContent>
        </Popover>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-1 pb-2">
        {pendingCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="mb-2 w-full justify-start border-warning-border bg-warning-subtle px-2 text-warning hover:bg-warning-subtle hover:text-warning"
            onClick={onReviewPending}
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-current"
            />{' '}
            待拍板 <span className="ml-auto tabular-nums">{pendingCount}</span>
          </Button>
        )}
        {visibleJourneys.length > 0 && (
          <section
            aria-label={FLOW_SECTION_LABELS.journeys}
            className="mb-2 border-b border-border pb-2"
          >
            <h3 className={headingClass}>{FLOW_SECTION_LABELS.journeys}</h3>
            {visibleJourneys.map((trace) => {
              const selected = controls.selectedStoryId === trace.flowId;
              const flow =
                selected && controls.flow?.storyId === trace.flowId
                  ? controls.flow
                  : null;
              const actCount =
                (selected ? activeJourneyActs?.length : undefined) ??
                new Set(trace.steps.map(storyActKeyOf)).size;
              return (
                <div key={trace.flowId} className="mb-1 last:mb-0">
                  <button
                    type="button"
                    title={trace.flowTitle}
                    className={cn(
                      rowClass,
                      'flex min-h-7 items-center gap-1.5 border border-transparent tabular-nums',
                      selected && selectionClass,
                    )}
                    aria-pressed={selected}
                    onClick={() => controls.onSelectFlow(trace.flowId)}
                  >
                    <FlowStatusDot progress={flowProgress?.get(trace.flowId)} />
                    <span className="min-w-0 flex-1 truncate">
                      {trace.flowTitle}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {actCount} 幕
                    </span>
                  </button>
                  {flow && activeJourneyActs?.length ? (
                    <NavigatorSteps>
                      <JourneyActs
                        {...controls}
                        flow={flow}
                        acts={activeJourneyActs}
                        activeActKey={activeActKey}
                      />
                    </NavigatorSteps>
                  ) : null}
                </div>
              );
            })}
          </section>
        )}
        {byContext.size > 0 && (
          <section aria-label={FLOW_SECTION_LABELS.stories}>
            <h3 className={headingClass}>{FLOW_SECTION_LABELS.stories}</h3>
            {[...byContext].map(([id, rows], index) => {
              const label = contextLabels?.get(id) ?? id;
              const selected = rows.some(
                ({ story }) => story.id === controls.selectedStoryId,
              );
              const override = contextOverrides.get(id);
              const expanded =
                override &&
                (!selected ||
                  override.selectedStoryId === controls.selectedStoryId)
                  ? override.expanded
                  : selected ||
                    (!collapseCount &&
                      (index === 0 ||
                        !!search ||
                        filter !== 'all' ||
                        onlyUnready));
              const contentId = `${contextId}-${index}`;
              return (
                <div key={id} className="mb-1">
                  <button
                    type="button"
                    title={label}
                    aria-expanded={expanded}
                    aria-controls={contentId}
                    className={cn(
                      rowClass,
                      'flex min-h-6 items-center gap-1 text-muted-foreground',
                    )}
                    onClick={() =>
                      setContextOverrides((current) =>
                        new Map(current).set(id, {
                          expanded: !expanded,
                          selectedStoryId: controls.selectedStoryId,
                        }),
                      )
                    }
                  >
                    <ChevronRight
                      aria-hidden="true"
                      className={cn('size-3 shrink-0', expanded && 'rotate-90')}
                    />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <span className="shrink-0 tabular-nums">{rows.length}</span>
                  </button>
                  <div id={contentId} hidden={!expanded}>
                    {expanded && (
                      <StoryTree
                        key={`${filter}:${search}:${onlyUnready}:${collapseCount}`}
                        {...controls}
                        rows={rows}
                        coverage={countsByFlow}
                        flowProgress={flowProgress}
                        contextKind={contextKinds?.get(id)}
                        terminalWorkObjectRefs={terminalWorkObjectRefs}
                        collapseToSelection={collapseCount > 0}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        )}
        {visibleStructural.length > 0 && (
          <section aria-label={FLOW_SECTION_LABELS.structural}>
            <h3 className={headingClass}>{FLOW_SECTION_LABELS.structural}</h3>
            {visibleStructural.map((trace) => (
              <div key={trace.flowId}>
                <button
                  type="button"
                  className={cn(rowClass, 'truncate aria-pressed:bg-accent')}
                  title={trace.flowTitle}
                  aria-pressed={controls.selectedStoryId === trace.flowId}
                  onClick={() => controls.onSelectFlow(trace.flowId)}
                >
                  {trace.flowTitle}
                </button>
                {controls.flow?.storyId === trace.flowId && (
                  <NavigatorSteps>
                    <ShortFlowSteps
                      {...controls}
                      flow={controls.flow}
                      title={trace.flowTitle}
                    />
                  </NavigatorSteps>
                )}
              </div>
            ))}
          </section>
        )}
        {onOpenDomain && supportingDomains.length > 0 && (
          <section aria-label="支撑域">
            <h3 className={headingClass}>支撑域</h3>
            {supportingDomains.map(({ id, label, stories }) => (
              <div key={id}>
                <button
                  type="button"
                  className={cn(rowClass, 'aria-pressed:bg-accent')}
                  aria-pressed={activeDomainRef === id}
                  onClick={() => onOpenDomain(id)}
                >
                  {label}
                </button>
                {stories.length > 0 && (activeDomainRef === id || search) && (
                  <NavigatorSteps>
                    {stories.map((story) => (
                      <button
                        key={story.id}
                        type="button"
                        className={cn(rowClass, 'aria-pressed:bg-accent')}
                        aria-pressed={activeDomainStoryId === story.id}
                        onClick={() => onOpenDomain(id, story.id)}
                      >
                        {story.title}
                      </button>
                    ))}
                  </NavigatorSteps>
                )}
              </div>
            ))}
          </section>
        )}
        {!byContext.size &&
          !supportingDomains.length &&
          !visibleJourneys.length &&
          !visibleStructural.length && (
            <p
              role="status"
              className="px-1.5 py-1 text-xs text-muted-foreground"
            >
              {stories.length || journeys.length || structuralFlows.length
                ? '没有匹配的业务流'
                : '暂无业务流'}
            </p>
          )}
      </div>
    </aside>
  );
}
