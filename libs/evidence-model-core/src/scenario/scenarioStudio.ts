import {
  isCreatableDomainParticipant,
  isStoryWorkObject,
  type DomainModelDocument,
  type EntityAST,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import {
  resolveStoryFixtures,
  resolveStorySteps,
} from '../trace/storyResolver.js';
import {
  evaluateRuleOnExample,
  validateTypedValue,
  jsonValuesEqual,
} from '@evidence-poc/evidence-cel';

export interface ScenarioEvaluation {
  ref: string;
  values: Record<string, unknown>;
  rules: { ruleRef: string; label: string; value?: unknown; error?: string }[];
  gaps: string[];
}

function inputGaps(
  entity: EntityAST,
  values: Record<string, unknown>,
  required: boolean,
): string[] {
  const gaps: string[] = [];
  for (const attribute of entity.attributes ?? []) {
    if (attribute.derivedByRuleRef) continue;
    if (!Object.hasOwn(values, attribute.name)) {
      if (attribute.required && required)
        gaps.push(`尚未输入【${entity.label}.${attribute.label}】。`);
    } else {
      const problem = validateTypedValue(
        values[attribute.name],
        attribute.valueType ?? 'dynamic',
      );
      if (problem) gaps.push(`【${attribute.label}】：${problem}`);
    }
  }
  return gaps;
}

/** Allocate a local form step. The session validates its completed fields before committing. */
export function createScenarioStepDraft(
  steps: readonly StoryStepAST[],
  workObjectRef: string,
  actorRef: string,
): StoryStepAST {
  let serial = steps.length + 1;
  while (steps.some(({ id }) => id === `step-${serial}`)) serial++;
  return {
    id: `step-${serial}`,
    sequence: (steps.at(-1)?.sequence ?? 0) + 1,
    actorRef,
    workObjectRef,
    activity: '记录',
    asOf: '',
    values: {},
    basedOn: [],
  };
}

/** Local oracle only, not a workflow executor or proof of HTTP acceptance. */
export const evaluateScenario = (
  model: DomainModelDocument,
  flowId: string,
): readonly ScenarioEvaluation[] => {
  if (!model.stories.some((story) => story.id === flowId)) return [];
  const steps = resolveStorySteps(model, flowId);
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const facts = new Map<
    string,
    { entityRef: string; values: Record<string, unknown> }
  >();
  const ancestors = new Map<string, Set<string>>();
  const recordDependencies = (
    ref: string,
    dependencies: readonly string[],
    pathParameters: StoryStepAST['pathParameters'],
  ) => {
    const deps = new Set<string>();
    for (const key of [
      ...dependencies,
      ...Object.values(pathParameters ?? {}).map((source) => source.stepRef),
    ]) {
      deps.add(key);
      for (const ancestor of ancestors.get(key) ?? []) deps.add(ancestor);
    }
    ancestors.set(ref, deps);
    return deps;
  };
  const fixtureGaps: string[] = [];
  for (const fixture of resolveStoryFixtures(model, flowId)) {
    const { ref, workObjectRef, values, dependsOn, pathParameters } = fixture;
    const entity = entities.get(workObjectRef);
    if (!isCreatableDomainParticipant(entity, entities))
      throw new Error(`Unknown fixture work object at '${ref}'`);
    const deps = recordDependencies(ref, dependsOn, pathParameters);
    const gaps = inputGaps(entity, values, true);
    const missing = [...deps].filter((dependency) => !facts.has(dependency));
    if (missing.length) gaps.push(`缺少前置用例 ${missing.join('、')}。`);
    if (gaps.length)
      fixtureGaps.push(...gaps.map((gap) => `领域前提 ${ref}：${gap}`));
    else facts.set(ref, { entityRef: entity.id, values });
  }
  const results: ScenarioEvaluation[] = [];
  for (const step of steps) {
    const ref = step.ref;
    const entity = entities.get(step.workObjectRef);
    if (!isStoryWorkObject(entity))
      throw new Error(`Unknown work object at '${ref}'`);
    const negative = (step.expectedStatus ?? 201) >= 400;
    const deps = recordDependencies(ref, step.basedOn, step.pathParameters);
    const values = structuredClone(step.values);
    const result: ScenarioEvaluation = { ref, values, rules: [], gaps: [] };
    const derived = model.rules.filter(
      (r) => r.kind === 'derivation' && r.target?.entityRef === entity.id,
    );
    // Never feed an expected answer back into its derivation.
    for (const rule of derived)
      if (rule.target) delete values[rule.target.attribute];
    result.gaps.push(...inputGaps(entity, values, !negative));
    const inputIncomplete = result.gaps.length > 0;
    const evaluate = (rule: DomainModelDocument['rules'][number]) => {
      const bindings: Record<string, unknown> = {};
      for (const [alias, binding] of Object.entries(rule.bindings)) {
        if ('type' in binding) continue;
        const sources =
          binding.ref === entity.id
            ? [values]
            : [...deps].flatMap((d) => {
                const fact = facts.get(d);
                return fact?.entityRef === binding.ref ? [fact.values] : [];
              });
        if (binding.cardinality === 'many') bindings[alias] = sources;
        else {
          if (sources.length !== 1)
            throw new Error(
              `【${entities.get(binding.ref)?.label ?? binding.ref}】需要一个明确的前置用例，当前为 ${sources.length} 个。`,
            );
          bindings[alias] = sources[0];
        }
      }
      return evaluateRuleOnExample(model, rule, { bindings, asOf: step.asOf });
    };
    if (!negative) {
      let pending = [...derived];
      while (pending.length) {
        const remaining: typeof pending = [];
        for (const rule of pending) {
          if (!rule.target) continue;
          try {
            const value = evaluate(rule);
            values[rule.target.attribute] = value;
            result.rules.push({ ruleRef: rule.id, label: rule.label, value });
            const expected = step.values[rule.target.attribute];
            if (expected !== undefined && !jsonValuesEqual(expected, value))
              result.gaps.push(`【${rule.label}】计算值与填写的预期值不一致。`);
          } catch {
            remaining.push(rule);
          }
        }
        if (remaining.length === pending.length) {
          for (const rule of remaining)
            try {
              evaluate(rule);
            } catch (error) {
              result.rules.push({
                ruleRef: rule.id,
                label: rule.label,
                error: error instanceof Error ? error.message : String(error),
              });
            }
          break;
        }
        pending = remaining;
      }
      for (const rule of model.rules.filter(
        (r) =>
          r.contextRef === entity.contextRef &&
          r.kind !== 'derivation' &&
          Object.values(r.bindings).some(
            (b) => 'ref' in b && b.ref === entity.id,
          ),
      )) {
        try {
          result.rules.push({
            ruleRef: rule.id,
            label: rule.label,
            value: evaluate(rule),
          });
        } catch (error) {
          result.rules.push({
            ruleRef: rule.id,
            label: rule.label,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      const derivationFailed = result.rules.some(
        (r) => r.error && derived.some((d) => d.id === r.ruleRef),
      );
      if (!inputIncomplete && !derivationFailed)
        facts.set(ref, { entityRef: entity.id, values });
    } else
      result.gaps.push(
        '负向请求不会形成后续凭证；HTTP 拒绝结果需运行后端验收。',
      );
    results.push(result);
  }
  results[0]?.gaps.unshift(...fixtureGaps);
  return results;
};
