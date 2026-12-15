import type { AggregateStory } from '@evidence/schema';
import { IncrementalHardeningBadge } from '@evidence/desktop-feature-agent';
import type { HardeningJob } from '@evidence/model-session';
import type { DeliveryStoryFlow } from '@evidence/desktop-contracts/delivery';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ContextKind, DomainStoryAST } from '@evidence/schema';
import { TriageInboxSection } from './TriageInboxSection';
import type { TriageItem } from '../../screens/editor/triageItems';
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
  Badge,
  Button,
  cn,
  DisclosureContent,
  FLOW_SECTION_LABELS,
  Input,
  SelectField,
  SelectItem,
  STORY_ROLE_BADGES,
  storyRoleOf,
} from '@evidence/desktop-ui-kit';

const filters = {
  all: '全部',
  journeys: STORY_ROLE_BADGES.journey.label,
  stories: FLOW_SECTION_LABELS.stories,
  breach: STORY_ROLE_BADGES.breach.label,
} as const;
type Filter = keyof typeof filters;

type FlowNavigatorRailProps = {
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
  readStories?: readonly { id: string; title: string }[];
  onOpenReadStory?: (id: string) => void;
  activeDomainRef?: string;
  activeDomainStoryId?: string;
  onOpenDomain?: (contextRef: string, domainStoryId?: string) => void;
  terminalWorkObjectRefs?: ReadonlySet<string>;
  triageItems?: readonly TriageItem[];
  activeStep?: number | null;
  onSelectTriageItem?: (item: TriageItem) => void;
  selectedStoryId: string | null;
  onSelectFlow: (storyId: string | null) => void;
  onSelectStep: (sequence: number) => void;
  onPreviewStep: (sequence: number | null) => void;
};

type FlowControls = Pick<
  FlowNavigatorRailProps,
  | 'selectedStoryId'
  | 'onSelectFlow'
  | 'onSelectStep'
  | 'reviewScenes'
  | 'hardening'
>;
type Coverage = { bound: number; total: number };

const rowClass =
  'w-full rounded-md px-2 py-1.5 text-start text-xs transition-[background-color,color] duration-(--duration-state) ease-(--ease-state) hover:bg-muted focus-visible:transition-none focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary';
const chevronClass =
  'size-3 shrink-0 motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)';
const selectionClass =
  'border-primary/20 bg-accent font-semibold text-primary hover:bg-accent';
const headingClass =
  'px-1.5 pt-2 pb-0.5 text-[11px] font-semibold text-muted-foreground';

