import { compileCelExpression } from '@evidence-poc/evidence-cel';
import {
  resolveCelReference,
  walkCelAst,
} from '@evidence-poc/evidence-cel/ast';
import {
  EVIDENCE_TIME_ATTRIBUTES,
  isAttributeSourceReference,
  timeAttributeOf,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import { fail } from './guards.js';

const from = EVIDENCE_TIME_ATTRIBUTES.other_evidence.occurrence;
const to = EVIDENCE_TIME_ATTRIBUTES.fulfillment_confirmation.occurrence;

/** Follow the rule's bindings, including CEL macro aliases and string keys. */
const renameOccurrenceReads = (rule: RuleAST, entityId: string): string => {
  const aliases = new Set(
    Object.entries(rule.bindings)
      .filter(([, binding]) => 'ref' in binding && binding.ref === entityId)
      .map(([alias]) => alias),
  );
  if (!aliases.size) return rule.expression;

  let expression = rule.expression;
  const edits = new Map<number, number>();
  walkCelAst(compileCelExpression(expression).expr.ast, (node, scope) => {
    if (node.op === 'in') {
      const [key, object] = node.args;
      const owner = resolveCelReference(object, scope);
      if (
        key.op === 'value' &&
        key.args === from &&
        owner?.members.length === 0 &&
        aliases.has(owner.root)
      )
        edits.set(key.start, key.end - key.start);
    }
    const ref = resolveCelReference(node, scope);
    const field = ref?.members[0];
    if (ref && aliases.has(ref.root) && field?.name === from)
      edits.set(field.offset, field.length);
  });
  for (const [offset, length] of [...edits].sort(([a], [b]) => b - a)) {
    const end = offset + length;
    const replacement =
      expression.slice(offset, end) === from ? to : JSON.stringify(to);
    expression =
      expression.slice(0, offset) + replacement + expression.slice(end);
  }
  return expression;
};

/** Retype the same fact and keep its story values, sources and CEL bindings attached. */
export function promoteEvidenceToConfirmation(
  model: DomainModelDocument,
  evidence: EvidenceEntityAST,
): void {
  if (evidence.kind === 'fulfillment_confirmation') return;
  if (evidence.attributes?.some(({ name }) => name === to))
    fail(
      'attribute.duplicate',
      `字段 '${evidence.id}.${to}' 已有业务含义，无法用作确认时标。`,
    );

  const occurrence = timeAttributeOf(evidence, 'occurrence');
  if (occurrence) {
    if (occurrence.name !== from)
      throw new Error(
        `other_evidence timeRole 'occurrence' must be named '${from}'.`,
      );
    const expressions = model.rules.map((rule) => ({
      rule,
      expression: renameOccurrenceReads(rule, evidence.id),
    }));
    occurrence.name = to;
    for (const { rule, expression } of expressions) {
      rule.expression = expression;
      if (
        rule.target?.entityRef === evidence.id &&
        rule.target.attribute === from
      )
        rule.target.attribute = to;
    }
    for (const entity of model.entities) {
      for (const { source } of entity.attributes ?? []) {
        if (
          isAttributeSourceReference(source) &&
          source.entityRef === evidence.id &&
          source.attribute === from
        )
          source.attribute = to;
      }
    }
    for (const story of model.stories) {
      for (const step of story.steps) {
        if (
          step.workObjectRef === evidence.id &&
          Object.hasOwn(step.values, from)
        ) {
          step.values[to] = step.values[from]!;
          delete step.values[from];
        }
      }
    }
  }
  evidence.kind = 'fulfillment_confirmation';
}
