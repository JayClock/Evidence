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
  type WhatIfExpectedItem,
  type WhatIfHypothesis,
} from './whatIfScenario.js';

type TimeTriggerKind = 'missing_confirmation' | 'late_confirmation';
export type WhatIfTriggerCategory = TimeTriggerKind | 'deficit';

export interface WhatIfTrigger {
  readonly id: string;
  readonly category: WhatIfTriggerCategory;
  readonly label: string;
  readonly triggerSummary: string;
  readonly targetedRuleId?: string;
  readonly deadlineDisplay?: string;
  readonly obligorLabel?: string;
  readonly fulfillmentAction?: string;
  readonly expectedItems: readonly WhatIfExpectedItem[];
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
  /** A native verdict can stand even when this scene cannot supply a CEL decision. */
  readonly unevaluatedRules?: readonly {
    readonly ruleId: string;
    readonly label: string;
    readonly reason: string;
  }[];
  readonly completionGap?: WhatIfCompletionGap;
  readonly structuralBreach?: {
    readonly kind: TimeTriggerKind;
    readonly deadline: string;
    readonly expectedItems: readonly WhatIfExpectedItem[];
  };
  readonly breached: boolean;
}

type BoundField = {
  entityId: string;
  field: AttributeAST;
  value: unknown;
  money?: Record<string, unknown>;
};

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
  ruleId: string,
): WhatIfTrigger | undefined {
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
    id: `${ruleId}:deficit`,
    category: 'deficit',
    targetedRuleId: ruleId,
    label: '交付未达标',
    triggerSummary: `《${businessName(step.entityLabel)}》的「${label}」${shortfall}`,
    expectedItems: [],
    hypothesis: {
      values: {
        [source.field.name]: quantity(below),
      },
    },
  };
}

type Scenario = ReturnType<typeof createWhatIfScenario>;
type Trial = ReturnType<Scenario['apply']>;

function timeTriggers(
  graph: DomainGraph,
  step: FlowStepTrace,
  scenario: Scenario,
  baseline: Trial,
  rules: readonly RuleAST[],
): WhatIfTrigger[] {
  const { pair, expectedItems } = scenario;
  if (!pair || !expectedItems.length) return [];
  const due = whenEvaluable(baseline.requestDeadline);
  if (!due) return [];
  const day = 86_400_000;
  const latest = Date.parse(step.asOf);
  const nextDay = Date.parse(due.value) + day;
  const alreadyLate = latest >= nextDay;
  const instant = new Date(alreadyLate ? latest + day : nextDay);
  const late = instant.toISOString();
  if (validateTypedValue(late, 'timestamp')) return [];
  // A clock-dependent derivation can move the deadline as the sandbox advances.
  const lateTrial = scenario.apply({ asOf: late });
  const deadline = whenEvaluable(lateTrial.requestDeadline);
  if (!deadline?.overdue) return [];
  const format = new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'long',
    timeStyle: 'medium',
    timeZone: deadline.value.match(/[+-]\d{2}:\d{2}$/u)?.[0] ?? 'UTC',
  });
  const date = format.format(instant);
  const obligorLabel =
    pair.obligorRoleRef && graph.getEntity(pair.obligorRoleRef)?.label;
  const obligor = businessName(obligorLabel ?? '义务方');
  const names = (items: readonly WhatIfExpectedItem[]) =>
    items.map(({ label }) => `《${label}》`).join('、');
  const card = (
    category: TimeTriggerKind,
    label: string,
    triggerSummary: string,
    hypothesis: WhatIfHypothesis,
    trial: Trial,
  ): WhatIfTrigger => {
    const target = rules.find(
      (rule) =>
        whenEvaluable(() => trial.decide(rule).result) ===
        (rule.kind === 'breach'),
    );
    return {
      id: `${step.entityId}:${category}`,
      category,
      label,
      triggerSummary,
      hypothesis,
      targetedRuleId: target?.id,
      deadlineDisplay: format.format(Date.parse(deadline.value)),
      obligorLabel,
      fulfillmentAction: pair.request.fulfillmentAction,
      expectedItems,
    };
  };
  const missing = card(
    'missing_confirmation',
    '缺少确认凭证',
    `到${date}，${obligor}仍未出具${names(expectedItems)}`,
    { asOf: late },
    lateTrial,
  );
  const confirmations = expectedItems.filter(
    ({ kind }) => kind === 'confirmation',
  );
  if (!confirmations.length) return [missing];
  const proofs = expectedItems.filter(({ kind }) => kind === 'proof');
  const hypothesis = { asOf: late, confirmedAt: late };
  return [
    missing,
    card(
      'late_confirmation',
      '履约确认超时',
      `超过期限，${obligor}直到${date}才出具${names(confirmations)}${proofs.length ? `，仍缺少${names(proofs)}` : ''}`,
      hypothesis,
      scenario.apply(hypothesis),
    ),
  ];
}

