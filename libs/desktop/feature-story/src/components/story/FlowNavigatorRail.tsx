import type { AggregateStory } from '@evidence/schema';
import type { DeliveryStoryFlow } from '@evidence/desktop-contracts/delivery';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ContextKind, DomainStoryAST } from '@evidence/schema';
import { TriageInboxSection } from './TriageInboxSection';
import { searchStories, type StorySearchResult } from '../../model/storySearch';
import type {
  StoryLocation,
  StoryLocationRequest,
} from '../../model/storyLocation';
import type { TriageItem } from '../../model/triageItems';
import type { SupportingService } from '../../model/supportingStorySources';
import {
  buildStoryFlowGroups,
  storyActKeyOf,
  type FlattenedBreachStory,
  type FlowScenarioTrace,
  type StoryFlowGroup,
  type FlowPrefixProgress,
} from '@evidence/model-core';
import { hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import {
  BookOpen,
  ChevronRight,
  ChevronsDown,
  ChevronsUp,
  ListFilter,
  ListTree,
  FileSearch,
  Folder,
  GitBranch,
  Route,
  Search,
  Workflow,
} from 'lucide-react';
import {
  Badge,
  Button,
  cn,
  DisclosureContent,
  Empty,
  EmptyTitle,
  FLOW_SECTION_LABELS,
  Input,
  SelectField,
  SelectItem,
  STORY_ROLE_BADGES,
  storyRoleOf,
} from '@evidence/desktop-ui-kit';

const filters = {
  all: '全部类型',
  journeys: STORY_ROLE_BADGES.journey.label,
  stories: FLOW_SECTION_LABELS.stories,
  breach: STORY_ROLE_BADGES.breach.label,
  reads: '查阅故事',
} as const;
type Filter = keyof typeof filters;

type FlowNavigatorRailProps = {
  searchIndex?: readonly StorySearchResult[];
  detailsLoading?: boolean;
  onOpenSearchResult?: (result: StorySearchResult) => void;
  onLocate?: (location: StoryLocation) => boolean;
  favorites?: ReadonlySet<string>;
  location?: StoryLocationRequest;
  searchRef?: React.Ref<HTMLInputElement>;
  focusedReading?: boolean;
  onExitFocus?: () => void;
  closeOverlay?: React.ReactNode;
  flowProgress?: ReadonlyMap<string, FlowPrefixProgress>;
  coverage?: readonly DeliveryStoryFlow[];
  stories: readonly DomainStoryAST[];
  structuralFlows?: readonly FlowScenarioTrace[];
  journeys?: readonly FlowScenarioTrace[];
  contextLabels?: ReadonlyMap<string, string>;
  contextKinds?: ReadonlyMap<string, ContextKind>;
  domainStories?: readonly AggregateStory[];
  supportingServices?: readonly SupportingService[];
  onOpenSupportingCredential?: (
    serviceId: string,
    credentialId: string,
  ) => void;
  readStories?: readonly { id: string; title: string }[];
  onOpenWhatIf?: () => void;
  onAskStep?: () => void;
  onOpenReadStory?: (id: string) => void;
  renderReadTools?: (id: string, title: string) => React.ReactNode;
  activeDomainRef?: string;
  activeDomainStoryId?: string;
  onOpenDomain?: (contextRef: string, domainStoryId?: string) => void;
  terminalWorkObjectRefs?: ReadonlySet<string>;
  triageItems?: readonly TriageItem[];
  triageControls?: React.ComponentProps<typeof TriageInboxSection>['controls'];
  activeTriageItem?: Pick<TriageItem, 'kind' | 'id'>;
  activeStep?: number | null;
  onSelectTriageItem?: (item: TriageItem) => void;
  selectedStoryId: string | null;
  onSelectFlow: (storyId: string | null) => void;
  onPreviewStep: (sequence: number | null) => void;
};

type FlowControls = Pick<
  FlowNavigatorRailProps,
  'selectedStoryId' | 'onSelectFlow'
>;
type Coverage = { bound: number; total: number };
type Disclosure = { expanded: boolean };
const noResults: readonly StorySearchResult[] = [];

const rowClass =
  'w-full rounded-md px-2 py-1.5 text-start text-xs transition-[background-color,color] duration-(--duration-state) ease-(--ease-state) hover:bg-muted focus-visible:transition-none focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary';
const chevronClass =
  'size-3 shrink-0 motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)';
const selectionClass =
  'border-primary/20 bg-accent font-semibold text-primary hover:bg-accent';
const headingClass =
  'px-2 py-2 text-[11px] font-semibold text-muted-foreground';

function JourneyActs({
  trace,
  storyTitles,
  activeActKey,
  activeSteps,
  onOpenAct,
}: {
  trace: FlowScenarioTrace;
  storyTitles: ReadonlyMap<string, string>;
  activeActKey?: string;
  activeSteps?: React.ReactNode;
  onOpenAct: (stepKey: string) => void;
}) {
  const acts = new Map<string, (typeof trace.steps)[number][]>();
  for (const step of trace.steps) {
    const actKey = storyActKeyOf(step);
    const steps = acts.get(actKey) ?? [];
    steps.push(step);
    acts.set(actKey, steps);
  }
  return (
    <ol aria-label="旅程分幕" className="mt-1 grid gap-0.5">
      {[...acts].map(([actKey, steps], index) => {
        const first = steps[0]!;
        const title = storyTitles.get(first.storyId) ?? first.storyId;
        const alias = first.prerequisiteAlias;
        return (
          <li key={actKey} className="min-w-0">
            <button
              type="button"
              aria-current={activeActKey === actKey ? 'true' : undefined}
              title={[title, alias, first.instanceLabel]
                .filter(Boolean)
                .join(' · ')}
              onClick={() => onOpenAct(first.ref)}
              className={cn(
                rowClass,
                'flex min-h-6 items-start gap-1 border border-transparent',
                activeActKey === actKey && 'bg-accent/60',
              )}
            >
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {index + 1}.
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{title}</span>
                {(alias || first.instanceLabel) && (
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {[alias, first.instanceLabel].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              <span
                className="shrink-0 tabular-nums text-muted-foreground"
                aria-label={steps.length + ' 步'}
              >
                {steps.length}
              </span>
            </button>
            {activeActKey === actKey && activeSteps}
          </li>
        );
      })}
    </ol>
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
  disclosure,
  followSelection,
  instant,
  selectedSteps,
  ...controls
}: FlowControls & {
  rows: readonly TreeRow[];
  flowProgress?: ReadonlyMap<string, FlowPrefixProgress>;
  coverage: ReadonlyMap<string, Coverage>;
  contextKind?: ContextKind;
  terminalWorkObjectRefs?: ReadonlySet<string>;
  disclosure?: Disclosure;
  followSelection: boolean;
  instant: boolean;
  selectedSteps: React.ReactNode;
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
  const [keyboardChange, setKeyboardChange] = useState(false);
  const previousDisclosure = useRef(disclosure);
  const [stepsReopened, setStepsReopened] = useState<Disclosure>();
  const groupId = useId();
  const rootId = selectedStoryId
    ? byId.get(selectedStoryId)?.branch?.rootStoryId
    : undefined;
  const selectedRootId = rootId && byId.has(rootId) ? rootId : undefined;
  const tree = useTree<TreeRow>({
    rootItemId: '',
    initialState: {
      expandedItems:
        disclosure?.expanded === false
          ? []
          : [...children.keys()].filter(Boolean),
    },
    getItemName: (item) => item.getItemData().story.title,
    isItemFolder: (item) => Boolean(children.get(item.getId())?.length),
    dataLoader: {
      getItem: (id) => byId.get(id)!,
      getChildren: (id) => children.get(id) ?? [],
    },
    features: [syncDataLoaderFeature, hotkeysCoreFeature],
    onPrimaryAction: (item) => {
      setStepsReopened(disclosure);
      controls.onSelectFlow(item.getId());
    },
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
    if (!followSelection || !selectedRootId) return;
    const root = tree.getItemInstance(selectedRootId);
    if (!root.isExpanded()) root.expand();
  }, [tree, followSelection, selectedRootId, selectedStoryId]);
  useLayoutEffect(() => {
    if (!disclosure || previousDisclosure.current === disclosure) return;
    previousDisclosure.current = disclosure;
    tree.applySubStateUpdate(
      'expandedItems',
      disclosure.expanded ? [...children.keys()].filter(Boolean) : [],
    );
  }, [tree, disclosure, children]);
  const visible = new Map(tree.getItems().map((item) => [item.getId(), item]));
  const immediate = instant || keyboardChange;
  const renderSteps = (id: string) =>
    id === selectedStoryId &&
    (disclosure?.expanded !== false || stepsReopened === disclosure)
      ? selectedSteps
      : null;
  return (
    <div
      {...tree.getContainerProps(`${FLOW_SECTION_LABELS.stories}列表`)}
      onKeyDownCapture={(event) => {
        if (event.key.startsWith('Arrow')) setKeyboardChange(true);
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
              aria-label={`${badge.label} · ${story.title}${counts ? ` · 验收覆盖 ${counts.bound}/${counts.total}` : ''}${flowProgress?.get(id) ? ` · 已编译 ${flowProgress.get(id)?.compiledCount}/${flowProgress.get(id)?.totalCount}` : ''}`}
              aria-selected={isSelected}
              aria-owns={isFolder && expanded ? branchGroupId : undefined}
              title={[story.title, summary].filter(Boolean).join(' · ')}
              onFocus={() => item?.setFocused()}
              onClick={(event) => {
                if (!item) return;
                setKeyboardChange(false);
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
                'group flex min-h-9 w-auto min-w-0 items-center gap-2 border border-transparent text-[13px]',
                id !== root && 'ms-1.5',
                isSelected && selectionClass,
              )}
            >
              <span
                aria-hidden="true"
                className="relative shrink-0 text-muted-foreground"
              >
                {row.branch || row.draft ? (
                  <GitBranch className="size-3.5" />
                ) : (
                  <BookOpen className="size-3.5" />
                )}
                {flowProgress?.get(id) && (
                  <span className="absolute -right-0.5 -bottom-0.5 flex rounded-full bg-surface">
                    <FlowStatusDot progress={flowProgress.get(id)} />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{story.title}</span>
              {!isFolder && (
                <Badge
                  variant={badge.variant}
                  className="shrink-0 rounded bg-muted px-1 text-[10px] group-aria-selected:bg-surface"
                >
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
            {renderSteps(root)}
            {branchIds.length > 0 && (
              <DisclosureContent
                id={branchGroupId}
                role="group"
                open={expanded}
                instant={immediate}
              >
                <div className="grid gap-0.5 pt-0.5">
                  {branchIds.map((id) => (
                    <div key={id} className="grid min-w-0">
                      {renderRow(id)}
                      {renderSteps(id)}
                    </div>
                  ))}
                </div>
              </DisclosureContent>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function FlowNavigatorRail({
  searchIndex = noResults,
  detailsLoading,
  onOpenSearchResult,
  onLocate,
  favorites,
  location,
  searchRef,
  focusedReading,
  onExitFocus,
  closeOverlay,
  stories,
  coverage,
  flowProgress,
  structuralFlows = [],
  journeys = [],
  contextLabels,
  contextKinds,
  domainStories = [],
  readStories = [],
  onOpenReadStory,
  renderReadTools,
  onOpenWhatIf,
  onAskStep,
  activeDomainRef,
  activeDomainStoryId,
  onOpenDomain,
  supportingServices = [],
  onOpenSupportingCredential,
  terminalWorkObjectRefs,
  triageItems = [],
  triageControls,
  activeTriageItem,
  activeStep,
  onSelectTriageItem,
  ...controls
}: FlowNavigatorRailProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [browseFilter, setBrowseFilter] = useState<Filter>('all');
  const [onlyUnready, setOnlyUnready] = useState(false);
  const [disclosure, setDisclosure] = useState<Disclosure>();
  const [inboxCollapseCount, setInboxCollapseCount] = useState(0);
  const [contextOverrides, setContextOverrides] = useState(
    new Map<string, boolean>(),
  );
  const [reopened, setReopened] = useState<string>();
  const [journeyOverrides, setJourneyOverrides] = useState(
    new Map<string, boolean>(),
  );
  const storyTitles = useMemo(
    () => new Map(stories.map(({ id, title }) => [id, title])),
    [stories],
  );
  const [favoritesClosed, setFavoritesClosed] = useState(false);
  const previousFavorites = useRef(favorites);
  useLayoutEffect(() => {
    if (
      favorites &&
      [...favorites].some((id) => !previousFavorites.current?.has(id))
    )
      setFavoritesClosed(false);
    previousFavorites.current = favorites;
  }, [favorites]);
  const contextId = useId();
  const resultsId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [activeResultId, setActiveResultId] = useState<string>();
  const showingResults = !!query.trim() || onlyUnready;
  const results = useMemo(
    () => searchStories(searchIndex, query, filter, onlyUnready),
    [searchIndex, query, filter, onlyUnready],
  );
  const resultGroups = new Map<string, StorySearchResult[]>();
  for (const row of results) {
    const group = resultGroups.get(row.groupId) ?? [];
    group.push(row);
    resultGroups.set(row.groupId, group);
  }
  const orderedResults = [...resultGroups.values()].flat();
  const activeResult =
    orderedResults.find(({ id }) => id === activeResultId) ?? orderedResults[0];
  const resultIndexes = new Map(
    orderedResults.map(({ id }, index) => [id, index]),
  );
  const activeResultIndex = activeResult
    ? resultIndexes.get(activeResult.id)!
    : -1;
  const steps = useMemo(
    () =>
      searchIndex.filter(
        ({ step, destination }) =>
          step &&
          destination.kind === 'flow' &&
          destination.location.flowId === controls.selectedStoryId &&
          !destination.location.fieldName &&
          !destination.location.engineering &&
          !destination.location.item,
      ),
    [searchIndex, controls.selectedStoryId],
  );
  const favoriteRows = searchIndex.filter(
    ({ destination, type, breach }) =>
      destination.kind === 'flow' &&
      !destination.location.stepKey &&
      favorites?.has(destination.location.flowId) &&
      (browseFilter === 'all' ||
        (browseFilter === 'breach' ? breach : type === browseFilter)),
  );
  const visibleReads =
    (browseFilter === 'all' || browseFilter === 'reads') && onOpenReadStory
      ? readStories
      : [];
  const supportingDomains = [...(contextKinds ?? [])].flatMap(([id, kind]) =>
    kind === 'domain' && browseFilter === 'all'
      ? [
          {
            id,
            label: contextLabels?.get(id) ?? id,
            stories: domainStories.filter((story) => story.contextRef === id),
          },
        ]
      : [],
  );
  const visibleServices =
    browseFilter === 'all' && onOpenSupportingCredential
      ? supportingServices
      : [];
  const groups = useMemo(() => buildStoryFlowGroups(stories), [stories]);
  const countsByFlow = useMemo(() => {
    const counts = new Map<string, Coverage>();
    for (const { storyId, steps, journey } of coverage ?? []) {
      const local = journey
        ? steps
        : steps.filter(({ origin }) => origin === 'local');
      counts.set(storyId, {
        bound: local.filter(({ routeId }) => routeId !== null).length,
        total: local.length,
      });
    }
    return counts;
  }, [coverage]);
  const byContext = useMemo(() => {
    const byContext = new Map<string, TreeRow[]>();
    const addStory = (row: TreeRow) => {
      const { story } = row;
      if (browseFilter === 'breach' && story.kind !== 'breach_branch') return;
      const rows = byContext.get(story.primaryContextRef) ?? [];
      rows.push(row);
      byContext.set(story.primaryContextRef, rows);
    };
    if (browseFilter !== 'journeys' && browseFilter !== 'reads') {
      for (const { root, branches, isOrphanDraft, lineageStatus } of groups) {
        addStory({
          story: root,
          draft: isOrphanDraft ? lineageStatus : undefined,
        });
        for (const branch of branches)
          addStory({ story: branch.story, branch });
      }
    }
    return byContext;
  }, [browseFilter, groups]);
  const visibleJourneys =
    browseFilter === 'stories' || browseFilter === 'reads'
      ? []
      : journeys.filter(
          ({ kind, exception }) =>
            browseFilter !== 'breach' || kind === 'breach_branch' || exception,
        );
  const visibleStructural = browseFilter === 'all' ? structuralFlows : [];
  const filtered = showingResults || filter !== 'all';
  const hasFlows = !!(
    stories.length ||
    journeys.length ||
    structuralFlows.length ||
    readStories.length ||
    [...(contextKinds?.values() ?? [])].includes('domain')
  );
  const clearFilters = () => {
    setQuery('');
    setFilter('all');
    setBrowseFilter('all');
    setOnlyUnready(false);
    setActiveResultId(undefined);
  };
  const followSelection =
    !location || location.source === 'initial' || location.source === 'tree';
  const currentJourney = journeys.find(
    ({ flowId }) => flowId === controls.selectedStoryId,
  );
  const currentStep =
    activeStep == null
      ? currentJourney?.steps[0]
      : currentJourney?.steps.find(({ sequence }) => sequence === activeStep);
  const currentAct = currentStep && storyActKeyOf(currentStep);
  const selectedSteps = steps.length > 0 && (
    <section
      aria-label="当前流程步骤"
      className="ms-3 mt-1 mb-1 grid gap-px border-s border-border ps-1.5"
    >
      {steps.map(({ id, label, detail, step, unready, destination }, index) => {
        if (
          !step ||
          destination.kind !== 'flow' ||
          (currentAct && storyActKeyOf({ ref: step.key }) !== currentAct)
        )
          return null;
        return (
          <button
            key={id}
            type="button"
            className={cn(
              rowClass,
              'flex min-h-7 min-w-0 items-center gap-2 py-1 text-muted-foreground aria-[current=step]:bg-primary/8 aria-[current=step]:font-semibold aria-[current=step]:text-primary',
            )}
            aria-current={step.sequence === activeStep ? 'step' : undefined}
            title={[label, detail].filter(Boolean).join(' · ')}
            onClick={() =>
              onLocate?.({ ...destination.location, source: 'tree' })
            }
          >
            <span
              aria-hidden="true"
              className="shrink-0 text-[10px] font-normal tabular-nums"
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="min-w-0 truncate">
              {step.entityLabel ?? label}
              {detail && <span className="sr-only"> · {detail}</span>}
            </span>
            {unready && (
              <span
                aria-hidden="true"
                className="ms-auto size-1.5 shrink-0 rounded-full bg-warning"
              />
            )}
          </button>
        );
      })}
      {onOpenWhatIf && activeStep != null && (
        <Button
          variant="ghost"
          size="xs"
          className="w-fit"
          onClick={onOpenWhatIf}
        >
          如果违约或超时
        </Button>
      )}
    </section>
  );
  const renderActs = (trace: FlowScenarioTrace) => {
    const selected = currentJourney === trace;
    return (
      <JourneyActs
        trace={trace}
        storyTitles={storyTitles}
        activeActKey={selected ? currentAct : undefined}
        activeSteps={selected && selectedSteps}
        onOpenAct={(stepKey) =>
          onLocate?.({ flowId: trace.flowId, stepKey, source: 'act' })
        }
      />
    );
  };
  const renderSteps = (id: string) =>
    controls.selectedStoryId === id &&
    (disclosure?.expanded !== false || reopened === id)
      ? selectedSteps
      : null;
  const toggleAll = () => {
    const expanded = disclosure?.expanded === false;
    setDisclosure({ expanded });
    setContextOverrides(new Map());
    setJourneyOverrides(new Map());
    setReopened(undefined);
    setFavoritesClosed(!expanded);
    if (!expanded) setInboxCollapseCount((count) => count + 1);
    controls.onPreviewStep(null);
  };
  const revealResult = (index: number) => {
    const root = listRef.current;
    const row = root?.querySelector<HTMLElement>(
      `[data-story-result-index="${index}"]`,
    );
    if (!root || !row) return;
    const viewport = root.getBoundingClientRect();
    const bounds = row.getBoundingClientRect();
    if (bounds.top < viewport.top) root.scrollTop += bounds.top - viewport.top;
    else if (bounds.bottom > viewport.bottom)
      root.scrollTop += bounds.bottom - viewport.bottom;
  };

  useLayoutEffect(() => {
    if (showingResults && !focusedReading) return;
    const current = listRef.current?.querySelector<HTMLElement>(
      '[aria-current="step"]',
    );
    current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeStep, controls.selectedStoryId, focusedReading, showingResults]);
  const currentTitle = currentJourney?.flowTitle ?? steps[0]?.group;
  if (focusedReading && currentTitle) {
    return (
      <aside
        aria-label="业务流"
        className="flex h-full min-w-0 flex-col border-r border-border bg-surface"
      >
        <div className="flex items-center justify-between gap-1 border-b border-border p-2">
          <Button variant="ghost" size="sm" onClick={onExitFocus}>
            <ListTree aria-hidden="true" /> 全部流程
          </Button>
          {closeOverlay}
        </div>
        <div
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
        >
          <h2 className="px-2 py-3 text-sm font-semibold wrap-anywhere">
            {currentTitle}
          </h2>
          {currentJourney ? renderActs(currentJourney) : selectedSteps}
        </div>
      </aside>
    );
  }
  return (
    <aside
      aria-label="业务流"
      className="flex h-full w-full min-w-0 flex-col border-r border-border bg-surface"
    >
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-1 px-5">
        <h2 className="min-w-0 truncate text-sm font-semibold">流程导航</h2>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={
              disclosure?.expanded === false ? '展开全部' : '折叠全部'
            }
            title={disclosure?.expanded === false ? '展开全部' : '折叠全部'}
            disabled={showingResults}
            onClick={toggleAll}
          >
            {disclosure?.expanded === false ? (
              <ChevronsDown size={14} aria-hidden="true" />
            ) : (
              <ChevronsUp size={14} aria-hidden="true" />
            )}
          </Button>
          {closeOverlay}
        </div>
      </div>
      <div
        data-no-motion=""
        className="grid shrink-0 gap-3 border-b border-border px-3.5 pt-0.5 pb-3.5"
      >
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-3.5 text-muted-foreground"
          />
          <Input
            ref={searchRef}
            data-workbench-flow-search=""
            type="search"
            aria-label="搜索流程或步骤"
            placeholder="搜索流程、角色、字段或金额…"
            size="md"
            className="w-full border-border bg-muted/50 pl-8"
            value={query}
            aria-controls={showingResults ? resultsId : undefined}
            aria-activedescendant={
              activeResult ? `${resultsId}-${activeResultIndex}` : undefined
            }
            onKeyDown={(event) => {
              if (
                event.nativeEvent.isComposing ||
                event.nativeEvent.keyCode === 229 ||
                event.repeat
              )
                return;
              if (event.key === 'Escape' && query) {
                event.preventDefault();
                setQuery('');
                if (!onlyUnready) setBrowseFilter(filter);
                setActiveResultId(undefined);
              } else if (event.key === 'Enter' && activeResult) {
                event.preventDefault();
                onOpenSearchResult?.(activeResult);
              } else if (
                activeResult &&
                (event.key === 'ArrowDown' || event.key === 'ArrowUp')
              ) {
                event.preventDefault();
                const index = Math.max(
                  0,
                  Math.min(
                    orderedResults.length - 1,
                    activeResultIndex + (event.key === 'ArrowDown' ? 1 : -1),
                  ),
                );
                setActiveResultId(orderedResults[index]?.id);
                revealResult(index);
              }
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveResultId(undefined);
            }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <SelectField
            aria-label="流程类型"
            value={filter}
            size="sm"
            className="h-[30px] border-border"
            onValueChange={(value) => {
              setFilter(value as Filter);
              if (!showingResults) setBrowseFilter(value as Filter);
              setActiveResultId(undefined);
            }}
          >
            {(Object.keys(filters) as Filter[]).map((key) => (
              <SelectItem key={key} value={key}>
                {filters[key]}
              </SelectItem>
            ))}
          </SelectField>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-[30px] whitespace-nowrap aria-pressed:bg-accent aria-pressed:text-primary"
            aria-pressed={onlyUnready}
            onClick={() => {
              if (onlyUnready && !query.trim()) setBrowseFilter(filter);
              setOnlyUnready((value) => !value);
              setActiveResultId(undefined);
            }}
          >
            <ListFilter size={14} aria-hidden="true" />
            仅未就绪
          </Button>
        </div>
      </div>
      {filtered && (
        <div className="flex shrink-0 justify-end px-2 pb-1">
          <Button variant="ghost" size="xs" onClick={clearFilters}>
            清除筛选
          </Button>
        </div>
      )}
      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pt-2.5 pb-2"
      >
        {onSelectTriageItem && (
          <TriageInboxSection
            items={triageItems}
            onSelect={onSelectTriageItem}
            collapseCount={inboxCollapseCount}
            activeItem={activeTriageItem ?? location?.item}
            controls={triageControls}
            onAskStep={onAskStep}
          />
        )}
        {showingResults && (
          <div id={resultsId} aria-label="流程搜索结果">
            {detailsLoading && query.trim() && (
              <p role="status" className={headingClass}>
                正在更新字段与路由索引
              </p>
            )}
            {[...resultGroups].map(([groupId, rows]) => (
              <section
                key={groupId}
                aria-label={rows[0]?.group}
                className="mb-2"
              >
                <h3 className={headingClass}>{rows[0]?.group}</h3>
                {rows.map((row) => {
                  const index = resultIndexes.get(row.id)!;
                  return (
                    <Button
                      key={row.id}
                      id={`${resultsId}-${index}`}
                      data-story-result-index={index}
                      variant="ghost"
                      size="xs"
                      className={cn(
                        'h-auto w-full flex-col items-start gap-0 whitespace-normal py-1 text-start',
                        row === activeResult && 'bg-accent text-primary',
                      )}
                      onClick={() => onOpenSearchResult?.(row)}
                    >
                      <span>{row.label}</span>
                      {row.detail && (
                        <span className="text-[10px] font-normal text-muted-foreground">
                          {row.detail}
                        </span>
                      )}
                    </Button>
                  );
                })}
              </section>
            ))}
            {!results.length && (
              <Empty>
                <EmptyTitle
                  role={detailsLoading && query.trim() ? undefined : 'status'}
                >
                  {hasFlows ? '没有匹配的业务流' : '暂无业务流'}
                </EmptyTitle>
              </Empty>
            )}
          </div>
        )}
        <div hidden={showingResults}>
          {favoriteRows.length > 0 && (
            <section aria-label="收藏" className="mb-2">
              <Button
                variant="ghost"
                size="xs"
                aria-expanded={!favoritesClosed}
                onClick={() => setFavoritesClosed((closed) => !closed)}
              >
                <ChevronRight
                  className={cn(chevronClass, !favoritesClosed && 'rotate-90')}
                  aria-hidden="true"
                />
                收藏
              </Button>
              <DisclosureContent open={!favoritesClosed}>
                {favoriteRows.map(
                  ({ id, label, destination }) =>
                    destination.kind === 'flow' && (
                      <button
                        key={id}
                        type="button"
                        className={cn(rowClass, 'aria-pressed:bg-accent')}
                        aria-pressed={
                          destination.location.flowId ===
                          controls.selectedStoryId
                        }
                        onClick={() =>
                          onLocate?.({
                            ...destination.location,
                            source: 'favorite',
                          })
                        }
                      >
                        {label}
                      </button>
                    ),
                )}
              </DisclosureContent>
            </section>
          )}
          {visibleJourneys.length > 0 && (
            <section
              data-no-motion={filtered || undefined}
              aria-label={FLOW_SECTION_LABELS.journeys}
              className="mb-2"
            >
              <h3 className={cn(headingClass, 'flex items-center gap-2')}>
                <ListTree aria-hidden="true" className="size-3" />
                <span className="flex-1">{FLOW_SECTION_LABELS.journeys}</span>
                <span className="tabular-nums">{visibleJourneys.length}</span>
              </h3>
              {visibleJourneys.map((trace) => {
                const selected = controls.selectedStoryId === trace.flowId;
                const actCount = new Set(trace.steps.map(storyActKeyOf)).size;
                const open =
                  journeyOverrides.get(trace.flowId) ??
                  disclosure?.expanded ??
                  selected;
                return (
                  <div key={trace.flowId} className="mb-1 last:mb-0">
                    <div className="flex min-w-0 items-start gap-0.5">
                      <button
                        type="button"
                        title={trace.flowTitle}
                        className={cn(
                          rowClass,
                          'flex min-h-9 items-center gap-2 border border-transparent text-[13px] tabular-nums',
                          selected && selectionClass,
                        )}
                        aria-pressed={selected}
                        onClick={() => {
                          setReopened(trace.flowId);
                          setJourneyOverrides((current) =>
                            new Map(current).set(trace.flowId, true),
                          );
                          controls.onSelectFlow(trace.flowId);
                        }}
                      >
                        <Route
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-muted-foreground"
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {trace.flowTitle}
                        </span>
                        <span className="shrink-0 rounded bg-muted px-1 text-[10px] text-muted-foreground">
                          {actCount} 幕
                        </span>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={
                          trace.flowTitle +
                          (open ? ' · 收起分幕' : ' · 展开分幕')
                        }
                        aria-expanded={open}
                        onClick={() =>
                          setJourneyOverrides((current) =>
                            new Map(current).set(trace.flowId, !open),
                          )
                        }
                      >
                        <ChevronRight
                          aria-hidden="true"
                          className={cn(chevronClass, open && 'rotate-90')}
                        />
                      </Button>
                    </div>
                    <DisclosureContent open={open} instant={filtered}>
                      {renderActs(trace)}
                    </DisclosureContent>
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
              <h3 className={cn(headingClass, 'flex items-center gap-2')}>
                <ListTree aria-hidden="true" className="size-3" />
                <span className="flex-1">{FLOW_SECTION_LABELS.stories}</span>
                <span className="tabular-nums">
                  {[...byContext.values()].reduce(
                    (sum, rows) => sum + rows.length,
                    0,
                  )}
                </span>
              </h3>
              {[...byContext].map(([id, rows], index) => {
                const label = contextLabels?.get(id) ?? id;
                const selected = rows.some(
                  ({ story }) => story.id === controls.selectedStoryId,
                );
                const expanded =
                  contextOverrides.get(id) ??
                  disclosure?.expanded ??
                  (index === 0 ||
                    filter !== 'all' ||
                    (followSelection && selected));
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
                        'flex min-h-9 items-center gap-2 ps-4 text-[13px] font-semibold',
                      )}
                      onClick={() =>
                        setContextOverrides((current) =>
                          new Map(current).set(id, !expanded),
                        )
                      }
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className={cn(chevronClass, expanded && 'rotate-90')}
                      />
                      <Folder
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      <span className="shrink-0 tabular-nums">
                        {rows.length}
                      </span>
                    </button>
                    <DisclosureContent
                      id={contentId}
                      open={expanded}
                      instant={filtered}
                      className="ms-6 border-s border-border ps-1.5"
                    >
                      <StoryTree
                        {...controls}
                        rows={rows}
                        selectedSteps={selectedSteps}
                        coverage={countsByFlow}
                        flowProgress={flowProgress}
                        contextKind={contextKinds?.get(id)}
                        terminalWorkObjectRefs={terminalWorkObjectRefs}
                        disclosure={disclosure}
                        followSelection={followSelection}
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
                    className={cn(
                      rowClass,
                      'flex items-center gap-2 aria-pressed:bg-accent',
                    )}
                    title={trace.flowTitle}
                    aria-pressed={controls.selectedStoryId === trace.flowId}
                    onClick={() => {
                      setReopened(trace.flowId);
                      controls.onSelectFlow(trace.flowId);
                    }}
                  >
                    <Workflow
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0 truncate">{trace.flowTitle}</span>
                  </button>
                  {renderSteps(trace.flowId)}
                </div>
              ))}
            </section>
          )}
          {((onOpenDomain && supportingDomains.length > 0) ||
            visibleServices.length > 0) && (
            <section data-no-motion={filtered || undefined} aria-label="支撑域">
              <h3 className={headingClass}>支撑域</h3>
              {onOpenDomain &&
                supportingDomains.map(({ id, label, stories }) => (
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
                        (reopened === id ||
                          disclosure?.expanded === true ||
                          (disclosure?.expanded !== false &&
                            activeDomainRef === id))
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
              {visibleServices.map(({ id, label, credentials }) => {
                const open =
                  contextOverrides.get(id) ?? disclosure?.expanded === true;
                return (
                  <div key={id}>
                    <button
                      type="button"
                      className={cn(rowClass, 'flex items-center gap-2')}
                      aria-expanded={open}
                      onClick={() =>
                        setContextOverrides((current) =>
                          new Map(current).set(id, !open),
                        )
                      }
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className={cn(chevronClass, open && 'rotate-90')}
                      />
                      {label}
                    </button>
                    <DisclosureContent open={open} instant={filtered}>
                      <div className="ms-2 border-s border-border ps-1">
                        {credentials.map((credential) => (
                          <button
                            key={credential.id}
                            type="button"
                            className={rowClass}
                            aria-haspopup="dialog"
                            onClick={() =>
                              onOpenSupportingCredential?.(id, credential.id)
                            }
                          >
                            {credential.label}
                          </button>
                        ))}
                      </div>
                    </DisclosureContent>
                  </div>
                );
              })}
            </section>
          )}
          {visibleReads.length > 0 && (
            <section
              data-no-motion={filtered || undefined}
              aria-label="查阅故事"
            >
              <h3 className={headingClass}>查阅故事</h3>
              {visibleReads.map(({ id, title }) => (
                <div key={id} className="flex min-w-0 items-center">
                  <button
                    type="button"
                    className={cn(rowClass, 'flex items-center gap-2')}
                    onClick={() => onOpenReadStory?.(id)}
                  >
                    <FileSearch
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0 truncate">{title}</span>
                  </button>
                  {renderReadTools?.(id, title)}
                </div>
              ))}
            </section>
          )}
          {!byContext.size &&
            !visibleJourneys.length &&
            !visibleStructural.length &&
            !visibleReads.length &&
            !supportingDomains.length &&
            !visibleServices.length && (
              <Empty>
                <EmptyTitle role="status">
                  {hasFlows ? '没有匹配的业务流' : '暂无业务流'}
                </EmptyTitle>
              </Empty>
            )}
        </div>
      </div>
    </aside>
  );
}
