import type { RuleAST } from '@evidence/schema';
import type { DomainGraph } from '@evidence/model-core';
import { CelCodeMirrorViewer } from './cel/CelCodeMirrorViewer';
import { useCelRuleCandidates } from './useCelRuleCandidates';

export const CelRuleDetails = ({
  graph,
  entityRef,
  rule,
  ariaLabel = `${rule.label}的规则公式`,
}: {
  graph: DomainGraph;
  entityRef: string;
  rule: RuleAST;
  ariaLabel?: string;
}) => {
  const candidates = useCelRuleCandidates({
    graph,
    entityRef,
    ruleId: rule.id,
  });
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="wrap-anywhere text-secondary-foreground">
        {rule.label} · <code>{rule.id}</code>
      </div>
      <p className="whitespace-pre-wrap text-muted-foreground">
        {rule.description}
      </p>
      {rule.expression && (
        <CelCodeMirrorViewer
          value={rule.expression}
          candidates={candidates}
          ariaLabel={ariaLabel}
        />
      )}
      {candidates.length > 0 ? (
        <p className="wrap-anywhere text-[10px] text-muted-foreground">
          输入：
          {candidates
            .map(
              ({ alias, label, cardinality }) =>
                `${alias} → ${label}${cardinality === 'many' ? '（集合）' : ''}`,
            )
            .join('，')}
        </p>
      ) : null}
    </div>
  );
};