/** Model the pair's two timing failures and at most one CEL-verified shortfall. */
export function buildDeterministicWhatIfTriggers(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  step: FlowStepTrace,
  rules?: readonly RuleAST[],
): readonly WhatIfTrigger[] {
  if (step.entityKind !== 'fulfillment_request') return [];
  const decisions = [...whatIfRulesForStep(graph, step.entityId, rules)].sort(
    (a, b) => Number(b.kind === 'breach') - Number(a.kind === 'breach'),
  );
  const scenario = whenEvaluable(() =>
    createWhatIfScenario(graph, steps, step, decisions),
  );
  const baseline = whenEvaluable(() => scenario?.apply());
  if (!scenario || !baseline) return [];
  const found = timeTriggers(graph, step, scenario, baseline, decisions);
  for (const rule of decisions) {
    const breach = rule.kind === 'breach';
    const bindings = whenEvaluable(() => baseline.bindingsOf(rule));
    const ast = whenEvaluable(
      () => compileCelExpression(rule.expression).expr.ast,
    );
    if (!bindings || !ast) continue;
    let deficit: WhatIfTrigger | undefined;
    walkCelAst(ast, (node, scope) => {
      const read = (operand: ASTNode) =>
        boundField(graph, rule, bindings, operand, scope);
      const shortfall = (actual: ASTNode, threshold: ASTNode) => {
        if (deficit) return;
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
        const candidate = deficitTrigger(
          step,
          scenario.inputAttributes,
          source,
          target,
          rule.id,
        );
        if (
          candidate &&
          whenEvaluable(
            () => scenario.apply(candidate.hypothesis).decide(rule).result,
          ) === breach
        )
          deficit = candidate;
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
    if (deficit) return [...found, deficit];
  }
  return found;
}

function timeBreach(
  { category, hypothesis }: WhatIfTrigger,
  expectedItems: readonly WhatIfExpectedItem[],
  trial: Trial,
): WhatIfTriggerEvaluation['structuralBreach'] {
  if (category === 'deficit' || !expectedItems.length) return;
  const deadline = trial.requestDeadline();
  if (!deadline?.overdue) return;
  const { confirmedAt } = hypothesis;
  if (category === 'late_confirmation') {
    if (
      !confirmedAt ||
      Date.parse(confirmedAt) <= Date.parse(deadline.value) ||
      !expectedItems.some(({ kind }) => kind === 'confirmation')
    )
      return;
  } else if (confirmedAt !== undefined) return;
  return { kind: category, deadline: deadline.value, expectedItems };
}

/** Evaluate every decision against the same causal snapshot, without changing the trace. */
export function evaluateWhatIfTrigger(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  step: FlowStepTrace,
  trigger: WhatIfTrigger,
): WhatIfTriggerEvaluation {
  const rules = whatIfRulesForStep(graph, step.entityId);
  if (
    trigger.targetedRuleId !== undefined &&
    !rules.some(({ id }) => id === trigger.targetedRuleId)
  )
    throw new Error(
      'The trigger must target a decision on the current fulfillment request.',
    );
  const scenario = createWhatIfScenario(graph, steps, step, rules);
  const trial = scenario.apply(trigger.hypothesis);
  const structuralBreach = timeBreach(trigger, scenario.expectedItems, trial);
  const ruleOutcomes: WhatIfTriggerEvaluation['ruleOutcomes'][number][] = [];
  const unevaluatedRules = [];
  for (const rule of rules) {
    try {
      ruleOutcomes.push({
        ...trial.decide(rule),
        kind: rule.kind,
        label: rule.label,
        description: rule.description,
      });
    } catch (error) {
      if (!structuralBreach) throw error;
      unevaluatedRules.push({
        ruleId: rule.id,
        label: rule.label,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }
  const completionGap = trial.completionGap(ruleOutcomes);
  return {
    trigger,
    ruleOutcomes,
    ...(unevaluatedRules.length > 0 && { unevaluatedRules }),
    completionGap,
    structuralBreach,
    breached:
      !!structuralBreach ||
      !!completionGap ||
      ruleOutcomes.some(({ kind, result }) => kind === 'breach' && result),
  };
}
