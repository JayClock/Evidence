import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';
import {
  createDomainGraph,
  inspectModelHealth,
} from '@evidence-poc/evidence-model-core';
import { expect, it } from 'vitest';
import { runNativeNegativeCoverage } from './nativeNegativeCoverage.js';

it.each(['precondition', 'eligibility', 'invariant'] as const)(
  'reports a missing %s rejection as an informational finding',
  (kind) => {
    const model = createProcurementModel();
    const story = createPaymentStory();
    model.stories.push(story);
    const [, request] = story.steps;
    const id = 'rule.example-guard';
    model.rules.push({
      ...model.rules[0]!,
      id,
      kind,
      bindings: {},
      expression: 'false',
      trigger: {
        subjectRef: request!.workObjectRef,
        event: kind === 'invariant' ? 'on_emit' : 'before_emit',
      },
    });
    expect(runNativeNegativeCoverage(model)).toMatchObject([
      {
        severity: 'info',
        code: 'NEGATIVE_GUARD_UNCOVERED',
        targetNodeId: request!.workObjectRef,
        title: `规则「${model.rules.at(-1)!.label}」缺少拒收反例`,
        message:
          '可在规则的 counterexamples 中引用一条正向步骤，验证触发该规则时的拒收结果。',
        suggestion: '补充规则反例',
        negativeCoverage: { ruleRef: id },
      },
    ]);
    const health = inspectModelHealth(createDomainGraph(model));
    expect(health.issues).toContainEqual(
      expect.objectContaining({
        id: `negative_guard_uncovered:${id}`,
        severity: 'notice',
      }),
    );
    model.rules.at(-1)!.counterexamples = [
      {
        id: 'example',
        title: '拒收反例',
        storyId: story.id,
        atStepId: request!.id,
        expectedStatus: 422,
      },
    ];
    expect(runNativeNegativeCoverage(model)).toEqual([]);
    expect(
      inspectModelHealth(createDomainGraph(model)).issues,
    ).not.toContainEqual(
      expect.objectContaining({ id: `negative_guard_uncovered:${id}` }),
    );
  },
);
