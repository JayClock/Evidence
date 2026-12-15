import type { ReactNode } from 'react';
import { Fragment } from 'react';
import {
  TERMINAL_REMEDY_LABELS,
  type EvidenceEntityAST,
  type RuleAST,
} from '@evidence/schema';
import { whatIfRulesForStep, type DomainGraph } from '@evidence/model-core';
import { CelRuleDetails } from './CelRuleDetails';

/** Shows declared fulfillment structure without inferring follow-up actions. */
export const FulfillmentPairSection = ({
  entity,
  graph,
  decisions = whatIfRulesForStep(graph, entity.id),
  renderRule = (rule) => (
    <CelRuleDetails graph={graph} entityRef={entity.id} rule={rule} />
  ),
}: {
  entity: EvidenceEntityAST;
  graph: DomainGraph;
  decisions?: readonly RuleAST[];
  renderRule?: (rule: RuleAST) => ReactNode;
}) => {
  if (entity.kind !== 'fulfillment_request') return null;
  const pair = graph.fulfillmentPair(entity.id);
  const completionRules = decisions.filter(({ kind }) => kind === 'completion');
  const results = pair
    ? [...pair.confirmations, ...pair.confirmationRoles]
    : [];
  const breachRules = decisions.filter(({ kind }) => kind === 'breach');
  const outcomes = graph.breachOutcomesOf(entity.id);

  return (
    <section
      aria-label="履约结构"
      data-region="fulfillment-pair"
      className="flex flex-col gap-2"
    >
      <h3 className="text-[11px] font-semibold text-secondary-foreground">
        履约结构
      </h3>
      <div className="flex flex-col gap-2 rounded border border-border bg-surface p-2">
        <h4 className="font-medium text-secondary-foreground">完成条件</h4>
        {completionRules.length === 0 ? (
          <p className="text-muted-foreground">未声明完成规则</p>
        ) : (
          completionRules.map((rule) => (
            <Fragment key={rule.id}>{renderRule(rule)}</Fragment>
          ))
        )}
        <h4 className="font-medium text-secondary-foreground">对应完成凭证</h4>
        {results.length === 0 ? (
          <p className="text-muted-foreground">未声明对应完成凭证</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {results.map(({ id, label, category }) => (
              <li key={id} className="wrap-anywhere text-secondary-foreground">
                {label}
                {category === 'role' ? '（凭证角色化）' : ''} ·{' '}
                <code>{id}</code>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-2 rounded border border-border bg-surface p-2">
        <h4 className="font-medium text-secondary-foreground">违约条件</h4>
        {breachRules.length === 0 ? (
          <p className="text-muted-foreground">未声明违约规则</p>
        ) : (
          breachRules.map((rule) => (
            <Fragment key={rule.id}>{renderRule(rule)}</Fragment>
          ))
        )}
        {outcomes.length > 0 && (
          <>
            <h4 className="font-medium text-secondary-foreground">处置约定</h4>
            <ul
              aria-label="处置约定"
              className="list-disc space-y-1 pl-4 wrap-anywhere"
            >
              {outcomes.map((branch) => (
                <li key={branch.edge.id}>
                  {branch.kind === 'compensation_pair'
                    ? branch.compensation.request.label
                    : `${TERMINAL_REMEDY_LABELS[branch.remedyKind]}（${branch.handoff.label}）`}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
};
