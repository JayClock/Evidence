import { Check, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef } from 'react';

import {
  Alert,
  AlertTitle,
  AlertDescription,
  Badge,
  Button,
  KbdChord,
  cn,
} from '@evidence/desktop-ui-kit';
import {
  modelOperatorLabel,
  type ModelTransaction,
} from '@evidence/model-session';
import type { StoryDriftItem } from '@evidence/fulfillment';

import { PATCH_BUSINESS_LABELS } from '../../state/patchBusinessChanges';
import type { PatchReview } from '../../state/usePatchReview';

export interface InlinePatchCardProps {
  review: PatchReview;
  storyProgressSummary?: readonly string[];
  onAccept: () => boolean;
  onSyncStoryDrift?: (drifts: readonly StoryDriftItem[]) => void;
  onRevert: () => void;
  busy?: boolean;
  focusOnMount?: boolean;
  placement?: 'thread' | 'bar';
  onFocusEntity?: (entityId: string) => void;
  onFocusEdge?: (edgeId: string) => void;
}

const Count = ({ label, count }: { label: string; count: number }) =>
  count ? (
    <Badge variant="info">
      {label} {count}
    </Badge>
  ) : null;

const reviewOrigin = {
  ui: { label: '模型修改复核', title: '模型修改已更新画布' },
  agent: { label: 'AI 修改复核', title: 'AI 修改已更新画布' },
  mcp: { label: 'MCP 修改复核', title: 'MCP 修改已更新画布' },
} as const;

const OperatorStep = ({ transaction }: { transaction: ModelTransaction }) => {
  const label = modelOperatorLabel(transaction.operator);
  return (
    <>
      <strong>{label}</strong> <code>{transaction.operator}</code>
      {transaction.rationale !== label && <> · {transaction.rationale}</>}
    </>
  );
};

