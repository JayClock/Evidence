import { useEffect, useEffectEvent, useState } from 'react';
import {
  SelectField,
  SelectItem,
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  FLOW_SECTION_LABELS,
  STORY_ROLE_BADGES,
} from '@evidence/desktop-ui-kit';
import type {
  CameraFollowMode,
  FlowForkChip,
  FlowHighlightResult,
} from '@evidence/canvas-interaction';
import {
  RELATIONSHIP_FLOW_LABELS,
  type RelationshipFlowKind,
} from '@evidence/schema';
import { FLOW_HIGHLIGHT_STYLES, FLOW_KIND_TO_ROLE } from './colors';
import type { EntityStoryRef } from '@evidence/model-core';

type SwitchableFlow = {
  flowId: string;
  title: string;
  journey?: true;
  source?: 'authored' | 'structural';
  badge?: keyof typeof STORY_ROLE_BADGES;
  actCount?: number;
};

/** Display values and intents only. Story traces and sandbox state stay outside the canvas. */
export interface FlowPlaybackControls {
  isPlaying: boolean;
  canPlay: boolean;
  speed: number;
  cameraMode: CameraFollowMode;
  activeActLabel?: string;
  parent?: FlowForkChip;
  entityToStories?: ReadonlyMap<string, readonly EntityStoryRef[]>;
  providersBySlot?: ReadonlyMap<string, readonly EntityStoryRef[]>;
  onNavigateStory?: (
    flowId: string,
    sequence?: number,
    viaLabel?: string,
  ) => void;
  navigation?: {
    breadcrumbs: readonly {
      title: string;
      viaLabel?: string;
      onSelect: () => void;
    }[];
    back?: () => void;
    forward?: () => void;
    flows: readonly SwitchableFlow[];
    selectFlow: (id: string) => void;
  };
  loading?: boolean;
  error?: string;
  journeyPreview?: {
    flowKind: RelationshipFlowKind;
    triggeredRuleIds: readonly string[];
    rules: readonly { id: string; label: string; error?: string }[];
  } | null;
  onTogglePlaying: () => void;
  onSpeedChange: (speed: number) => void;
  onCameraModeChange: (mode: CameraFollowMode) => void;
  onPacingBonus: (ms: number) => void;
  onSelectFork: (fork: FlowForkChip) => void;
  onRetry?: () => void;
}

