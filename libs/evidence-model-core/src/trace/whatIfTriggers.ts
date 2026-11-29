import {
  type ASTNode,
  resolveCelReference,
  walkCelAst,
  type CelScope,
} from '@evidence-poc/evidence-cel/ast';
import type { AttributeAST, RuleAST } from '@evidence-poc/evidence-schema';
import {
  celValueToJson,
  compileCelExpression,
  validateTypedValue,
} from '@evidence-poc/evidence-cel';
import type { DomainGraph } from '../model/graph.js';
import { formatBusinessQuantity } from './businessQuantity.js';
import type { FlowStepTrace } from './types.js';
import { whatIfRulesForStep } from './whatIfRules.js';
import {
  createWhatIfScenario,
  type WhatIfCompletionGap,
  type WhatIfHypothesis,
} from './whatIfScenario.js';

export type WhatIfTriggerCategory =
  | 'overdue'
  | 'deficit'
  | 'condition_gap'
  | 'actor_mismatch';

export interface WhatIfTrigger {
  readonly id: string;
  readonly category: WhatIfTriggerCategory;
  readonly label: string;
  readonly triggerSummary: string;
  readonly targetedRuleId: string;
  readonly hypothesis: WhatIfHypothesis;
}

export interface WhatIfTriggerEvaluation {
  readonly trigger: WhatIfTrigger;
  readonly ruleOutcomes: readonly {
    readonly ruleId: string;
    readonly label: string;
    readonly kind: 'completion' | 'breach';
    readonly result: boolean;
    readonly description?: string;
  }[];
  readonly completionGap?: WhatIfCompletionGap;
  readonly breached: boolean;
}

type Candidate = Omit<WhatIfTrigger, 'id' | 'targetedRuleId'>;
type BoundField = {
  entityId: string;
  field: AttributeAST;
  value: unknown;
  money?: Record<string, unknown>;
};

// Keep whole business labels and quantities when they fit on a trigger card.
const summary = (...choices: string[]) =>
  choices.find((choice) => Array.from(choice).length <= 30) ?? choices.at(-1)!;

// Prefer the authored Chinese name over repeating its English translation on a card.
const businessName = (label: string) =>
  label.replace(/（[A-Za-z][^（）]*）$/u, '').trim() || label;

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

// Incomplete models and ambiguous examples can still be played and edited.
function whenEvaluable<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

/** Resolve a single bound field, including macro aliases and money subunits. */
function boundField(
  graph: DomainGraph,
  rule: RuleAST,
  bindings: Record<string, unknown>,
  node: ASTNode,
  scope: CelScope,
): BoundField | undefined {
  const ref = resolveCelReference(node, scope);
  if (!ref?.members.length) return;
  const binding = rule.bindings[ref.root];
  if (!binding || !('ref' in binding)) return;
  const field = graph.attribute(binding.ref, ref.members[0]!.name);
  if (!field) return;
  const candidate = bindings[ref.root];
  const values =
    ref.iterated && Array.isArray(candidate) && candidate.length === 1
      ? candidate[0]
      : candidate;
  if (!record(values)) return;
  const value = values[field.name];
  if (ref.members.length === 1) return { entityId: binding.ref, field, value };
  if (
    ref.members.length === 2 &&
    field.valueType === 'money' &&
    ref.members[1]!.name === 'minorUnits' &&
    record(value)
  )
    return {
      entityId: binding.ref,
      field,
      value: value.minorUnits,
      money: value,
    };
  return undefined;
}

function belowTarget(
  target: unknown,
  actual: BoundField,
): number | string | undefined {
  const type = actual.field.valueType;
  if (typeof target !== 'number' && typeof target !== 'string') return;
  if (type === 'int' || type === 'uint') {
    if (
      validateTypedValue(target, type) ||
      validateTypedValue(actual.value, type)
    )
      return;
    const below = BigInt(target) - 1n;
    if (below >= BigInt(String(actual.value))) return;
    return Number.isSafeInteger(Number(below))
      ? Number(below)
      : below.toString();
  }
  if (
    type !== 'double' &&
    type !== 'decimal' &&
    !actual.money &&
    typeof actual.value !== 'number'
  )
    return;
  const n = Number(target);
  if (!Number.isFinite(n)) return;
  // One unit at the precision shown by the threshold (one subunit for money).
  const [mantissa, exponent = '0'] = String(n).split('e');
  const precision = Math.max(
    0,
    (mantissa!.split('.')[1]?.length ?? 0) - Number(exponent),
  );
  const below = Number(
    (n - 10 ** -precision).toFixed(Math.min(precision, 100)),
  );
  return below < n && below < Number(actual.value) ? below : undefined;
}