function JourneyActs({
  acts,
  activeActKey,
  ...controls
}: FlowControls & {
  acts: readonly StoryActSummary[];
  activeActKey?: string;
}) {
  const openActKey = activeActKey ?? acts.at(-1)?.actKey;
  return (
    <>
      <ol aria-label="旅程分幕" className="mt-1 grid gap-0.5">
        {acts.map(
          (
            { actKey, storyTitle, alias, instanceLabel, stepIndexes },
            index,
          ) => {
            const open = openActKey === actKey;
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
                  aria-current={activeActKey === actKey ? 'true' : undefined}
                  title={[title, instanceLabel].filter(Boolean).join(' · ')}
                  disabled={firstStep === undefined}
                  onClick={() =>
                    firstStep !== undefined && controls.onSelectStep(firstStep)
                  }
                  className={cn(
                    rowClass,
                    'flex min-h-6 items-center gap-1 border border-transparent',
                    open && 'bg-accent/60',
                  )}
                >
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
  collapseCount,
  instant,
  ...controls
}: FlowControls & {
  rows: readonly TreeRow[];
  flowProgress?: ReadonlyMap<string, FlowPrefixProgress>;
  coverage: ReadonlyMap<string, Coverage>;
  contextKind?: ContextKind;
  terminalWorkObjectRefs?: ReadonlySet<string>;
  collapseCount: number;
  instant: boolean;
}) {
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
  const { selectedStoryId } = controls;
  const [keyboardChange, setKeyboardChange] = useState<number | null>(null);
  const previousCollapse = useRef(collapseCount);
  const groupId = useId();
  const rootId = selectedStoryId
    ? byId.get(selectedStoryId)?.branch?.rootStoryId
    : undefined;
  const selectedRootId = rootId && byId.has(rootId) ? rootId : undefined;
  const tree = useTree<TreeRow>({
    rootItemId: '',
    initialState: {
      expandedItems: collapseCount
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
  useLayoutEffect(() => {
    if (previousCollapse.current === collapseCount) return;
    previousCollapse.current = collapseCount;
    tree.applySubStateUpdate(
      'expandedItems',
      selectedRootId ? [selectedRootId] : [],
    );
  }, [tree, collapseCount, selectedRootId]);
  const visible = new Map(tree.getItems().map((item) => [item.getId(), item]));
  const immediate = instant || keyboardChange === collapseCount;
  return (
    <div
      {...tree.getContainerProps(`${FLOW_SECTION_LABELS.stories}列表`)}
      onKeyDownCapture={(event) => {
        if (event.key.startsWith('Arrow')) setKeyboardChange(collapseCount);
      }}
      className="grid min-w-0 gap-0.5"
      data-no-motion={immediate || undefined}
    >
      {(children.get('') ?? []).map((root, index) => {
        const expanded = visible.get(root)?.isExpanded() ?? false;
        const branchIds = children.get(root) ?? [];
        const branchGroupId = `${groupId}-${index}`;
        const renderRow = (id: string) => {
          const item = visible.get(id);
          const row = byId.get(id)!;
          const isFolder = Boolean(children.get(id)?.length);
          const isSelected = id === selectedStoryId;
          const { story } = row;
          const summary = branchSummary(row);
          const counts = coverage.get(id);
          const badge =
            STORY_ROLE_BADGES[
              storyRoleOf(story, contextKind, terminalWorkObjectRefs)
            ];
          return (
            <button
              {...item?.getProps()}
              key={id}
              type="button"
              aria-label={`${badge.label} · ${story.title}${counts ? ` · 验收覆盖 ${counts.bound}/${counts.total}` : ''}${flowProgress?.get(id) ? ` · 已就绪 ${flowProgress.get(id)?.compiledCount}/${flowProgress.get(id)?.totalCount}` : ''}`}
              aria-selected={isSelected}
              aria-owns={isFolder && expanded ? branchGroupId : undefined}
              title={[story.title, summary].filter(Boolean).join(' · ')}
              onFocus={() => item?.setFocused()}
              onClick={(event) => {
                if (!item) return;
                setKeyboardChange(null);
                item.setFocused();
                if (
                  isFolder &&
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
                id !== root && 'ms-1.5',
                isSelected && selectionClass,
              )}
            >
              <FlowStatusDot progress={flowProgress?.get(id)} />
              <span className="min-w-0 flex-1 truncate">{story.title}</span>
              {!isFolder && (
                <Badge variant={badge.variant} className="shrink-0 px-1.5">
                  {badge.label}
                </Badge>
              )}
              {isFolder && (
                <span
                  data-branch-toggle=""
                  aria-hidden="true"
                  className="-my-1 -me-1.5 self-stretch px-1 py-1.5 text-muted-foreground"
                >
                  <ChevronRight
                    className={cn(chevronClass, expanded && 'rotate-90')}
                  />
                </span>
              )}
            </button>
          );
        };
        return (
          <div key={root} className="grid min-w-0">
            {renderRow(root)}
            {branchIds.length > 0 && (
              <DisclosureContent
                id={branchGroupId}
                role="group"
                open={expanded}
                instant={immediate}
              >
                <div className="grid gap-0.5 pt-0.5">
                  {branchIds.map(renderRow)}
                </div>
              </DisclosureContent>
            )}
          </div>
        );
      })}
    </div>
  );
}

function JourneyDisclosure({
  acts,
  open,
  instant,
  ...props
}: Omit<React.ComponentProps<typeof JourneyActs>, 'acts'> & {
  acts?: readonly StoryActSummary[];
  open: boolean;
  instant: boolean;
}) {
  const [snapshot, setSnapshot] = useState(acts);
  if (acts && acts !== snapshot) setSnapshot(acts);
  return (
    <DisclosureContent open={open && !!snapshot?.length} instant={instant}>
      {snapshot?.length ? <JourneyActs {...props} acts={snapshot} /> : null}
    </DisclosureContent>
  );
}

export function FlowNavigatorRail({
  stories,
  coverage,
  flowProgress,
  frontierFlowIds,
  structuralFlows = [],
  journeys = [],
  activeJourneyActs,
  activeActKey,
  contextLabels,
  contextKinds,
  domainStories = [],
  readStories = [],
  onOpenReadStory,
  activeDomainRef,
  activeDomainStoryId,
  onOpenDomain,
  terminalWorkObjectRefs,
  triageItems = [],
  activeStep,
  onSelectTriageItem,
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
  const filtered = !!search || filter !== 'all' || onlyUnready;
  const [reopened, setReopened] = useState<string>();
  const visibleReads =
    filter === 'all' && !onlyUnready && onOpenReadStory
      ? readStories.filter(
          ({ title, id }) =>
            title.toLowerCase().includes(search) ||
            id.toLowerCase().includes(search),
        )
      : [];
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
    setReopened(undefined);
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
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="折叠全部"
          title="折叠全部"
          onClick={() => {
            setCollapseCount((count) => count + 1);
            setReopened(undefined);
            setContextOverrides(new Map());
            controls.onPreviewStep(null);
          }}
        >
          <ChevronsUp aria-hidden="true" />
        </Button>
      </div>
      <div
        data-no-motion=""
        className="flex shrink-0 items-center gap-1 px-2 pb-1"
      >
        <Input
          type="search"
          aria-label="搜索流程或步骤"
          placeholder="搜索流程…"
          className="h-7 min-w-0 flex-1 text-xs"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            resetDisclosure();
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="shrink-0 aria-pressed:bg-accent aria-pressed:text-primary"
          aria-pressed={onlyUnready}
          onClick={() => {
            setOnlyUnready((value) => !value);
            resetDisclosure();
          }}
        >
          <ListFilter aria-hidden="true" />
          仅未就绪
        </Button>
        <SelectField
          aria-label="流程类型"
          value={filter}
          size="sm"
          className="max-w-20 shrink-0 px-1 text-xs"
          onValueChange={(value) => {
            setFilter(value as Filter);
            resetDisclosure();
          }}
        >
          {(Object.keys(filters) as Filter[]).map((key) => (
            <SelectItem key={key} value={key}>
              {filters[key]}
            </SelectItem>
          ))}
        </SelectField>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-1 pb-2 [scrollbar-gutter:stable]">
        {onSelectTriageItem && (
          <TriageInboxSection
            items={triageItems}
            onSelect={onSelectTriageItem}
            collapseCount={collapseCount}
            activeFlowId={controls.selectedStoryId}
            activeStep={activeStep}
          />
        )}
        {visibleJourneys.length > 0 && (
          <section
            data-no-motion={filtered || undefined}
            aria-label={FLOW_SECTION_LABELS.journeys}
            className="mb-2 border-b border-border pb-2"
          >
            <h3 className={headingClass}>{FLOW_SECTION_LABELS.journeys}</h3>
            {visibleJourneys.map((trace) => {
              const selected = controls.selectedStoryId === trace.flowId;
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
                    onClick={() => {
                      setReopened(trace.flowId);
                      controls.onSelectFlow(trace.flowId);
                    }}
                  >
                    <FlowStatusDot progress={flowProgress?.get(trace.flowId)} />
                    <span className="min-w-0 flex-1 truncate">
                      {trace.flowTitle}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {actCount} 幕
                    </span>
                  </button>
                  <JourneyDisclosure
                    {...controls}
                    acts={selected ? activeJourneyActs : undefined}
                    open={
                      selected && (!collapseCount || reopened === trace.flowId)
                    }
                    instant={filtered}
                    activeActKey={activeActKey}
                  />
                </div>
              );
            })}
          </section>
        )}
        {byContext.size > 0 && (
          <section
            data-no-motion={filtered || undefined}
            aria-label={`${FLOW_SECTION_LABELS.stories}导航`}
          >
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
                      className={cn(chevronClass, expanded && 'rotate-90')}
                    />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <span className="shrink-0 tabular-nums">{rows.length}</span>
                  </button>
                  <DisclosureContent
                    id={contentId}
                    open={expanded}
                    instant={filtered}
                  >
                    <StoryTree
                      key={`${filter}:${search}:${onlyUnready}`}
                      {...controls}
                      rows={rows}
                      coverage={countsByFlow}
                      flowProgress={flowProgress}
                      contextKind={contextKinds?.get(id)}
                      terminalWorkObjectRefs={terminalWorkObjectRefs}
                      collapseCount={collapseCount}
                      instant={filtered}
                    />
                  </DisclosureContent>
                </div>
              );
            })}
          </section>
        )}
        {visibleStructural.length > 0 && (
          <section
            data-no-motion={filtered || undefined}
            aria-label={FLOW_SECTION_LABELS.structural}
          >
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
              </div>
            ))}
          </section>
        )}
        {onOpenDomain && supportingDomains.length > 0 && (
          <section data-no-motion={filtered || undefined} aria-label="支撑域">
            <h3 className={headingClass}>支撑域</h3>
            {supportingDomains.map(({ id, label, stories }) => (
              <div key={id}>
                <button
                  type="button"
                  className={cn(rowClass, 'aria-pressed:bg-accent')}
                  aria-pressed={activeDomainRef === id}
                  onClick={() => {
                    setReopened(id);
                    onOpenDomain(id);
                  }}
                >
                  {label}
                </button>
                <DisclosureContent
                  instant={filtered}
                  open={
                    stories.length > 0 &&
                    (!!search ||
                      (activeDomainRef === id &&
                        (!collapseCount || reopened === id)))
                  }
                >
                  <div className="ms-2 border-s border-border ps-1">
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
                  </div>
                </DisclosureContent>
              </div>
            ))}
          </section>
        )}
        {visibleReads.length > 0 && (
          <section data-no-motion={filtered || undefined} aria-label="查阅故事">
            <h3 className={headingClass}>查阅故事</h3>
            {visibleReads.map(({ id, title }) => (
              <button
                key={id}
                type="button"
                className={rowClass}
                onClick={() => onOpenReadStory?.(id)}
              >
                {title}
              </button>
            ))}
          </section>
        )}
        {!byContext.size &&
          !visibleReads.length &&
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
