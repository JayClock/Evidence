import { Check, RotateCcw, Sparkles } from 'lucide-react';

import { Badge, Button, KbdChord, cn } from '@evidence-poc/desktop-ui-kit';
import { modelOperatorLabel } from '@evidence-poc/evidence-model-core';
import type { ModelTransaction } from '@evidence-poc/evidence-model-core';
import { PATCH_BUSINESS_LABELS } from '../../state/patchBusinessChanges';
import type { PatchReview } from '../../state/usePatchReview';

export interface InlinePatchCardProps {
  devMode: boolean;
  review: PatchReview;
  onAccept: () => void;
  onRevert: () => void;
  busy?: boolean;
  focusOnMount?: boolean;
  onFocusEntity?: (entityId: string) => void;
  onFocusEdge?: (edgeId: string) => void;
}

const Count = ({ label, count }: { label: string; count: number }) =>
  count ? (
    <Badge variant="info">
      {label} {count}
    </Badge>
  ) : null;

const focusReview = (section: HTMLElement | null) => section?.focus();
const reviewOrigin = {
  ui: { label: '违约分支复核', title: '违约分支已更新画布' },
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
  devMode,
  review,
  onAccept,
  onRevert,
  onFocusEntity,
  onFocusEdge,
  busy = false,
  focusOnMount = false,
}: InlinePatchCardProps) => {
  const { transactions } = review;
  const source = transactions[0].source;
  const origin =
    source === 'ui' && transactions[0].operator !== 'record_breach_outcome'
      ? { label: '模型修改复核', title: '业务关系已更新' }
      : reviewOrigin[source];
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
      ref={focusOnMount ? focusReview : undefined}
      tabIndex={-1}
      aria-label={origin.label}
      data-patch-review="pending"
      className="w-full max-w-lg rounded-lg border border-primary/40 bg-surface px-3 py-2 text-[11px] shadow-hud focus:outline-2 focus:outline-offset-1 focus:outline-primary"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
          <Sparkles aria-hidden="true" className="h-3 w-3 text-primary" />
          {origin.title}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {changed ? (
            <>
              <Count label="新增" count={addedCount} />
              <Count label="修改" count={modifiedCount} />
              <Count label="删除" count={removedCount} />
              {devMode && (
                <Count label="核心要素" count={keyDataChangedCount} />
              )}
            </>
          ) : (
            <Badge>结构未变</Badge>
          )}
        </span>
      </div>

      {!devMode && transactions.length === 1 && (
        <p className="mt-1 text-secondary-foreground">
          {transactions[0].source === 'ui' &&
          transactions[0].operator === 'record_breach_outcome'
            ? transactions[0].rationale
            : modelOperatorLabel(transactions[0].operator)}
        </p>
      )}
      {devMode &&
        (transactions.length === 1 ? (
          <p className="mt-1 leading-relaxed text-secondary-foreground select-text">
            <OperatorStep transaction={transactions[0]} />
          </p>
        ) : (
          <details className="mt-1 leading-relaxed text-secondary-foreground">
            <summary className="cursor-pointer font-medium">
              共 {transactions.length} 步算子变更
            </summary>
            <ol className="mt-1 list-decimal pl-5 select-text">
              {transactions.map((transaction, index) => (
                <li key={index}>
                  <OperatorStep transaction={transaction} />
                </li>
              ))}
            </ol>
          </details>
        ))}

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
                    caption={devMode ? id : (review.labels.get(id) ?? kind)}
                    change={change}
                    kind={kind}
                    locate={locate}
                  />
                </li>
              )),
            )}
            {removed.map((id) => {
              const location = review.removedLocations.get(id);
              const caption = devMode ? id : (review.labels.get(id) ?? kind);
              const chip = <span className="line-through">− {caption}</span>;
              return (
                <li key={id}>
                  {location && onFocusEntity ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className={removedStyle}
                      aria-label={`定位已删除${kind} ${caption} 的原位置`}
                      onClick={() => onFocusEntity(location)}
                    >
                      {chip}
                    </Button>
                  ) : (
                    <Badge
                      variant="outline"
                      className={removedStyle}
                      title={`${kind}已从模型移除`}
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

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
        <span className="min-w-0 text-[10px] text-muted-foreground">
          {busy
            ? '等待本轮结束后复核最新修改'
            : !review.revertable
              ? '模型版本已变化，无法撤销本轮修改。'
              : '请保留或撤销本轮修改。'}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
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
              撤销修改{' '}
              <span aria-hidden="true">
                <KbdChord chord="⌘+⌫" />
              </span>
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
            保留{' '}
            <span aria-hidden="true">
              <KbdChord chord="⌘+↵" />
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
    <Badge variant="outline" className={CHIP_STYLES[change]}>
      {CHIP_MARK[change]} {caption}
    </Badge>
  );
