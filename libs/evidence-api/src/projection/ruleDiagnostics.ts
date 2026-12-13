import type { DomainModelDocument } from '@evidence/schema';
import {
  analyzeCelExpression,
  collectCelCandidates,
  type CelCandidate,
} from '@evidence/cel';
import {
  aggregateCollectionName,
  aggregateTree,
  type AggregateNode,
  type DomainGraph,
} from '@evidence/model-core';
import { errorDiagnostic, type Diagnostic } from '../diagnostics.js';

const writeVariables: readonly CelCandidate[] = [
  'previous',
  'next',
  'operation',
].map((alias) => ({
  alias,
  label: alias,
  attributes: [],
}));

export function ruleDiagnostics(
  model: DomainModelDocument,
  graph: DomainGraph,
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  let childrenByParent: Map<string | undefined, AggregateNode[]> | undefined;
  for (const rule of model.rules) {
    let candidates = collectCelCandidates({
      graph,
      ruleId: rule.id,
      entityRef: rule.target?.entityRef ?? rule.contextRef,
    });
    if (
      rule.trigger?.event === 'before_write' ||
      rule.trigger?.event === 'on_write'
    ) {
      const children = (childrenByParent ??= Map.groupBy(
        aggregateTree(model).values(),
        ({ parentRef }) => parentRef,
      ));
      candidates = [
        ...candidates.map((candidate) => ({
          ...candidate,
          attributes:
            candidate.ref === undefined
              ? candidate.attributes
              : [
                  ...candidate.attributes,
                  ...(children.get(candidate.ref) ?? []).map(({ entity }) => ({
                    name: aggregateCollectionName(entity.key),
                    label: entity.label,
                    valueType: 'list' as const,
                  })),
                ],
        })),
        ...writeVariables,
      ];
    }
    for (const { code, message } of analyzeCelExpression({
      expression: rule.expression,
      candidates,
    }).diagnostics)
      diagnostics.push(errorDiagnostic(code, message, rule.id));
  }
  return diagnostics;
}
