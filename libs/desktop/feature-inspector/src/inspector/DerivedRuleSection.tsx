import type { AttributeAST, EntityAST } from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import { CelRuleDetails } from './CelRuleDetails';

export interface DerivedRuleSectionProps {
  entity: EntityAST;
  graph: DomainGraph;
  attribute: AttributeAST;
}

export const DerivedRuleSection = ({
  entity,
  graph,
  attribute,
}: DerivedRuleSectionProps) => {
  const rule = graph.derivationRule(entity.id, attribute.name);
  return (
    <div
      data-derived-rule-for={attribute.name}
      className={
        rule
          ? 'inspector-cel rounded bg-code-surface px-2.5 py-2 text-code-foreground'
          : 'text-muted-foreground'
      }
    >
      {rule === undefined ? (
        <p className="wrap-anywhere text-muted-foreground">
          {attribute.derivedByRuleRef === undefined ? (
            '未声明派生规则'
          ) : (
            <>
              派生规则未解析 · <code>{attribute.derivedByRuleRef}</code>
            </>
          )}
        </p>
      ) : (
        <>
          <p className="mb-1 font-mono text-code-key">
            ƒ {attribute.name} 派生公式 (CEL)
          </p>
          <CelRuleDetails
            graph={graph}
            entityRef={entity.id}
            rule={rule}
            ariaLabel={`${attribute.label}的计算公式`}
          />
        </>
      )}
    </div>
  );
};
