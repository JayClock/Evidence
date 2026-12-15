import type { ReactNode } from 'react';
import type { RuleAST } from '@evidence/schema';
import type { DomainGraph } from '@evidence/model-core';
import { CelRuleDetails } from './CelRuleDetails';

export const InvariantRulesSection = ({
  rules,
  entityId,
  graph,
  renderRule = (rule) => (
    <CelRuleDetails graph={graph} entityRef={entityId} rule={rule} />
  ),
}: {
  rules: readonly RuleAST[];
  entityId: string;
  graph: DomainGraph;
  renderRule?: (rule: RuleAST) => ReactNode;
}) => {
  if (rules.length === 0) return null;
  return (
    <section aria-label="业务约束" className="flex flex-col gap-2">
      <h3 className="text-[11px] font-semibold text-secondary-foreground">
        业务约束
      </h3>
      {rules.map((rule) => (
        <div
          key={rule.id}
          className="rounded-md border border-border bg-surface p-2"
        >
          {renderRule(rule)}
        </div>
      ))}
    </section>
  );
};
