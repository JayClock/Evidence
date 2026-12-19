import { useId, useRef, useState } from 'react';
import { Button, Checkbox, WorkbenchDialog } from '@evidence/desktop-ui-kit';
import { equalJsonData, type Assumption } from '@evidence/schema';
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

export function StoryReviewList({
  title,
  items,
  assumptions,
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
  items: readonly TriageItem[];
  assumptions: readonly Assumption[];
  blockedIds: ReadonlySet<string>;
  busy: boolean;
  onClose: () => void;
  onLocate: (item: TriageItem) => boolean;
  questions: readonly LocalReviewQuestion[];
  onVerifyQuestion: (id: number) => void;
  onLocateQuestion: (item: LocalReviewQuestion) => boolean;
  onConfirm?: (selected: readonly Assumption[]) => Promise<void>;
}) {
  const [location, setLocation] = useState<
    { item: TriageItem } | { question: LocalReviewQuestion }
  >();
  const [selection, setSelection] = useState(new Map<string, Assumption>());
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string>();
  const checkboxId = useId();
  const eligible = items.filter(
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
  const batch = !!onConfirm && (eligible.length >= 2 || selection.size > 0);
  const confirm = async () => {
    if (!onConfirm || inFlight.current || busy || !selection.size) return;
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
      onExited={() => {
        if (!location) return;
        const located =
          'item' in location
            ? onLocate(location.item)
            : onLocateQuestion(location.question);
        if (!located) {
          setLocation(undefined);
          setError('关联的步骤已变化，请重新核对。');
        }
      }}
      title={title}
      description="查看待处理事项和审阅记录。"
      busy={submitting}
      onClose={onClose}
    >
      <div className="min-h-0 space-y-3 overflow-y-auto text-xs">
        {items.length === 0 && (
          <p className="text-muted-foreground">暂无待确认项或审阅记录</p>
        )}
        {([false, true] as const).map((processed) => {
          const rows = items.filter((item) => !!item.processed === processed);
          if (!rows.length) return null;
          return (
            <section key={String(processed)} className="space-y-2">
              <h3 className="font-semibold">
                {processed ? '审阅记录' : '待确认'}
              </h3>
              <ul className="space-y-1">
                {rows.map((row, index) => {
                  const assumption =
                    row.kind === 'assumption' &&
                    assumptions.find(({ id }) => id === row.id);
                  const checked =
                    row.kind === 'assumption' && selection.has(row.id);
                  const controlId = checkboxId + index;
                  return (
                    <li
                      key={JSON.stringify([row.kind, row.id])}
                      className="flex items-start gap-2 rounded-md border border-border p-2"
                    >
                      {batch &&
                        !processed &&
                        assumption &&
                        (checked || eligible.includes(row)) && (
                          <Checkbox
                            id={controlId}
                            aria-label={`勾选 ${row.title}`}
                            checked={checked}
                            disabled={busy || submitting}
                            onCheckedChange={(value) => {
                              setError(undefined);
                              setSelection((previous) => {
                                const next = new Map(previous);
                                if (value === true)
                                  next.set(row.id, assumption);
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
                        onClick={() => setLocation({ item: row })}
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
        {questions.length > 0 && (
          <section className="space-y-2">
            <h3 className="font-semibold">待核实问题 · 本地会话</h3>
            <ul className="space-y-2">
              {questions.map((item) => (
                <li
                  key={item.id}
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
                      onClick={() => setLocation({ question: item })}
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
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {batch && (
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
          <Button
            size="xs"
            className="tabular-nums"
            disabled={busy || submitting || !selection.size}
            onClick={() => void confirm()}
          >
            确认所选 {selection.size} 项
          </Button>
        </div>
      )}
    </WorkbenchDialog>
  );
}
