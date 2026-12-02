import { useEffect, useEffectEvent, type ReactNode, type Ref } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import {
  SelectField,
  SelectItem,
  Switch,
  Button,
  FLOW_KIND_SHORT_LABELS,
} from '@evidence-poc/desktop-ui-kit';
import type {
  CameraFollowMode,
  FlowForkChip,
  FlowHighlightResult,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  RELATIONSHIP_FLOW_LABELS,
  type RelationshipFlowKind,
} from '@evidence-poc/evidence-schema';
import { FLOW_HIGHLIGHT_STYLES, FLOW_KIND_TO_ROLE } from './colors';

/** Display values and intents only. Story traces and sandbox state stay outside the canvas. */
export interface FlowPlaybackControls {
  isPlaying: boolean;
  canPlay: boolean;
  speed: number;
  skipAi: boolean;
  cameraMode: CameraFollowMode;
  parent?: FlowForkChip;
  loading?: boolean;
  error?: string;
  journeyPreview?: {
    flowKind: RelationshipFlowKind;
    triggeredRuleIds: readonly string[];
    rules: readonly { id: string; label: string; error?: string }[];
  } | null;
  onTogglePlaying: () => void;
  onSpeedChange: (speed: number) => void;
  onSkipAiChange: (skip: boolean) => void;
  onCameraModeChange: (mode: CameraFollowMode) => void;
  onPacingBonus: (ms: number) => void;
  onSelectFork: (fork: FlowForkChip) => void;
  onExploreStep: () => void;
  onRetry?: () => void;
  onRetryNarration?: () => void;
  onConfigureAi?: () => void;
}

export function FlowActiveBanner({
  flow,
  activeStep,
  previewStep,
  onSelectStep,
  onClear,
  shortcuts = true,
  playback,
  dockedCallout,
  toolbarRef,
}: {
  flow: FlowHighlightResult;
  activeStep: number | null;
  previewStep: number | null;
  onSelectStep: (sequence: number | null) => void;
  onClear: () => void;
  shortcuts?: boolean;
  playback?: FlowPlaybackControls;
  dockedCallout?: ReactNode;
  toolbarRef?: Ref<HTMLDivElement>;
}) {
  const count = flow.orderedSteps.length;
  const sequence = flow.activeCallout
    ? activeStep
    : (previewStep ?? activeStep);
  const parent = playback?.parent;
  const step = sequence === null ? null : flow.orderedSteps[sequence - 1];
  const allowed = (sequence: number) =>
    flow.orderedSteps[sequence - 1]?.progressState !== 'blocked';
  const previous =
    activeStep !== null && activeStep > 1 && allowed(activeStep - 1)
      ? activeStep - 1
      : null;
  const next =
    (activeStep ?? 0) < count && allowed((activeStep ?? 0) + 1)
      ? (activeStep ?? 0) + 1
      : null;
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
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
    switch (event.key) {
      case 'Escape':
        onClear();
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
  const kindLabel = FLOW_KIND_SHORT_LABELS[kind];
  return (
    <div
      role="group"
      aria-label="当前业务流"
      data-canvas-control=""
      className="pointer-events-none flex shrink-0 flex-col items-center gap-1 text-xs [&>*]:pointer-events-auto"
    >
      <div
        ref={toolbarRef}
        className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-border bg-surface px-2 py-1 shadow-hud"
      >
        {parent && playback && (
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
        <strong className="min-w-0 truncate" title={flow.storyTitle}>
          {flow.storyTitle}
        </strong>
        {step && activeStep !== null ? (
          <Button
            variant="ghost"
            size="xs"
            aria-label="返回业务流全景"
            title="返回业务流全景"
            onClick={() => onSelectStep(null)}
          >
            {step.label}/{count}
          </Button>
        ) : (
          <span className="shrink-0 text-muted-foreground tabular-nums">
            {step ? `${step.label}/${count}` : `${count} 步`}
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="上一步"
          disabled={previous === null}
          onClick={() => previous !== null && onSelectStep(previous)}
        >
          <ArrowLeft aria-hidden="true" size={14} />
        </Button>
        {playback && (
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
          size="icon-xs"
          aria-label="下一步"
          disabled={next === null}
          onClick={() => next !== null && onSelectStep(next)}
        >
          <ArrowRight aria-hidden="true" size={14} />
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
            <label className="flex items-center gap-1 px-1">
              <Switch
                checked={playback.skipAi}
                onCheckedChange={(checked) => playback.onSkipAiChange(checked)}
              />
              关闭 AI 旁白
            </label>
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
                  aria-label="当前旅程分支"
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
            {playback.onRetryNarration && (
              <Button
                size="xs"
                variant="outline"
                onClick={playback.onRetryNarration}
              >
                重试润色
              </Button>
            )}
            {playback.onConfigureAi && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">
                  AI 旁白需要内置模型 API Key
                </span>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={playback.onConfigureAi}
                >
                  配置旁白模型
                </Button>
              </div>
            )}
          </>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="退出业务流高亮"
          aria-keyshortcuts="Escape"
          onClick={onClear}
        >
          <X aria-hidden="true" size={14} />
        </Button>
      </div>
      {dockedCallout}
      {step && !flow.activeCallout && (
        <p
          className="max-w-full truncate rounded-md bg-surface px-2 py-1 text-secondary-foreground shadow-sm"
          title={step.summary}
        >
          {step.summary}
        </p>
      )}
    </div>
  );
}
