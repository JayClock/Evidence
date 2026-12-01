import { useMemo } from 'react';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import { CelRuleDetails } from './CelRuleDetails';

export const InvariantRulesSection = ({
  entityId,
  graph,
}: {
  entityId: string;
  graph: DomainGraph;
}) => {
  const rules = useMemo(
    () =>
      graph
        .rules()
        .filter(
          (rule) =>
            rule.kind === 'invariant' &&
            Object.values(rule.bindings).some(
              (binding) => 'ref' in binding && binding.ref === entityId,
            ),
        ),
    [graph, entityId],
  );

  return (
    <section aria-label="业务约束" className="flex flex-col gap-2">
      <h3 className="text-[11px] font-semibold text-secondary-foreground">
        业务约束
      </h3>
      {rules.length === 0 ? (
        <p className="text-muted-foreground">尚未约定业务约束</p>
      ) : null}
      {rules.map((rule) => (
        <div
          key={rule.id}
          className="rounded-md border border-border bg-background p-2"
        >
          <CelRuleDetails graph={graph} entityRef={entityId} rule={rule} />
        </div>
      ))}
    </section>
  );
};
