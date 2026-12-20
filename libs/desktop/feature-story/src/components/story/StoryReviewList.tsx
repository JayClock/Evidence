import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Button, Checkbox, WorkbenchDialog } from '@evidence/desktop-ui-kit';
import {
  equalJsonData,
  type Assumption,
  type DisputePlayback,
} from '@evidence/schema';
import type { TriageItem } from '../../model/triageItems';

export interface LocalReviewQuestion {
  id: number;
  flowId?: string;
  storyId: string;
  stepId: string;
  sequence?: number;
  fieldName?: string;
  text: string;
  verified: boolean;
}

type ReviewGroup = 'pending' | 'processed' | 'questions';
type ReviewRow =
  | Pick<TriageItem, 'kind' | 'id' | 'flowId' | 'stepKey'>
  | (Pick<
      LocalReviewQuestion,
      'id' | 'flowId' | 'storyId' | 'stepId' | 'fieldName'
    > & {
      kind: 'question';
    });

export interface StoryReviewListAnchor {
  group: ReviewGroup;
  row: ReviewRow;
  scrollTop: number;
  offset: number;
}

const groupLabels = {
  pending: '待确认',
  processed: '审阅记录',
  questions: '待核实问题 · 本地会话',
} as const;

const assumptionDecisions = {
  user_confirmed: '已确认',
  user_overridden: '已改定',
  dismissed: '已驳回',
} as const;

const itemRow = ({ kind, id, flowId, stepKey }: TriageItem): ReviewRow => ({
  kind,
  id,
  flowId,
  stepKey,
});
const questionRow = ({
  id,
  flowId,
  storyId,
  stepId,
  fieldName,
}: LocalReviewQuestion): ReviewRow => ({
  kind: 'question',
  id,
  flowId,
  storyId,
  stepId,
  fieldName,
});
const rowKey = (row: ReviewRow) =>
  JSON.stringify(
    row.kind === 'question'
      ? [row.kind, row.id, row.flowId, row.storyId, row.stepId, row.fieldName]
      : [row.kind, row.id, row.flowId, row.stepKey],
  );

