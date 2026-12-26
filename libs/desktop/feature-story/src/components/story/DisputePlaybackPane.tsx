import { useId } from 'react';
import { Badge, Button } from '@evidence/desktop-ui-kit';
import type { BusinessStoryProjection } from '@evidence/model-core';

export type ProjectedDispute = NonNullable<
  BusinessStoryProjection['disputes']
>[number];

export function DisputePlaybackPane({
  disputes,
  onReview,
  onDiscuss,
  onSupplement,
  feedback,
  onJump,
  disabled,
}: {
  disputes: readonly ProjectedDispute[];
  onDiscuss?: (dispute: ProjectedDispute) => void;
  onReview?: (id: string, status: ProjectedDispute['status']) => void;
  onSupplement?: (id: string) => void;
  feedback?: ReadonlyMap<
    string,
    { busy: boolean; text: string; error?: boolean }
  >;
  onJump?: (
    id: string,
    source: { storyId: string; stepId: string; fieldName: string },
  ) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-2 px-2 pb-2 text-xs text-foreground">
      {disputes.map((dispute) => {
        const hasGap = dispute.proof.some(
          ({ status }) => status !== 'supported',
        );
        const result = feedback?.get(dispute.id);
        const headingId = `${id}-${dispute.id}`;
        return (
          <article
            key={dispute.id}
            data-dispute-id={dispute.id}
            data-pending={dispute.status !== 'accepted'}
            aria-labelledby={headingId}
            tabIndex={-1}
            className="space-y-2 rounded-md border border-border bg-surface p-2 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <header className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 id={headingId} className="font-semibold">
                  {dispute.title}
                </h4>
                <Badge variant={hasGap ? 'warning' : 'outline'}>
                  {dispute.status === 'accepted'
                    ? '举证已确认'
                    : dispute.status === 'gap_reported'
                      ? '已报告缺口'
                      : hasGap
                        ? '凭证待核对'
                        : '待审阅'}
                </Badge>
              </div>
              <blockquote className="rounded border-l-2 border-primary bg-background px-2 py-1">
                <strong>{dispute.challengerRole}</strong> · {dispute.claim}
              </blockquote>
            </header>
            <ol className="space-y-1 border-l border-border pl-2">
              {dispute.proof.map(
                (
                  {
                    stepRef,
                    evidenceLabel,
                    value,
                    displayValue,
                    proofValue,
                    displayClaim,
                    proofField,
                    status,
                    explanation,
                  },
                  index,
                ) => (
                  <li key={`${stepRef.storyId}:${stepRef.stepId}:${index}`}>
                    <button
                      className="text-primary underline-offset-2 hover:underline"
                      type="button"
                      disabled={!onJump}
                      onClick={() =>
                        onJump?.(dispute.id, {
                          ...stepRef,
                          fieldName: proofField,
                        })
                      }
                    >
                      {evidenceLabel}
                    </button>
                    <strong className="ml-2 tabular-nums">
                      {value === undefined
                        ? '凭证缺失'
                        : (displayValue ??
                          (typeof value === 'string'
                            ? value
                            : JSON.stringify(value)))}
                    </strong>
                    {status === 'different' && (
                      <span className="ml-2 text-warning">
                        主张引用值{' '}
                        {displayClaim ??
                          (typeof proofValue === 'string'
                            ? proofValue
                            : JSON.stringify(proofValue))}{' '}
                        与凭证不符
                      </span>
                    )}
                    {status === 'supported' && (
                      <span className="ml-2 text-muted-foreground">已核实</span>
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
            <div className="flex flex-wrap gap-2 *:touch-target">
              {onDiscuss && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => onDiscuss(dispute)}
                >
                  和 AI 核对
                </Button>
              )}
              {dispute.status === 'accepted' ? (
                <Button
                  size="xs"
                  variant="outline"
                  disabled={disabled || result?.busy || !onReview}
                  onClick={() => onReview?.(dispute.id, 'pending_review')}
                >
                  重新审阅
                </Button>
              ) : hasGap ? (
                dispute.status === 'gap_reported' ? (
                  <Button
                    size="xs"
                    disabled={disabled || result?.busy || !onSupplement}
                    onClick={() => onSupplement?.(dispute.id)}
                  >
                    授权 AI 补证
                  </Button>
                ) : (
                  <Button
                    size="xs"
                    disabled={disabled || result?.busy || !onReview}
                    onClick={() => onReview?.(dispute.id, 'gap_reported')}
                  >
                    报告缺口
                  </Button>
                )
              ) : (
                <Button
                  size="xs"
                  disabled={disabled || result?.busy || !onReview}
                  onClick={() => onReview?.(dispute.id, 'accepted')}
                >
                  确认举证
                </Button>
              )}
            </div>
            {result && (
              <p role={result.error ? 'alert' : 'status'}>{result.text}</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
