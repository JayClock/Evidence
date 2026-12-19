import type { ReviewProposal } from '@evidence/desktop-contracts/agentIpc';
import { ApprovalCard, ReviewSources } from '@evidence/desktop-ui-chat';
import { Button } from '@evidence/desktop-ui-kit';
import type { ReviewReceipt } from './useEditorReview';

export type ReviewSource = ReviewProposal['sources'][number];

const statuses = {
  running: '正在提交这项审阅…',
  done: '本次审阅已提交',
  denied: '已拒绝这项建议',
  stale: '建议已失效。请根据当前版本重新核对。',
  failed: '审阅失败。重新核对后可再次授权。',
};

const valueText = (value: unknown) =>
  typeof value === 'string' ? value : JSON.stringify(value);

export function EditorReviewProposal({
  receipt,
  onApprove,
  onDeny,
  blocked,
  revision,
  onLocate,
}: {
  receipt: ReviewReceipt;
  onApprove: (proposal: ReviewProposal) => Promise<void>;
  onDeny: () => void;
  blocked: boolean;
  revision: number;
  onLocate: (source: ReviewSource) => void;
}) {
  const { proposal, status } = receipt;
  const { suggestion, preview, sources, original, currentChoice } = proposal;
  const fresh = proposal.revision === revision;
  const effectiveStatus = !fresh && status === 'request' ? 'stale' : status;
  const evidence = (
    <ReviewSources count={sources.length}>
      {sources.map((source, index) => (
        <li
          key={index}
          className="break-words rounded-md border border-border p-2"
        >
          {fresh ? (
            <Button
              variant="ghost"
              size="xs"
              className="h-auto whitespace-normal text-left"
              onClick={() => onLocate(source)}
            >
              {source.label}
            </Button>
          ) : (
            source.label
          )}
          {source.fieldName && (
            <p className="tabular-nums">
              {source.fieldName}
              {source.value !== undefined && ` · ${valueText(source.value)}`}
              {source.status === 'missing' && ' · 缺值'}
              {source.status === 'different' &&
                ` · 举证值 ${valueText(source.proofValue)} 与凭证不同`}
              {source.status === 'supported' && ' · 已核实'}
            </p>
          )}
        </li>
      ))}
    </ReviewSources>
  );
  if (preview || suggestion.kind === 'keep') {
    return (
      <ApprovalCard
        title={preview ? '核对修订建议' : '核对当前口径'}
        state={effectiveStatus}
        allowLabel={preview ? '确认这项修订' : '沿用当前口径'}
        status={
          receipt.error ??
          (effectiveStatus === 'request'
            ? undefined
            : statuses[effectiveStatus])
        }
        onAllowOnce={blocked ? undefined : () => void onApprove(proposal)}
        onDeny={onDeny}
      >
        <p className="whitespace-pre-wrap break-words text-muted-foreground">
          {original}
        </p>
        <p>当前口径 · {currentChoice}</p>
        {preview ? (
          <>
            <p className="whitespace-pre-wrap break-words font-medium">
              建议口径 · {preview.choice}
            </p>
            {preview.alternativeEffect && <p>{preview.alternativeEffect}</p>}
            <p>
              影响流程 · {preview.flows.map(({ label }) => label).join('、')}
            </p>
            {preview.entities.length > 0 && (
              <p>
                影响单据 ·{' '}
                {preview.entities.map(({ label }) => label).join('、')}
              </p>
            )}
            <p>
              影响步骤 · {preview.steps.map(({ label }) => label).join('、')}
            </p>
            <ul className="space-y-1 break-words">
              {preview.rules.map(({ id, label, before, after }) => (
                <li key={id} className="rounded-md border border-border p-2">
                  <p>{label}</p>
                  <p className="font-mono">
                    {before} → {after}
                  </p>
                </li>
              ))}
              {preview.facts.map((fact) => (
                <li
                  key={JSON.stringify([
                    fact.flowId,
                    fact.sequence,
                    fact.fieldName,
                  ])}
                  className="rounded-md border border-border p-2 tabular-nums"
                >
                  <p>
                    {preview.flows.find(({ id }) => id === fact.flowId)?.label}{' '}
                    · 第 {fact.sequence} 步 · {fact.fieldName}
                  </p>
                  {fact.asOf && <p>起算时间 · {fact.asOf}</p>}
                  <p>
                    {valueText(fact.before)} → {valueText(fact.after)}
                  </p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          suggestion.kind === 'keep' && (
            <ul>
              {suggestion.conditions.map((condition, index) => (
                <li key={index}>{condition}</li>
              ))}
            </ul>
          )
        )}
        {evidence}
      </ApprovalCard>
    );
  }

  return (
    <section
      aria-label="审阅建议"
      className="space-y-2 rounded-lg border border-border bg-surface p-3 text-xs"
    >
      <p className="whitespace-pre-wrap break-words text-muted-foreground">
        {original}
      </p>
      {effectiveStatus === 'stale' && <p role="status">{statuses.stale}</p>}
      {suggestion.kind === 'clarify' && (
        <>
          <ul>
            {suggestion.known.map((condition, index) => (
              <li key={index}>{condition}</li>
            ))}
          </ul>
          <ul>
            {suggestion.unresolved.map((condition, index) => (
              <li key={index}>待核实 · {condition}</li>
            ))}
          </ul>
          <p className="font-medium">{suggestion.question}</p>
        </>
      )}
      {suggestion.kind === 'explain' && <p>{suggestion.conclusion}</p>}
      {suggestion.kind === 'note' && <p>原话已保留在本次工作区会话。</p>}
      {suggestion.kind === 'proof' && (
        <ul>
          {suggestion.missing.map((item, index) => (
            <li key={index}>待补证 · {item}</li>
          ))}
        </ul>
      )}
      {suggestion.kind === 'revise' && (
        <>
          <p>{suggestion.choice}</p>
          <ul>
            {suggestion.unresolved.map((item, index) => (
              <li key={index}>待核实 · {item}</li>
            ))}
          </ul>
          <p>修订影响仍待验证，可继续补充条件。</p>
        </>
      )}
      {evidence}
    </section>
  );
}