export function StoryReviewList({
  title,
  flowId,
  restore,
  items,
  assumptions,
  disputes = [],
  blockedIds,
  busy,
  onClose,
  onLocate,
  onConfirm,
  questions,
  onVerifyQuestion,
  onLocateQuestion,
}: {
  title: string;
  flowId?: string;
  restore?: StoryReviewListAnchor;
  items: readonly TriageItem[];
  assumptions: readonly Assumption[];
  disputes?: readonly Pick<DisputePlayback, 'id' | 'verdict' | 'status'>[];
  blockedIds: ReadonlySet<string>;
  busy: boolean;
  onClose: () => void;
  onLocate: (item: TriageItem, anchor: StoryReviewListAnchor) => boolean;
  questions: readonly LocalReviewQuestion[];
  onVerifyQuestion: (id: number) => void;
  onLocateQuestion: (
    item: LocalReviewQuestion,
    anchor: StoryReviewListAnchor,
  ) => boolean;
  onConfirm?: (selected: readonly Assumption[]) => Promise<void>;
}) {
  const [location, setLocation] = useState<StoryReviewListAnchor>();
  const [failedLocation, setFailedLocation] = useState<StoryReviewListAnchor>();
  const [selection, setSelection] = useState(new Map<string, Assumption>());
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const finishLocation = useRef<() => void>(undefined);
  const [error, setError] = useState<string>();
  const scroller = useRef<HTMLDivElement>(null);
  const storyItems =
    flowId === undefined ? items : items.filter((row) => row.flowId === flowId);
  const storyQuestions =
    flowId === undefined
      ? questions
      : questions.filter((row) => row.flowId === flowId);
  const anchor =
    failedLocation ??
    (flowId === undefined || restore?.row.flowId === flowId
      ? restore
      : undefined);
  const anchorKey = anchor && rowKey(anchor.row);
  const restoredRow =
    anchorKey !== undefined &&
    (anchor?.row.kind === 'question'
      ? storyQuestions.some((row) => rowKey(questionRow(row)) === anchorKey)
      : storyItems.some((row) => rowKey(itemRow(row)) === anchorKey));
  useLayoutEffect(() => {
    finishLocation.current = () => {
      if (!location) return;
      finishLocation.current = undefined;
      const key = rowKey(location.row);
      const question =
        location.row.kind === 'question'
          ? storyQuestions.find((row) => rowKey(questionRow(row)) === key)
          : undefined;
      const item =
        location.row.kind !== 'question'
          ? storyItems.find((row) => rowKey(itemRow(row)) === key)
          : undefined;
      const located =
        (question && onLocateQuestion(question, location)) ||
        (item && onLocate(item, location));
      if (!located) {
        setLocation(undefined);
        setFailedLocation(location);
        setError('关联的步骤已变化，请重新核对。');
      }
    };
    return () => {
      finishLocation.current = undefined;
    };
  }, [location, onLocate, onLocateQuestion, storyItems, storyQuestions]);
  useLayoutEffect(() => {
    setSelection(new Map());
    setFailedLocation(undefined);
    setError(undefined);
  }, [flowId, restore]);
  const attachScroller = useCallback(
    (element: HTMLDivElement | null) => {
      scroller.current = element;
      if (!element || !anchor) return;
      const frame = requestAnimationFrame(() => {
        const row = Array.from(
          element.querySelectorAll<HTMLElement>('[data-review-row]'),
        ).find(
          (candidate) => candidate.dataset.reviewRow === rowKey(anchor.row),
        );
        const heading = element.querySelector<HTMLElement>(
          `[data-review-group="${anchor.group}"]`,
        );
        const viewport = element.getBoundingClientRect();
        if (row) {
          element.scrollTop +=
            row.getBoundingClientRect().top - viewport.top - anchor.offset;
          row
            .querySelector<HTMLElement>('[data-review-locate]')
            ?.focus({ preventScroll: true });
        } else if (heading) {
          element.scrollTop = anchor.scrollTop;
          const bounds = heading.getBoundingClientRect();
          if (bounds.top < viewport.top || bounds.bottom > viewport.bottom)
            element.scrollTop += bounds.top - viewport.top;
          heading.focus({ preventScroll: true });
        }
      });
      return () => cancelAnimationFrame(frame);
    },
    [anchor],
  );
  const locate = (
    button: HTMLButtonElement,
    group: ReviewGroup,
    row: ReviewRow,
  ) => {
    const container = scroller.current;
    const item = button.closest('li');
    if (!container || !item) return;
    setLocation({
      group,
      row,
      scrollTop: container.scrollTop,
      offset:
        item.getBoundingClientRect().top -
        container.getBoundingClientRect().top,
    });
  };
  const eligible = storyItems.filter(
    ({ kind, processed, id }) =>
      kind === 'assumption' &&
      !processed &&
      !blockedIds.has(id) &&
      assumptions.some(
        (item) => item.id === id && item.status === 'ai_assumed',
      ),
  );
  const stale = [...selection.values()].filter(
    (snapshot) =>
      !eligible.some(({ id }) => id === snapshot.id) ||
      !equalJsonData(
        snapshot,
        assumptions.find(({ id }) => id === snapshot.id),
      ),
  );
  const batch = !!onConfirm && eligible.length >= 2;
  const confirm = async () => {
    if (!batch || !onConfirm || inFlight.current || busy || !selection.size)
      return;
    if (stale.length) {
      setError('所选口径已变化。请核对后重新勾选。');
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await onConfirm([...selection.values()]);
      setSelection(new Map());
    } catch (error) {
      setError(error instanceof Error ? error.message : '批量确认失败。');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  return (
    <WorkbenchDialog
      size="lg"
      open={!location}
      onExited={() => finishLocation.current?.()}
      title={title}
      description="查看待处理事项和审阅记录。"
      busy={submitting}
      onClose={onClose}
    >
      <div
        ref={attachScroller}
        className="min-h-0 space-y-3 overflow-y-auto text-xs"
      >
        {storyItems.length === 0 && storyQuestions.length === 0 && (
          <p className="text-muted-foreground">暂无待确认项或审阅记录</p>
        )}
        {([false, true] as const).map((processed) => {
          const group = processed ? 'processed' : 'pending';
          const rows = storyItems.filter(
            (item) => !!item.processed === processed,
          );
          if (!rows.length && (anchor?.group !== group || restoredRow))
            return null;
          return (
            <section
              key={group}
              aria-label={groupLabels[group]}
              className="space-y-2"
            >
              <h3
                className="font-semibold"
                tabIndex={-1}
                data-review-group={group}
              >
                {groupLabels[group]}
              </h3>
              <ul className="space-y-1">
                {rows.map((row) => {
                  const assumption =
                    row.kind === 'assumption' &&
                    assumptions.find(({ id }) => id === row.id);
                  const checked =
                    row.kind === 'assumption' && selection.has(row.id);
                  const decision =
                    row.kind === 'dispute'
                      ? disputes.find(({ id }) => id === row.id)
                      : undefined;
                  const key = rowKey(itemRow(row));
                  return (
                    <li
                      key={key}
                      data-review-row={key}
                      className="flex items-start gap-2 rounded-md border border-border p-2"
                    >
                      {batch &&
                        !processed &&
                        assumption &&
                        (checked || eligible.includes(row)) && (
                          <Checkbox
                            aria-label={`勾选 ${row.title}`}
                            checked={checked}
                            disabled={busy || submitting}
                            onCheckedChange={(value) => {
                              setError(undefined);
                              setSelection((previous) => {
                                const next = new Map(previous);
                                if (value === true)
                                  next.set(row.id, structuredClone(assumption));
                                else next.delete(row.id);
                                return next;
                              });
                            }}
                          />
                        )}
                      <div className="min-w-0 flex-1 space-y-1 break-words">
                        <p className="font-medium">{row.title}</p>
                        <p className="tabular-nums text-muted-foreground">
                          {row.kind === 'assumption' ? '口径' : '争议'} ·{' '}
                          {row.flowTitle} · 第 {row.sequence} 步
                        </p>
                        {assumption && (
                          <p>当前口径 · {assumption.currentChoice}</p>
                        )}
                        {assumption && assumption.status !== 'ai_assumed' && (
                          <p>决议 · {assumptionDecisions[assumption.status]}</p>
                        )}
                        {decision?.status === 'accepted' && (
                          <p>
                            决议 · <span>{decision.verdict}</span>
                          </p>
                        )}
                        {decision?.status === 'gap_reported' && (
                          <p>已报告缺口</p>
                        )}
                        {assumption && (
                          <p>
                            影响 ·{' '}
                            {assumption.alternatives.find(
                              ({ label }) => label === assumption.currentChoice,
                            )?.businessEffect ??
                              { high: '高', medium: '中', low: '低' }[
                                assumption.impact
                              ]}
                          </p>
                        )}
                        {!processed && assumption && blockedIds.has(row.id) && (
                          <p>有待核对的讨论或草稿</p>
                        )}
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={submitting}
                        data-review-locate=""
                        onClick={(event) =>
                          locate(event.currentTarget, group, itemRow(row))
                        }
                      >
                        定位
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {(storyQuestions.length > 0 ||
          (anchor?.group === 'questions' && !restoredRow)) && (
          <section aria-label={groupLabels.questions} className="space-y-2">
            <h3
              className="font-semibold"
              tabIndex={-1}
              data-review-group="questions"
            >
              {groupLabels.questions}
            </h3>
            <ul className="space-y-2">
              {storyQuestions.map((item) => (
                <li
                  key={rowKey(questionRow(item))}
                  data-review-row={rowKey(questionRow(item))}
                  className="space-y-1 rounded-md border border-border p-2"
                >
                  <p className="whitespace-pre-wrap break-words">{item.text}</p>
                  <p className="text-muted-foreground tabular-nums">
                    {item.flowId} · 第 {item.sequence} 步
                    {item.fieldName && ` · ${item.fieldName}`} ·{' '}
                    {item.verified ? '已核实' : '待核实'}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={submitting}
                      data-review-locate=""
                      onClick={(event) =>
                        locate(
                          event.currentTarget,
                          'questions',
                          questionRow(item),
                        )
                      }
                    >
                      定位问题
                    </Button>
                    {!item.verified && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => onVerifyQuestion(item.id)}
                      >
                        标为已核实
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {stale.length > 0 && (
        <p role="status" className="text-xs text-warning">
          已变化 · {stale.map(({ summary }) => summary).join('、')}
        </p>
      )}
      {anchor && !restoredRow && !failedLocation && (
        <p role="status" className="text-xs text-muted-foreground">
          原审阅事项已变化，已返回{groupLabels[anchor.group]}。
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {(batch || selection.size > 0) && (
        <div className="flex items-center justify-end gap-2">
          {selection.size > 0 && (
            <Button
              size="xs"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setSelection(new Map());
                setError(undefined);
              }}
            >
              清空勾选
            </Button>
          )}
          {batch && (
            <Button
              size="xs"
              className="tabular-nums"
              disabled={busy || submitting || !selection.size}
              onClick={() => void confirm()}
            >
              确认所选 {selection.size} 项
            </Button>
          )}
        </div>
      )}
    </WorkbenchDialog>
  );
}