function deficitTrigger(
  step: FlowStepTrace,
  inputs: readonly AttributeAST[],
  source: BoundField | undefined,
  target: unknown,
): Candidate | undefined {
  if (
    !source ||
    source.entityId !== step.entityId ||
    !inputs.includes(source.field)
  )
    return;
  const below = belowTarget(target, source);
  if (below === undefined) return;
  const quantity = (amount: unknown) =>
    source.money ? { ...source.money, minorUnits: amount } : amount;
  const actual = formatBusinessQuantity(source.field, quantity(below));
  const agreed = formatBusinessQuantity(source.field, quantity(target));
  const shortfall =
    actual && agreed
      ? `只有 ${actual}，低于约定的 ${agreed}`
      : '略低于约定金额';
  const label = businessName(source.field.label).replace(
    /最小(?:货币)?单位/gu,
    '',
  );
  return {
    category: 'deficit',
    label: '交付未达标',
    triggerSummary: summary(
      `《${businessName(step.entityLabel)}》的「${label}」${shortfall}`,
      `「${label}」${shortfall}`,
      ...(actual && agreed
        ? [
            `${label}仅${actual}，约定${agreed}`,
            `仅交付${actual}，约定${agreed}`,
          ]
        : []),
      `「${label}」略低于约定值`,
      '本次请求中的交付数量或金额略低于约定值',
    ),
    hypothesis: {
      values: {
        [source.field.name]: quantity(below),
      },
    },
  };
}

function missingDelivery(
  graph: DomainGraph,
  step: FlowStepTrace,
  missing: readonly string[],
): string {
  const pair = graph.fulfillmentPair(step.entityId);
  if (!pair) return `仍未满足《${step.entityLabel}》关联的履约条件`;
  const { request, obligorRoleRef } = pair;
  const obligor = businessName(
    (obligorRoleRef && graph.getEntity(obligorRoleRef)?.label) ?? '义务方',
  );
  const evidence = missing
    .map((label) => `《${businessName(label)}》`)
    .join('、');
  if (evidence)
    return summary(
      `${obligor}仍未出具${evidence}`,
      `${obligor}仍未出具约定的履约凭据`,
      '义务方仍未出具约定的履约凭据',
    );
  return request.fulfillmentAction
    ? `${obligor}仍未完成「${request.fulfillmentAction}」`
    : `${obligor}仍未交付《${request.label}》约定的成果`;
}

function overdueTrigger(
  step: FlowStepTrace,
  field: AttributeAST,
  deadline: unknown,
  delivery: string,
): Candidate | undefined {
  if (typeof deadline !== 'string' || validateTypedValue(deadline, 'timestamp'))
    return;
  const day = 86_400_000;
  const latest = Date.parse(step.asOf);
  const nextDay = Date.parse(deadline) + day;
  const alreadyLate = latest >= nextDay;
  const instant = new Date(alreadyLate ? latest + day : nextDay);
  if (!Number.isFinite(instant.getTime())) return;
  const late = instant.toISOString();
  if (validateTypedValue(late, 'timestamp')) return;
  // Name the day in the deadline's declared offset, even when the draft crosses UTC midnight.
  const date = new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'long',
    timeZone: deadline.match(/[+-]\d{2}:\d{2}$/u)?.[0] ?? 'UTC',
  }).format(instant);
  const when = alreadyLate
    ? `${date}（已过「${field.label}」）`
    : `「${field.label}」次日（${date}）`;
  return {
    category: 'overdue',
    label: '超过约定期限',
    triggerSummary: summary(
      `到${when}，${delivery}`,
      `到${date}，${delivery}`,
      `${alreadyLate ? '超过期限' : '期满次日'}，${delivery}`,
      `到${date}，仍缺少约定的履约交付`,
    ),
    hypothesis: { asOf: late },
  };
}

