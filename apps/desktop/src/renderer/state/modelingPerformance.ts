import type {
  AgentPromptInput,
  AgentPromptResult,
  AgentStreamEvent,
} from '@evidence/desktop-contracts/agentIpc';

type Usage = Extract<AgentStreamEvent, { type: 'turn-usage' }>['usage'];
type Sample = {
  completed: boolean;
  inputChars: number;
  durationMs: number;
  firstVisibleMs: number | null;
  progressUpdates: number;
  maxProgressGapMs: number;
} & { [K in keyof Usage]: Usage[K] | null };

const storageKey = 'evidence.modelingPerformance.v1';

function record(sample: Sample) {
  try {
    const previous: Sample[] =
      JSON.parse(sessionStorage.getItem(storageKey) ?? '{}').samples ?? [];
    const samples = [...previous.slice(-99), sample];
    const distribution = Object.fromEntries(
      (Object.keys(sample) as (keyof Sample)[])
        .filter((field) => field !== 'completed')
        .map((field) => {
          const values = samples
            .map((row) => row[field])
            .filter(
              (v): v is number => typeof v === 'number' && Number.isFinite(v),
            )
            .sort((a, b) => a - b);
          const percentile = (p: number) =>
            values[Math.ceil(values.length * p) - 1] ?? null;
          return [
            field,
            {
              count: values.length,
              p50: percentile(0.5),
              p95: percentile(0.95),
            },
          ];
        }),
    );
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ samples, distribution }),
    );
  } catch {
    // Storage may be unavailable. Observation must never affect a model write.
  }
}

function visibleNode(ids: Set<string>) {
  if (document.visibilityState !== 'visible') return false;
  const canvas = document.querySelector('[data-region="canvas-viewport"]');
  if (!canvas) return false;
  const bounds = canvas.getBoundingClientRect();
  for (const node of canvas.querySelectorAll<HTMLElement>('[data-node-id]')) {
    if (
      !ids.has(node.dataset.nodeId ?? '') ||
      !node.checkVisibility?.({
        opacityProperty: true,
        visibilityProperty: true,
      })
    )
      continue;
    const rect = node.getBoundingClientRect();
    if (
      Math.max(rect.left, bounds.left, 0) <
        Math.min(rect.right, bounds.right, window.innerWidth) &&
      Math.max(rect.top, bounds.top, 0) <
        Math.min(rect.bottom, bounds.bottom, window.innerHeight)
    )
      return true;
  }
  return false;
}

/** Track only blank-canvas turns that actually commit a model change. */
export function observeDraft(
  { turnId, focus, text }: AgentPromptInput,
  started: number,
) {
  if (
    !turnId ||
    (focus &&
      (focus.kind !== 'canvas' ||
        focus.readOnly ||
        focus.reviewRequest ||
        focus.storyReviewFocus ||
        focus.rehearsal))
  )
    return;
  const inputChars = text.length;
  const elapsed = () => Math.round(performance.now() - started);
  let last = 0;
  let progressUpdates = 0;
  let maxGap = 0;
  let firstVisibleMs: number | null = null;
  let ids = new Set<string>();
  let poll: number | undefined;
  let timeout: number | undefined;
  let sample: Sample | undefined;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    window.clearInterval(poll);
    window.clearTimeout(timeout);
    ids.clear();
    if (sample) record({ ...sample, firstVisibleMs });
  };
  const check = () => {
    if (!visibleNode(ids)) return;
    firstVisibleMs = elapsed();
    window.clearInterval(poll);
    if (sample) close();
  };
  return {
    progress(id: string, entities: readonly { id: string }[]) {
      if (closed || sample || turnId !== id) return;
      const at = elapsed();
      maxGap = Math.max(maxGap, at - last);
      last = at;
      progressUpdates++;
      if (firstVisibleMs !== null) return;
      ids = new Set(entities.map((entity) => entity.id));
      if (ids.size) poll ??= window.setInterval(check, 100);
    },
    settle(result: AgentPromptResult | undefined) {
      if (closed || !progressUpdates) return close();
      const durationMs = elapsed();
      const usage = result?.events?.findLast(
        (event) => event.type === 'turn-usage',
      )?.usage;
      sample = {
        completed: result?.success === true,
        inputChars,
        durationMs,
        firstVisibleMs,
        progressUpdates,
        maxProgressGapMs: Math.max(maxGap, durationMs - last),
        llmTurns: usage?.llmTurns ?? null,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        cacheReadTokens: usage?.cacheReadTokens ?? null,
        cacheWriteTokens: usage?.cacheWriteTokens ?? null,
        costUsd: usage?.costUsd ?? null,
      };
      if (firstVisibleMs !== null || !ids.size) return close();
      // Layout can finish after the final response, especially on replay.
      timeout = window.setTimeout(close, 2000);
    },
    close,
  };
}
