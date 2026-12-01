import { Check, RotateCcw, Sparkles } from 'lucide-react';

import { Badge, Button, KbdChord, cn } from '@evidence-poc/desktop-ui-kit';
import { modelOperatorLabel } from '@evidence-poc/evidence-model-core';
import { PATCH_BUSINESS_LABELS } from '../../state/patchBusinessChanges';
import type { PatchReview } from '../../state/usePatchReview';

export interface InlinePatchCardProps {
  review: PatchReview;
  onAccept: () => void;
  onRevert: () => void;
  busy?: boolean;
  focusOnMount?: boolean;
  onFocusEntity?: (entityId: string) => void;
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

export const InlinePatchCard = ({
  review,
  onAccept,
  onRevert,
  onFocusEntity,
  busy = false,
  focusOnMount = false,
}: InlinePatchCardProps) => {
  const { source, operator, rationale } = review.transactions[0];
  const origin = reviewOrigin[source];
  const operatorLabel = modelOperatorLabel(operator);
  const { addedCount, removedCount, modifiedCount, keyDataChangedCount } =
    review.counts;
  const changed =
    addedCount + removedCount + modifiedCount + keyDataChangedCount > 0;
  const hasObjects =
    review.addedIds.length > 0 ||
    review.modifiedIds.length > 0 ||
    review.removedIds.length > 0;

  return (
    <section
      ref={focusOnMount ? focusReview : undefined}
      tabIndex={focusOnMount ? -1 : undefined}
      aria-label={origin.label}
      data-patch-review="pending"
      className="w-full max-w-lg rounded-lg border border-primary/40 bg-surface px-3 py-2 text-[11px] shadow-hud"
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
              <Count label="核心要素" count={keyDataChangedCount} />
            </>
          ) : (
            <Badge>结构未变</Badge>
          )}
        </span>
      </div>

      <p className="mt-1 leading-relaxed text-secondary-foreground select-text">
        <strong>{operatorLabel}</strong>
        {rationale !== operatorLabel && <> · {rationale}</>}
      </p>

      {review.businessChanges.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1" aria-label="业务变更">
          {review.businessChanges.map((change) => (
            <Badge key={change} variant="outline">
              {PATCH_BUSINESS_LABELS[change]}
            </Badge>
          ))}
        </div>
      )}

      {hasObjects ? (
        <ul className="mt-2 flex flex-wrap gap-1" aria-label="修改涉及的对象">
          {review.addedIds.map((id) => (
            <li key={`added-${id}`}>
              <ObjectChip
                id={id}
                change="added"
                onFocusEntity={onFocusEntity}
              />
            </li>
          ))}
          {review.modifiedIds.map((id) => (
            <li key={`modified-${id}`}>
              <ObjectChip
                id={id}
                change="modified"
                onFocusEntity={onFocusEntity}
              />
            </li>
          ))}
          {review.removedIds.map((id) => (
            <li key={`removed-${id}`}>
              <Badge
                variant="outline"
                className="border-destructive-border bg-destructive-subtle text-destructive line-through"
                title="对象已从模型移除，无法定位"
              >
                − {id}
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-1.5">
        <span className="min-w-0 text-[10px] text-muted-foreground">
          {busy
            ? '等待本轮结束后复核最新修改'
            : !review.revertable
              ? '模型已有后续编辑，可通过撤销历史逐步回退。'
              : null}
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
  modified: 'border-primary/30 bg-primary/10 text-primary',
} as const;

const CHIP_MARK = { added: '+', modified: '~' } as const;

const ObjectChip = ({
  id,
  change,
  onFocusEntity,
}: {
  id: string;
  change: keyof typeof CHIP_STYLES;
  onFocusEntity?: (entityId: string) => void;
}) => (
  <Button
    size="xs"
    variant="outline"
    type="button"
    aria-label={`定位修改对象 ${id}`}
    onClick={() => {
      onFocusEntity?.(id);
    }}
    className={cn(
      'inline-block rounded border px-1.5 py-0.5 text-[10px] hover:brightness-95',
      CHIP_STYLES[change],
    )}
  >
    {CHIP_MARK[change]} {id}
  </Button>
);