/** At most one deadline and one shortfall, each checked against the target's complete CEL expression. */
export function buildDeterministicWhatIfTriggers(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  step: FlowStepTrace,
  rules?: readonly RuleAST[],
): readonly WhatIfTrigger[] {
  if (step.entityKind !== 'fulfillment_request') return [];
  const scenario = whenEvaluable(() =>
    createWhatIfScenario(graph, steps, step),
  );
  const baseline = whenEvaluable(() => scenario?.apply());
  if (!scenario || !baseline) return [];
  const found = new Map<WhatIfTriggerCategory, WhatIfTrigger>();
  const due = whenEvaluable(baseline.requestDeadline);
  const requestOverdue =
    due &&
    overdueTrigger(
      step,
      due.field,
      due.value,
      missingDelivery(graph, step, scenario.missingConfirmations),
    );
  for (const rule of [...whatIfRulesForStep(graph, step.entityId, rules)].sort(
    (a, b) => Number(b.kind === 'breach') - Number(a.kind === 'breach'),
  )) {
    const breach = rule.kind === 'breach';
    const offer = (candidate: Candidate | undefined) => {
      if (!candidate || found.has(candidate.category)) return;
      const decision = whenEvaluable(() => {
        const trial = scenario.apply(candidate.hypothesis);
        if (
          candidate.category === 'overdue' &&
          !trial.requestDeadline()?.overdue
        )
          return;
        return trial.decide(rule).result;
      });
      if (decision === breach)
        found.set(candidate.category, {
          ...candidate,
          id: `${rule.id}:${candidate.category}`,
          targetedRuleId: rule.id,
        });
    };
    const bindings = whenEvaluable(() => baseline.bindingsOf(rule));
    const ast = whenEvaluable(
      () => compileCelExpression(rule.expression).expr.ast,
    );
    if (!bindings || !ast) continue;
    // An open request may already be incomplete. Its own deadline makes the
    // later false completion actionable even if the rule reads only the receipt.
    offer(requestOverdue);
    walkCelAst(ast, (node, scope) => {
      const read = (operand: ASTNode) =>
        boundField(graph, rule, bindings, operand, scope);
      const shortfall = (actual: ASTNode, threshold: ASTNode) => {
        if (found.has('deficit')) return;
        const source = read(actual);
        const limit = read(threshold);
        if (
          source?.money &&
          limit?.money &&
          source.money.currency !== limit.money.currency
        )
          return;
        const target =
          threshold.op === 'value'
            ? celValueToJson(threshold.args)
            : limit?.value;
        offer(deficitTrigger(step, scenario.inputAttributes, source, target));
      };
      if (
        node.op === '<' ||
        node.op === '<=' ||
        node.op === '>' ||
        node.op === '>='
      ) {
        const [left, right] = node.args;
        if (breach === (node.op === '<' || node.op === '<='))
          shortfall(left, right);
        else shortfall(right, left);
      }
    });
    if (found.size === 2) break;
  }
  return [...found.values()];
}

/** Evaluate every decision against the same causal snapshot, without changing the trace. */
export function evaluateWhatIfTrigger(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  step: FlowStepTrace,
  trigger: WhatIfTrigger,
): WhatIfTriggerEvaluation {
  const rules = whatIfRulesForStep(graph, step.entityId);
  if (!rules.some(({ id }) => id === trigger.targetedRuleId))
    throw new Error(
      'The trigger must target a decision on the current fulfillment request.',
    );
  const trial = createWhatIfScenario(graph, steps, step).apply(
    trigger.hypothesis,
  );
  const ruleOutcomes = rules.map((rule) => ({
    ...trial.decide(rule),
    kind: rule.kind,
    label: rule.label,
    description: rule.description,
  }));
  const completionGap = trial.completionGap(ruleOutcomes);
  return {
    trigger,
    ruleOutcomes,
    completionGap,
    breached:
      !!completionGap ||
      ruleOutcomes.some(({ kind, result }) => kind === 'breach' && result),
  };
}
