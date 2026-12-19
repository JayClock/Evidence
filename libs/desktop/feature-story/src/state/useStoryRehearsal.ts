import {
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { StoryPlaybackController } from './useStoryPlayback';

export const STORY_REHEARSAL_INTERVAL = 3800;

export function useStoryRehearsal({
  playback,
  engineering,
  unavailable,
  suspended,
  interruption,
  toolInterruption,
  cursorVersion,
  onStart,
  reveal,
}: {
  playback: StoryPlaybackController;
  engineering: boolean;
  unavailable: boolean;
  suspended: boolean;
  interruption?: number;
  toolInterruption?: number;
  cursorVersion?: number;
  onStart?: () => void;
  reveal: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const expectedStep = useRef<number>(undefined);
  const running = useRef(false);
  const stop = useCallback(() => {
    running.current = false;
    clearTimeout(timer.current);
    setPlaying(false);
  }, []);

  const position = playback.stepNumber;
  const count = playback.stepCount;
  const ready =
    !unavailable && !playback.loading && !playback.stale && !playback.error;
  const start = () => {
    if (running.current) return stop();
    if (!ready || count < 2) return;
    const restart = position === 0 || position === count;
    onStart?.();
    reveal();
    expectedStep.current = restart ? 1 : position;
    running.current = true;
    setPlaying(true);
    if (restart) playback.first();
  };
  useLayoutEffect(() => {
    stop();
  }, [playback.activeFlowId, engineering, stop]);
  useLayoutEffect(() => {
    if (interruption !== undefined) stop();
  }, [interruption, stop]);

  useLayoutEffect(() => {
    if (toolInterruption) stop();
  }, [stop, toolInterruption]);

  const previousCursor = useRef({ position, cursorVersion });
  useLayoutEffect(() => {
    const previous = previousCursor.current;
    previousCursor.current = { position, cursorVersion };
    if (
      previous.position === position &&
      previous.cursorVersion !== cursorVersion
    )
      stop();
  }, [position, cursorVersion, stop]);

  const advance = useEffectEvent(() => {
    if (
      !running.current ||
      suspended ||
      !ready ||
      !playback.stepDetailReady ||
      !playback.canNext ||
      expectedStep.current !== position
    )
      return;
    expectedStep.current = position + 1;
    playback.next();
  });
  const needsChoice =
    !!playback.forksByStep?.get(playback.currentStepSequence)?.length ||
    !!playback.journeyPreview?.triggeredRuleIds.length ||
    playback.hasSandboxBreach;

  useLayoutEffect(() => {
    if (!playing || !running.current) return;
    if (
      suspended ||
      !ready ||
      expectedStep.current !== position ||
      position === count ||
      needsChoice ||
      !playback.canNext
    ) {
      stop();
      return;
    }
    if (!playback.stepDetailReady) return;
    timer.current = setTimeout(advance, STORY_REHEARSAL_INTERVAL);
    return () => clearTimeout(timer.current);
  }, [
    playing,
    suspended,
    ready,
    position,
    count,
    needsChoice,
    playback.canNext,
    playback.stepDetailReady,
    stop,
  ]);

  useLayoutEffect(() => {
    if (!playing) return;
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    const onFocus = (event: FocusEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest(
          '[data-canvas-composer], [data-canvas-thread-toggle], [data-workbench-chain-debug], [role="dialog"], [role="menu"], [role="listbox"]',
        )
      )
        stop();
    };
    const onClick = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest(
          'button, a, summary, input, select, [role="button"], [role="treeitem"], [role="menuitem"]',
        ) &&
        !event.target.closest('[data-story-transport]')
      )
        stop();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        ['ArrowLeft', 'ArrowRight', 'Escape'].includes(event.key) ||
        (event.altKey && ['BracketLeft', 'BracketRight'].includes(event.code))
      )
        stop();
    };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [playing, stop]);

  return { playing, ready, start, stop };
}
