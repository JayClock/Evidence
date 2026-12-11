import type { DeliveryStoryFlow } from '@evidence/desktop-contracts/delivery';
import { useId, useLayoutEffect, useMemo, useState } from 'react';
import type { DomainStoryAST } from '@evidence/schema';
import type { FlowHighlightResult } from '@evidence/canvas-interaction';
import {
  buildStoryFlowGroups,
  type FlattenedBreachStory,
  type StoryFlowGroup,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import { hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import { ChevronRight } from 'lucide-react';
import {
  Badge,
  Button,
  cn,
  Input,
  ToggleGroup,
  ToggleGroupItem,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_TO_ROLE,
  FlowDot,
} from '@evidence/desktop-ui-kit';

type FlowDrawerProps = {
  coverage?: readonly DeliveryStoryFlow[];
  stories: readonly DomainStoryAST[];
  structuralFlows?: readonly FlowScenarioTrace[];
  journeys?: readonly FlowScenarioTrace[];
  contextLabels?: ReadonlyMap<string, string>;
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
  FlowDrawerProps,
  | 'flow'
  | 'selectedStoryId'
  | 'activeStep'
  | 'canPlay'
  | 'onPlay'
  | 'onSelectFlow'
  | 'onSelectStep'
  | 'onPreviewStep'
>;
type Filter = 'all' | 'primary' | 'breach';

const rowClass =
  'w-full rounded px-2 py-1 text-start text-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary';

function FlowSteps({
  flow,
  activeStep,
  canPlay,
  onPlay,
  onSelectStep,
  onPreviewStep,
  title,
}: Omit<FlowControls, 'flow' | 'onSelectFlow' | 'selectedStoryId'> & {
  flow: FlowHighlightResult;
  title: string;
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
      <ol aria-label={`${title}的步骤`} className="my-1">
        {flow.orderedSteps
          .filter(({ inherited }) => !inherited)
          .map((step, index) => (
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
                  {index + 1}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 [overflow-wrap:anywhere]">
                    {step.summary}
                  </span>
                  <span className="flex flex-wrap items-center gap-1 empty:hidden">
                    {flow.stepParticipants.get(step.sequence)?.roleifyEdgeIds
                      .length ? (
                      <small className="rounded border px-1">
                        跨合同变化点
                      </small>
                    ) : null}
                    {step.acceptanceStatus && (
                      <small className="rounded border px-1">
                        {step.acceptanceStatus === 'compiled'
                          ? '已验收'
                          : step.acceptanceStatus === 'frontier'
                            ? '前沿'
                            : step.acceptanceStatus === 'fragment'
                              ? '可复用片段'
                              : '等待前序'}
                      </small>
                    )}
                    {step.breached && (
                      <small className="rounded bg-destructive-subtle px-1 text-destructive">
                        触发违约
                      </small>
                    )}
                    {step.progressState === 'blocked' && (
                      <small className="rounded border px-1">已冻结</small>
                    )}
                  </span>
                </span>
              </button>
            </li>
          ))}
      </ol>
    </>
  );
}

function filterGroups(
  groups: readonly StoryFlowGroup[],
  byStory: ReadonlyMap<string, DeliveryStoryFlow>,
  query: string,
  filter: Filter,
) {
  const matches = (story: DomainStoryAST) => {
    if (!query) return true;
    const projected = byStory.get(story.id)?.steps;
    return [
      story.title,
      story.forkedFrom?.triggerRuleRef,
      story.forkedFrom?.reason,
      ...story.steps.flatMap(({ activity, workObjectRef }) => [
        activity,
        workObjectRef,
      ]),
      ...(projected ?? []).flatMap((step) =>
        step.origin === 'local' ? [step.workObjectLabel] : [],
      ),
    ].some((value) => value?.toLowerCase().includes(query));
  };
  return groups.flatMap((group) => {
    const branches =
      filter === 'primary'
        ? []
        : group.branches.filter(({ story }) => matches(story));
    const rootMatches =
      matches(group.root) &&
      (filter === 'all' ||
        (filter === 'primary' ? !group.isOrphanDraft : group.isOrphanDraft));
    // Keep the parent as orientation when only a branch matches the search.
    return rootMatches || branches.length ? [{ ...group, branches }] : [];
  });
}

type TreeRow = {
  story: DomainStoryAST;
  branch?: FlattenedBreachStory;
  draft?: StoryFlowGroup['lineageStatus'];
};

function StoryTree({
  groups,
  byStory,
  terminalWorkObjectRefs,
  ...controls
}: FlowControls & {
  groups: readonly StoryFlowGroup[];
  byStory: ReadonlyMap<string, DeliveryStoryFlow>;
  terminalWorkObjectRefs?: ReadonlySet<string>;
}) {
  const stepsId = useId();
  const { rows, children } = useMemo(() => {
    const rows = new Map<string, TreeRow>();
    const children = new Map<string, string[]>([
      ['', groups.map(({ root }) => root.id)],
    ]);
    for (const { root, branches, isOrphanDraft, lineageStatus } of groups) {
      rows.set(root.id, {
        story: root,
        draft: isOrphanDraft ? lineageStatus : undefined,
      });
      children.set(
        root.id,
        branches.map(({ story }) => story.id),
      );
      for (const branch of branches)
        rows.set(branch.story.id, { story: branch.story, branch });
    }
    return { rows, children };
  }, [groups]);
  const { flow, selectedStoryId } = controls;
  const selectedRootId = selectedStoryId
    ? rows.get(selectedStoryId)?.branch?.rootStoryId
    : undefined;
  const tree = useTree<TreeRow>({
    rootItemId: '',
    initialState: { expandedItems: groups.map(({ root }) => root.id) },
    getItemName: (item) => item.getItemData().story.title,
    isItemFolder: (item) => Boolean(children.get(item.getId())?.length),
    dataLoader: {
      getItem: (id) => rows.get(id)!,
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
  }, [tree, rows]);
  useLayoutEffect(() => {
    if (!selectedRootId) return;
    const root = tree.getItemInstance(selectedRootId);
    if (!root.isExpanded()) root.expand();
  }, [tree, selectedRootId, selectedStoryId]);
  const items = tree.getItems().filter((item) => rows.has(item.getId()));
  const selectedIndex = items.findIndex(
    (item) => item.getId() === selectedStoryId,
  );
  const stepsIndex = flow?.storyId === selectedStoryId ? selectedIndex : -1;
  return (
    <div className="grid min-w-0 gap-1">
      {/* The steps occupy an inline grid row without putting extra controls inside the ARIA tree. */}
      <div
        {...tree.getContainerProps('流程列表')}
        className="col-start-1 row-start-1 grid min-w-0 grid-rows-subgrid"
        style={{ gridRowEnd: items.length + (stepsIndex < 0 ? 1 : 2) }}
      >
        {items.map((item, index) => {
          const id = item.getId();
          const { story, branch, draft } = item.getItemData();
          const selected = index === selectedIndex;
          const terminal =
            story.kind === 'breach_branch' &&
            story.steps.some(({ workObjectRef }) =>
              terminalWorkObjectRefs?.has(workObjectRef),
            );
          const projected = byStory
            .get(id)
            ?.steps.filter(({ origin }) => origin === 'local');
          const props = item.getProps();
          return (
            <button
              {...props}
              key={id}
              type="button"
              aria-label={undefined}
              aria-selected={selected}
              aria-controls={index === stepsIndex ? stepsId : undefined}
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
                } else {
                  item.primaryAction();
                }
              }}
              className={cn(
                rowClass,
                'flex w-auto min-w-0 items-start gap-1.5 border border-transparent [overflow-wrap:anywhere]',
                item.getItemMeta().level === 1 && 'ms-2',
                (branch || draft) &&
                  (terminal
                    ? 'border-destructive-border bg-destructive-subtle'
                    : 'border-warning-border bg-warning-subtle'),
                selected && 'border-primary bg-accent font-semibold',
              )}
              style={{
                gridRow:
                  index + (stepsIndex >= 0 && index > stepsIndex ? 2 : 1),
              }}
            >
              <span
                className="mt-0.5 flex h-4 shrink-0 items-center"
                aria-hidden="true"
              >
                <FlowDot role={FLOW_KIND_TO_ROLE[story.kind]} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span>{story.title}</span>
                <span className="flex flex-wrap gap-1">
                  {draft ? (
                    <Badge
                      variant="warning"
                      className="max-w-full shrink whitespace-normal"
                    >
                      异常草稿 · {draft}
                    </Badge>
                  ) : null}
                  {branch ? (
                    <>
                      <Badge variant={terminal ? 'destructive' : 'warning'}>
                        {terminal ? '终局 · ' : ''}L{branch.depth}
                      </Badge>
                      {branch.crossContextFromParent ? (
                        <Badge variant="info">跨合同</Badge>
                      ) : null}
                    </>
                  ) : !draft ? (
                    <Badge variant="outline">L0 · 主流程</Badge>
                  ) : null}
                </span>
                {branch ? (
                  <span className="text-[10px] font-normal text-secondary-foreground">
                    {branch.depth === 1 && branch.forkSequence !== undefined
                      ? `自第 ${branch.forkSequence} 步转入`
                      : `↳ 接续《${branch.parentStoryTitle}》${branch.forkSequence === undefined ? '' : `第 ${branch.forkSequence} 步`}`}
                  </span>
                ) : null}
                {branch?.triggerRuleRef || branch?.forkReason ? (
                  <span className="text-[10px] font-normal text-secondary-foreground">
                    {branch.triggerRuleRef
                      ? `规则: ${branch.triggerRuleRef}`
                      : ''}
                    {branch.triggerRuleRef && branch.forkReason ? ' · ' : ''}
                    {branch.forkReason}
                  </span>
                ) : null}
                {projected ? (
                  <span className="text-[10px] font-normal text-secondary-foreground">
                    验收覆盖 {projected.filter((step) => step.routeId).length}/
                    {projected.length}
                  </span>
                ) : null}
              </span>
              {item.isFolder() ? (
                <span
                  data-branch-toggle=""
                  aria-hidden="true"
                  className="-my-1 -me-2 self-stretch p-1.5 text-muted-foreground"
                >
                  <ChevronRight
                    className={cn('size-3', item.isExpanded() && 'rotate-90')}
                  />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {stepsIndex >= 0 && flow ? (
        <div
          id={stepsId}
          className={cn(
            'relative col-start-1 min-w-0',
            items[stepsIndex]?.getItemMeta().level === 1 && 'ms-2',
          )}
          style={{ gridRow: stepsIndex + 2 }}
        >
          <FlowSteps
            {...controls}
            flow={flow}
            title={items[stepsIndex]!.getItemName()}
          />
        </div>
      ) : null}
    </div>
  );
}

export function FlowDrawer({
  stories,
  coverage,
  terminalWorkObjectRefs,
  structuralFlows = [],
  journeys = [],
  contextLabels,
  ...controls
}: FlowDrawerProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const search = query.trim().toLowerCase();
  const byStory = useMemo(
    () => new Map(coverage?.map((flow) => [flow.storyId, flow])),
    [coverage],
  );
  const groups = useMemo(() => buildStoryFlowGroups(stories), [stories]);
  const visible = useMemo(
    () => filterGroups(groups, byStory, search, filter),
    [groups, byStory, search, filter],
  );
  const byContext = new Map<string, StoryFlowGroup[]>();
  for (const group of visible) {
    const id = group.root.primaryContextRef;
    const contextGroups = byContext.get(id) ?? [];
    contextGroups.push(group);
    byContext.set(id, contextGroups);
  }
  const visibleJourneys = journeys.filter(
    ({ flowTitle, flowId, kind }) =>
      `${flowTitle} ${flowId}`.toLowerCase().includes(search) &&
      (filter === 'all' ||
        (filter === 'primary' && kind === 'primary') ||
        (filter === 'breach' && kind === 'breach_branch')),
  );
  const projectedSteps = coverage?.flatMap((flow) =>
    flow.steps.filter(({ origin }) => origin === 'local'),
  );

  return (
    <aside
      aria-label="业务流"
      data-workbench-chrome=""
      className="flex w-[220px] shrink-0 flex-col border-r border-border bg-surface"
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-border px-3">
        <h2 className="text-xs font-semibold text-foreground">
          业务流 ({stories.length + structuralFlows.length + journeys.length})
        </h2>
        {projectedSteps && (
          <Badge title="所有业务流中已绑定接口的验收步骤">
            验收覆盖 {projectedSteps.filter((step) => step.routeId).length}/
            {projectedSteps.length}
          </Badge>
        )}
      </header>
      <div className="flex shrink-0 flex-col gap-2 border-b border-border p-2">
        <Input
          type="search"
          aria-label="搜索流程或步骤"
          placeholder="搜索流程或步骤..."
          className="h-7 text-xs"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ToggleGroup
          type="single"
          aria-label="流程类型"
          value={filter}
          onValueChange={(value: Filter | '') => {
            if (value) setFilter(value);
          }}
        >
          <ToggleGroupItem value="all">全部</ToggleGroupItem>
          <ToggleGroupItem value="primary">主流程</ToggleGroupItem>
          <ToggleGroupItem value="breach">违约处置</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {filter !== 'breach' &&
          structuralFlows
            .filter(({ flowTitle }) => flowTitle.toLowerCase().includes(search))
            .map((trace) => (
              <section key={trace.flowId} className="flex flex-col gap-1">
                <button
                  type="button"
                  className={rowClass}
                  aria-pressed={controls.selectedStoryId === trace.flowId}
                  onClick={() => controls.onSelectFlow(trace.flowId)}
                >
                  {trace.flowTitle}
                </button>
                {controls.flow?.storyId === trace.flowId && (
                  <FlowSteps
                    {...controls}
                    flow={controls.flow}
                    title={trace.flowTitle}
                  />
                )}
              </section>
            ))}
        {visible.length > 0 && (
          <h3 className="px-2 py-1 text-xs font-semibold">按上下文走查</h3>
        )}
        {[...byContext].map(([id, contextGroups]) => (
          <section key={id} className="mb-2">
            {contextLabels?.get(id) && (
              <h4 className="px-2 text-xs text-muted-foreground">
                {contextLabels.get(id)}
              </h4>
            )}
            <StoryTree
              key={`${filter}:${search}`}
              groups={contextGroups}
              byStory={byStory}
              terminalWorkObjectRefs={terminalWorkObjectRefs}
              {...controls}
            />
          </section>
        ))}
        {visibleJourneys.length > 0 && (
          <section aria-label="组合旅程">
            <h3 className="px-2 py-1 text-xs font-semibold">组合旅程</h3>
            {visibleJourneys.map((trace) => (
              <div key={trace.flowId}>
                <button
                  type="button"
                  className={rowClass}
                  aria-pressed={controls.selectedStoryId === trace.flowId}
                  onClick={() => controls.onSelectFlow(trace.flowId)}
                >
                  {trace.flowTitle}
                </button>
                {controls.flow?.storyId === trace.flowId && (
                  <FlowSteps
                    {...controls}
                    flow={controls.flow}
                    title={trace.flowTitle}
                  />
                )}
              </div>
            ))}
          </section>
        )}
        {!visible.length &&
        !visibleJourneys.length &&
        structuralFlows.length === 0 ? (
          <p
            role="status"
            className="px-1.5 py-1 text-xs text-muted-foreground"
          >
            {stories.length ? '没有匹配的业务流' : '暂无业务流'}
          </p>
        ) : null}
      </div>
    </aside>
  );
}
