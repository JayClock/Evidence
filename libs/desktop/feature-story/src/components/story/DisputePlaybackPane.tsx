import { Badge, Button } from '@evidence/desktop-ui-kit';
import type { BusinessStoryProjection } from '@evidence/model-core';

type Dispute = NonNullable<BusinessStoryProjection['disputes']>[number];

export function DisputePlaybackPane({
  disputes,
  onReview,
  onFix,
  onJump,
  disabled,
}: {
  disputes: readonly Dispute[];
  onReview?: (id: string, status: 'accepted' | 'gap_reported') => void;
  onFix?: (id: string) => void;
  onJump?: (storyId: string, stepId: string) => void;
  disabled?: boolean;
}) {
  if (!disputes.length)
    return <p className="text-muted-foreground">这条业务流尚无争议考题。</p>;
  return (
    <div className="space-y-3">
      {disputes.map((dispute) => {
        const hasGap = dispute.proof.some(
          ({ status }) => status !== 'supported',
        );
        return (
          <article
            key={dispute.id}
            className="space-y-3 rounded-lg border border-border bg-surface p-3"
          >
            <header className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-semibold">{dispute.title}</h4>
                <Badge variant={hasGap ? 'warning' : 'outline'}>
                  {hasGap
                    ? '凭证待核对'
                    : dispute.status === 'accepted'
                      ? '举证已核对'
                      : '待审阅'}
                </Badge>
              </div>
              <blockquote className="rounded border-l-2 border-primary bg-background p-2">
                <strong>{dispute.challengerRole}</strong> · {dispute.claim}
              </blockquote>
            </header>
            <ol className="space-y-2 border-l border-border pl-2.5">
              {dispute.proof.map(
                (
                  { stepRef, evidenceLabel, value, status, explanation },
                  index,
                ) => (
                  <li key={`${stepRef.storyId}:${stepRef.stepId}:${index}`}>
                    <button
                      className="text-primary underline-offset-2 hover:underline"
                      type="button"
                      disabled={!onJump}
                      onClick={() => onJump?.(stepRef.storyId, stepRef.stepId)}
                    >
                      {evidenceLabel}
                    </button>
                    <strong className="ml-2 tabular-nums">
                      {value === undefined
                        ? '凭证缺失'
                        : typeof value === 'string'
                          ? value
                          : JSON.stringify(value)}
                    </strong>
                    {status === 'different' && (
                      <span className="ml-2 text-warning">
                        与主张引用值不符
                      </span>
                    )}
                    <p className="text-muted-foreground">{explanation}</p>
                  </li>
                ),
              )}
            </ol>
            <p>{dispute.verdict}</p>
            {hasGap && dispute.suggestedGapFix && (
              <p className="text-warning">{dispute.suggestedGapFix}</p>
            )}
            <div className="flex flex-wrap gap-2">
              {hasGap ? (
                <Button
                  size="xs"
                  disabled={disabled || !onFix}
                  onClick={() => {
                    onReview?.(dispute.id, 'gap_reported');
                    onFix?.(dispute.id);
                  }}
                >
                  补齐缺失凭证
                </Button>
              ) : (
                dispute.status !== 'accepted' && (
                  <Button
                    size="xs"
                    disabled={disabled || !onReview}
                    onClick={() => onReview?.(dispute.id, 'accepted')}
                  >
                    确认举证
                  </Button>
                )
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