export function FlowActiveBanner({
  flow,
  activeStep,
  previewStep,
  onSelectStep,
  onClear,
  onEscape = onClear,
  shortcuts = true,
  showPlayToggle = true,
  playback,
}: {
  flow: FlowHighlightResult;
  activeStep: number | null;
  previewStep: number | null;
  onSelectStep: (sequence: number | null) => void;
  onClear: () => void;
  onEscape?: () => void;
  shortcuts?: boolean;
  showPlayToggle?: boolean;
  playback?: FlowPlaybackControls;
}) {
  const local = flow.orderedSteps.filter(({ inherited }) => !inherited);
  const count = local.length;
  const parent = playback?.parent;
  const navigation = playback?.navigation;
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [query, setQuery] = useState('');
  const position =
    local.findIndex(
      ({ sequence }) => sequence === (activeStep ?? previewStep),
    ) + 1;
  const activeIndex = local.findIndex(
    ({ sequence }) => sequence === activeStep,
  );
  const playableSequence = (index: number) => {
    const step = local[index];
    return step && step.progressState !== 'blocked' ? step.sequence : null;
  };
  const previous = playableSequence(activeIndex - 1);
  const next = playableSequence(activeIndex + 1);
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="dialog"],dialog,.cm-editor,[role="tablist"],[role="menu"],[role="listbox"],[role="combobox"],[role="alertdialog"],[role="radiogroup"]',
      )
    )
      return;
    if (event.altKey) {
      const move =
        event.code === 'BracketLeft'
          ? navigation?.back
          : event.code === 'BracketRight'
            ? navigation?.forward
            : undefined;
      if (!move || event.repeat) return;
      event.preventDefault();
      move();
      return;
    }
    if (
      (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
      event.target instanceof Element &&
      event.target.closest('[role="tree"], [role="separator"]')
    )
      return;
    switch (event.key) {
      case 'Escape':
        if (event.repeat) return;
        onEscape();
        break;
      case 'ArrowLeft':
        if (previous !== null) onSelectStep(previous);
        break;
      case 'ArrowRight':
        if (next !== null) onSelectStep(next);
        break;
      default:
        return;
    }
    event.preventDefault();
  });
  useEffect(() => {
    if (!shortcuts) return;
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [shortcuts]);
  const kind = flow.storyKind;
  const currentFlow = navigation?.flows.find(
    ({ flowId }) => flowId === flow.storyId,
  );
  const kindLabel =
    flow.source === 'structural'
      ? FLOW_SECTION_LABELS.structural
      : STORY_ROLE_BADGES[
          currentFlow?.journey
            ? 'journey'
            : (currentFlow?.badge ?? FLOW_KIND_TO_ROLE[kind])
        ].label;
  const title = flow.storyTitle;
  const search = query.trim().toLowerCase();
  const groups = new Map<keyof typeof FLOW_SECTION_LABELS, SwitchableFlow[]>();
  if (switcherOpen) {
    for (const entry of navigation?.flows ?? []) {
      if (!`${entry.title} ${entry.flowId}`.toLowerCase().includes(search))
        continue;
      const group = entry.journey
        ? 'journeys'
        : entry.source === 'structural'
          ? 'structural'
          : 'stories';
      const flows = groups.get(group) ?? [];
      flows.push(entry);
      groups.set(group, flows);
    }
  }
  return (
    <div
      role="group"
      aria-label="当前业务流"
      data-canvas-control=""
      className="pointer-events-none flex shrink-0 flex-col items-center gap-1 text-xs [&>*]:pointer-events-auto"
    >
      <div className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-border bg-surface px-2 py-1 shadow-hud">
        {navigation && (
          <nav
            aria-label="走查历史"
            className="flex min-w-0 items-center gap-1"
          >
            <Button
              variant="ghost"
              size="xs"
              aria-label="后退 (Alt+[)"
              disabled={!navigation.back}
              onClick={navigation.back}
            >
              ←
            </Button>
            <Button
              variant="ghost"
              size="xs"
              aria-label="前进 (Alt+])"
              disabled={!navigation.forward}
              onClick={navigation.forward}
            >
              →
            </Button>
            {navigation.breadcrumbs.map(
              ({ title, viaLabel, onSelect }, index) => (
                <span className="flex min-w-0 items-center" key={index}>
                  <Button
                    variant="ghost"
                    size="xs"
                    className="max-w-24 truncate"
                    title={viaLabel ?? title}
                    onClick={onSelect}
                  >
                    {title}
                  </Button>
                  <span aria-hidden="true">›</span>
                </span>
              ),
            )}
          </nav>
        )}
        {parent && playback && !navigation?.breadcrumbs.length && (
          <Button
            size="xs"
            variant="ghost"
            title={flow.forkedFrom?.reason}
            onClick={() => playback.onSelectFork(parent)}
          >
            返回《{parent.title}》
          </Button>
        )}
        <span
          className="size-2 shrink-0 rounded-full"
          style={{
            backgroundColor: FLOW_HIGHLIGHT_STYLES[FLOW_KIND_TO_ROLE[kind]],
          }}
          title={kindLabel}
        >
          <span className="sr-only">{kindLabel}</span>
        </span>
        {navigation ? (
          <Popover
            open={switcherOpen}
            onOpenChange={(open) => {
              setSwitcherOpen(open);
              if (!open) setQuery('');
            }}
          >
            <PopoverTrigger asChild>
              <Button
                size="xs"
                variant="ghost"
                aria-label={`切换业务流：${title}`}
              >
                {title} ▾
              </Button>
            </PopoverTrigger>
            <PopoverContent aria-label="切换业务流" data-canvas-control="">
              <Input
                type="search"
                aria-label="搜索业务流"
                placeholder="搜索业务流…"
                className="h-7 text-xs"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <div className="mt-1 max-h-64 divide-y divide-border overflow-auto">
                {(['journeys', 'stories', 'structural'] as const).map(
                  (group) => {
                    const flows = groups.get(group);
                    return (
                      flows && (
                        <section
                          key={group}
                          aria-label={FLOW_SECTION_LABELS[group]}
                          className="py-1"
                        >
                          <h3 className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                            {FLOW_SECTION_LABELS[group]}
                          </h3>
                          {flows.map(({ flowId, title, badge, actCount }) => (
                            <Button
                              key={flowId}
                              size="xs"
                              variant="ghost"
                              className="w-full min-w-0 justify-start text-start aria-current:bg-accent"
                              aria-current={
                                flow.storyId === flowId || undefined
                              }
                              title={title}
                              onClick={() => {
                                navigation.selectFlow(flowId);
                                setQuery('');
                                setSwitcherOpen(false);
                              }}
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {title}
                              </span>
                              {actCount !== undefined && (
                                <span className="shrink-0 tabular-nums text-muted-foreground">
                                  {actCount} 幕
                                </span>
                              )}
                              {badge && (
                                <Badge
                                  variant={STORY_ROLE_BADGES[badge].variant}
                                >
                                  {STORY_ROLE_BADGES[badge].label}
                                </Badge>
                              )}
                            </Button>
                          ))}
                        </section>
                      )
                    );
                  },
                )}
                {groups.size === 0 && (
                  <p
                    role="status"
                    className="px-2 py-1 text-xs text-muted-foreground"
                  >
                    未找到匹配的业务流
                  </p>
                )}
              </div>
            </PopoverContent>
          </Popover>
        ) : (
          <strong className="min-w-0 truncate" title={flow.storyTitle}>
            {flow.storyTitle}
          </strong>
        )}
        {playback?.activeActLabel && activeStep !== null && (
          <span
            className="max-w-32 truncate text-muted-foreground"
            title={playback.activeActLabel}
          >
            {playback.activeActLabel}
          </span>
        )}
        {position > 0 && activeStep !== null ? (
          <Button
            variant="ghost"
            size="xs"
            aria-label="返回业务流全景"
            title="返回业务流全景"
            onClick={() => onSelectStep(null)}
          >
            {position}/{count}
          </Button>
        ) : (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {position > 0 ? `${position}/${count}` : `${count} 步`}
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label="上一步"
          disabled={previous === null}
          onClick={() => previous !== null && onSelectStep(previous)}
        >
          <span aria-hidden="true">◀</span> 上一步
        </Button>
        {playback && showPlayToggle && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={!playback.isPlaying && !playback.canPlay}
            onClick={playback.onTogglePlaying}
          >
            {playback.isPlaying ? '暂停播放' : '自动播放'}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label="下一步"
          disabled={next === null}
          onClick={() => next !== null && onSelectStep(next)}
        >
          下一步 <span aria-hidden="true">▶</span>
        </Button>
        {playback && (
          <>
            <SelectField
              aria-label="播放速度"
              size="xs"
              value={String(playback.speed)}
              onValueChange={(nextValue) =>
                playback.onSpeedChange(Number(nextValue))
              }
            >
              {[1, 2, 5].map((speed) => (
                <SelectItem key={speed} value={String(speed)}>
                  {speed}×
                </SelectItem>
              ))}
            </SelectField>
            {playback.cameraMode === 'manual' && (
              <Button
                size="xs"
                variant="outline"
                onClick={() => playback.onCameraModeChange('auto')}
              >
                重新跟随
              </Button>
            )}
            {playback.journeyPreview && (
              <>
                <span
                  role="group"
                  aria-label="当前规则推演"
                  data-journey-flow={playback.journeyPreview.flowKind}
                  title="根据本步样例事实自动推演业务规则"
                  className="rounded border px-1.5 py-0.5"
                >
                  {RELATIONSHIP_FLOW_LABELS[playback.journeyPreview.flowKind]} ·
                  规则推演
                </span>
                {playback.journeyPreview.triggeredRuleIds.map((id) => (
                  <span
                    key={id}
                    role="status"
                    data-triggered-rule={id}
                    className="rounded bg-destructive-subtle px-1.5 text-destructive"
                  >
                    ⚠{' '}
                    {playback.journeyPreview?.rules.find(
                      (rule) => rule.id === id,
                    )?.label ?? '触发业务规则'}
                  </span>
                ))}
                {playback.journeyPreview.rules
                  .filter((rule) => rule.error)
                  .map((rule) => (
                    <span key={rule.id} role="status">
                      规则暂无法判定：{rule.label}
                    </span>
                  ))}
              </>
            )}
            {playback.loading && <span role="status">正在读取业务流…</span>}
            {playback.error && (
              <>
                <span role="alert">{playback.error}</span>
                <Button size="xs" variant="outline" onClick={playback.onRetry}>
                  重试模拟
                </Button>
              </>
            )}
          </>
        )}
        {flow.source === 'structural' ? (
          <span>{FLOW_SECTION_LABELS.structural} · 只读</span>
        ) : (
          flow.prefixProgress && (
            <>
              <span>
                {ACCEPTANCE_STATUS_LABELS.compiled.label}{' '}
                {flow.prefixProgress.compiledCount}/
                {flow.prefixProgress.totalCount} 步
              </span>
              {flow.prefixProgress.frontierStepSequence !== undefined && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    onSelectStep(
                      flow.prefixProgress?.frontierStepSequence ?? null,
                    )
                  }
                >
                  定位{ACCEPTANCE_STATUS_LABELS.frontier.label}
                </Button>
              )}
            </>
          )
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-keyshortcuts="Escape"
          onClick={onClear}
        >
          返回单据
        </Button>
      </div>
    </div>
  );
}