export const InlinePatchCard = ({
  review,
  storyProgressSummary = [],
  onAccept,
  onSyncStoryDrift,
  onRevert,
  onFocusEntity,
  onFocusEdge,
  busy = false,
  focusOnMount = false,
  placement = 'bar',
}: InlinePatchCardProps) => {
  const cardRef = useRef<HTMLElement>(null);
  const inThread = placement === 'thread';
  useLayoutEffect(() => {
    if (focusOnMount) cardRef.current?.focus();
  }, [focusOnMount]);
  useEffect(() => {
    if (!inThread) return;
    const frame = requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView?.({
        block: 'end',
        inline: 'nearest',
        behavior: 'instant',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [inThread, busy, review.turnId]);

  const { transactions } = review;
  const origin = reviewOrigin[transactions[0].source];
  const { addedCount, removedCount, modifiedCount, keyDataChangedCount } =
    review.counts;
  const changed =
    addedCount + removedCount + modifiedCount + keyDataChangedCount > 0;
  const objectGroups = [
    {
      kind: '对象',
      added: review.addedIds,
      modified: review.modifiedIds,
      removed: review.removedIds,
      locate: onFocusEntity,
    },
    {
      kind: '关系',
      added: review.addedEdgeIds,
      modified: review.modifiedEdgeIds,
      removed: review.removedEdgeIds,
      locate: onFocusEdge,
    },
  ] as const;

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      aria-label={origin.label}
      data-patch-review="pending"
      data-patch-placement={placement}
      className={cn(
        'w-full rounded-lg border border-primary/40 bg-surface px-3 py-2 text-[11px] shadow-hud focus:outline-2 focus:outline-offset-1 focus:outline-primary',
        inThread ? 'my-2 scroll-my-2' : 'max-w-lg',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
          <Sparkles aria-hidden="true" className="h-3 w-3 text-primary" />
          {origin.title}
        </span>
        <span className="flex flex-wrap items-center gap-1">
          {changed ? (
            <>
              <Count label="新增" count={addedCount} />
              <Count label="修改" count={modifiedCount} />
              <Count label="删除" count={removedCount} />
            </>
          ) : (
            <Badge>结构未变</Badge>
          )}
        </span>
      </div>

      {storyProgressSummary.length > 0 && (
        <ul
          className="mt-2 flex flex-col gap-1 rounded border border-border px-2 py-1"
          aria-label="本轮业务流推进"
        >
          {storyProgressSummary.map((summary) => (
            <li key={summary}>{summary}</li>
          ))}
        </ul>
      )}
      {transactions.length === 1 && (
        <p className="mt-1 text-secondary-foreground">
          {transactions[0].source === 'ui' &&
          transactions[0].operator === 'record_breach_outcome'
            ? transactions[0].rationale
            : modelOperatorLabel(transactions[0].operator)}
        </p>
      )}
      <details className="mt-1 leading-relaxed text-secondary-foreground">
        <summary className="cursor-pointer font-medium">
          查看算子变更（{transactions.length} 步）
        </summary>
        <Count label="核心要素" count={keyDataChangedCount} />
        <ol className="mt-1 list-decimal pl-5 select-text">
          {transactions.map((transaction, index) => (
            <li key={index}>
              <OperatorStep transaction={transaction} />
            </li>
          ))}
        </ol>
      </details>

      {review.businessChanges.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1" aria-label="业务变更">
          {review.businessChanges.map((change) => (
            <Badge key={change} variant="outline">
              {PATCH_BUSINESS_LABELS[change]}
            </Badge>
          ))}
        </div>
      )}

      {objectGroups.map(({ kind, added, modified, removed, locate }) =>
        added.length || modified.length || removed.length ? (
          <ul
            key={kind}
            className="mt-2 flex flex-wrap gap-1"
            aria-label={`修改涉及的${kind}`}
          >
            {(['added', 'modified'] as const).flatMap((change) =>
              (change === 'added' ? added : modified).map((id) => (
                <li key={id}>
                  <ObjectChip
                    id={id}
                    caption={review.labels.get(id) ?? id}
                    change={change}
                    kind={kind}
                    locate={locate}
                  />
                </li>
              )),
            )}
            {removed.map((id) => {
              const location = review.removedLocations.get(id);
              const caption = review.labels.get(id) ?? id;
              const chip = <span className="line-through">− {caption}</span>;
              return (
                <li key={id}>
                  {location && onFocusEntity ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className={removedStyle}
                      title={id}
                      aria-label={`定位已删除${kind} ${caption} 的原位置`}
                      onClick={() => onFocusEntity(location)}
                    >
                      {chip}
                    </Button>
                  ) : (
                    <Badge
                      variant="outline"
                      className={removedStyle}
                      title={`${kind}已从模型移除 · ${id}`}
                    >
                      {chip}
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null,
      )}

      {review.storyDrifts.length > 0 && (
        <Alert variant="warning" className="mt-2">
          <AlertTitle>
            受影响的领域故事（{review.storyDrifts.length} 处）
          </AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4 select-text">
              {review.storyDrifts.map(
                ({ storyId, storyTitle, stepId, reason, summary }) => (
                  <li key={JSON.stringify([storyId, stepId, reason])}>
                    <strong>{storyTitle}</strong>
                    {stepId && (
                      <>
                        {' '}
                        · <code>{stepId}</code>
                      </>
                    )}{' '}
                    {summary}
                  </li>
                ),
              )}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/60 pt-1.5">
        <span className="min-w-0 text-[10px] text-muted-foreground">
          {busy
            ? '等待本轮结束后复核最新修改'
            : !review.revertable
              ? '模型版本已变化，无法撤销本轮修改。'
              : inThread
                ? 'Assistant-UI 对话流内统一复核'
                : '请保留或撤销本轮修改。'}
        </span>
        <span className="ms-auto flex flex-wrap items-center gap-1.5">
          {review.revertable && (
            <Button
              type="button"
              size="xs"
              variant="destructive"
              disabled={busy}
              onClick={onRevert}
              aria-keyshortcuts="Meta+Backspace Control+Backspace"
            >
              <RotateCcw aria-hidden="true" className="size-3" />
              撤销修改
              <span aria-hidden="true" className="inline-flex items-center">
                (<KbdChord chord="⌘+⌫" />)
              </span>
            </Button>
          )}
          {review.storyDrifts.length > 0 && onSyncStoryDrift && !busy && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                if (onAccept()) onSyncStoryDrift(review.storyDrifts);
              }}
            >
              保留并同步故事
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="default"
            disabled={busy}
            onClick={onAccept}
            aria-keyshortcuts="Meta+Enter Control+Enter"
          >
            <Check aria-hidden="true" className="size-3" />
            保留修改
            <span aria-hidden="true" className="inline-flex items-center">
              (<KbdChord chord="⌘+↵" />)
            </span>
          </Button>
        </span>
      </div>
    </section>
  );
};

const CHIP_STYLES = {
  added: 'border-success-border bg-success-subtle text-success',
  modified: 'border-warning/40 bg-warning/10 text-warning',
} as const;

const CHIP_MARK = { added: '+', modified: '~' } as const;
const removedStyle =
  'border-destructive-border bg-destructive-subtle text-destructive';

const ObjectChip = ({
  id,
  caption,
  change,
  kind,
  locate,
}: {
  id: string;
  caption: string;
  change: keyof typeof CHIP_STYLES;
  kind: '对象' | '关系';
  locate?: (id: string) => void;
}) =>
  locate ? (
    <Button
      size="xs"
      variant="outline"
      type="button"
      title={id}
      aria-label={`定位修改${kind} ${caption}`}
      onClick={() => locate(id)}
      className={cn(
        'inline-block rounded border px-1.5 py-0.5 text-[10px] hover:brightness-95',
        CHIP_STYLES[change],
      )}
    >
      {CHIP_MARK[change]} {caption}
    </Button>
  ) : (
    <Badge variant="outline" title={id} className={CHIP_STYLES[change]}>
      {CHIP_MARK[change]} {caption}
    </Badge>
  );
