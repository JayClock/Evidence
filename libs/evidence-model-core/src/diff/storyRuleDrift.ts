import { jsonValuesEqual } from '@evidence-poc/evidence-cel';
import {
  canonicalStepRef,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  evaluateScenario,
  type ScenarioEvaluation,
} from '../scenario/scenarioStudio.js';

/** Compare actual derivation results with authored expectations, including inherited inputs. */
export function derivationDiagnostics(model: DomainModelDocument) {
  const targets = new Map(
    model.rules.flatMap((rule) =>
      rule.kind === 'derivation' && rule.target
        ? [[rule.id, rule.target] as const]
        : [],
    ),
  );
  const entities = new Set(
    [...targets.values()].map((target) => target.entityRef),
  );
  return model.stories.flatMap((story) => {
    if (!story.steps.some((step) => entities.has(step.workObjectRef)))
      return [];
    let evaluations: readonly ScenarioEvaluation[];
    try {
      evaluations = evaluateScenario(model, story.id);
    } catch {
      // Incomplete drafts can have a missing work object or fork. Strict validation locates it.
      return [];
    }
    const steps = new Map(
      story.steps.map((step) => [canonicalStepRef(story.id, step.id), step]),
    );
    return evaluations.flatMap((evaluation) => {
      const step = steps.get(evaluation.ref);
      if (!step) return [];
      return evaluation.rules.flatMap((result) => {
        const target = targets.get(result.ruleRef);
        if (!target) return [];
        const name = target.attribute;
        const expected = [
          step.values[name],
          step.expect?.[`$.${name}`],
          step.expect?.[`$[${JSON.stringify(name)}]`],
        ];
        if (
          !result.error &&
          expected.every(
            (value) =>
              value === undefined || jsonValuesEqual(value, result.value),
          )
        )
          return [];
        const summary = result.error
          ? `无法计算派生字段 ${name}（${result.ruleRef}）：${result.error}`
          : `字段 ${name} 的故事预期与规则 ${result.ruleRef} 的计算结果 ${JSON.stringify(result.value)} 不一致。`;
        return [
          {
            story,
            stepId: step.id,
            reason: 'rule_or_schema_invalid' as const,
            summary,
            key: JSON.stringify([
              evaluation.ref,
              result.ruleRef,
              name,
              result.error ?? 'mismatch',
            ]),
          },
        ];
      });
    });
  });
}
