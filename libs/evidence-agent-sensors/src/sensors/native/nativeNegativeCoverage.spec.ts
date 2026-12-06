import {
  createCapabilityModel,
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
    const [sign, request] = story.steps;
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
          '尚未在业务故事中演练触发该规则被拒的场景，建议补充一条反例验证拒收结果。',
        suggestion: '补充反例场景',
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
    sign!.expectedStatus = 409;
    expect(runNativeNegativeCoverage(model)).toHaveLength(1);
    request!.expectedStatus = 422;
    expect(runNativeNegativeCoverage(model)).toEqual([]);
    expect(
      inspectModelHealth(createDomainGraph(model)).issues,
    ).not.toContainEqual(
      expect.objectContaining({ id: `negative_guard_uncovered:${id}` }),
    );
  },
);

it.each(['negative', 'breach_branch'] as const)(
  'recognizes an overdue request covered by a %s story',
  (kind) => {
    const model = createProcurementModel();
    const story = createPaymentStory();
    model.stories.push(story);
    const [, request, receipt] = story.steps;
    const id = 'rule.payment-expired';
    model.rules.push({
      ...model.rules[0]!,
      id,
      kind: 'breach',
      trigger: { event: 'on_deadline', subjectRef: request!.workObjectRef },
    });
    expect(runNativeNegativeCoverage(model)).toMatchObject([
      {
        severity: 'info',
        code: 'NEGATIVE_DEADLINE_UNCOVERED',
        targetNodeId: request!.workObjectRef,
        title: expect.stringContaining('超时后尚未明确处理方式'),
        message:
          '尚未记录超期后是直接拒收还是转入违约处置，可在异常探问中补充对应场景。',
        suggestion: '去异常探问补充',
      },
    ]);
    const branch = {
      ...story,
      id: 'payment-expired',
      kind,
      forkedFrom: { storyId: story.id, stepId: request!.id },
      steps: [
        {
          ...receipt!,
          asOf: '2026-01-01T02:00:00Z',
          expectedStatus: kind === 'negative' ? 409 : 201,
          basedOn: ['payment#request'],
        },
      ],
    };
    model.stories.push(branch);
    expect(runNativeNegativeCoverage(model)).toEqual([]);

    if (kind === 'negative') {
      branch.steps[0]!.basedOn = ['payment#sign'];
      expect(runNativeNegativeCoverage(model)).toHaveLength(1);
      branch.steps[0]!.basedOn = ['payment#request'];
      branch.steps[0]!.asOf = '2026-01-01T00:30:00Z';
    } else {
      branch.forkedFrom.stepId = 'sign';
    }
    expect(runNativeNegativeCoverage(model)).toHaveLength(1);
  },
);

it('matches capability rejection coverage by role, operation and error code', () => {
  const model = createCapabilityModel();
  const story = createPaymentStory();
  const role = model.entities.find(({ key }) => key === 'role.pricing')!;
  model.stories.push({ ...story, kind: 'negative', steps: [story.steps[0]!] });
  const check = () => runNativeNegativeCoverage(model);
  expect(check()).toHaveLength(3);
  const expected = check().find(({ title }) =>
    title?.includes('PRICE_EXPIRED'),
  )!;
  expect(expected).toMatchObject({
    severity: 'info',
    code: 'NEGATIVE_CAPABILITY_UNCOVERED',
    targetNodeId: role.id,
    title: '未演练外部调用失败：PRICE_EXPIRED',
    message:
      '该能力错误尚未在业务故事中验证，建议补充失败场景确认拒收与重试表现。',
    suggestion: 'AI 起草失败场景',
    negativeCoverage: { capabilityOperation: 'assess' },
  });
  Object.assign(story.steps[0]!, {
    expectedStatus: 409,
    expect: {
      capabilityError: {
        roleKey: role.key,
        operation: 'other',
        errorCode: 'PRICE_EXPIRED',
      },
    },
  });
  expect(check()).toContainEqual(expected);
  story.steps[0]!.expect!.capabilityError!.operation = 'assess';
  expect(check()).not.toContainEqual(expected);
  expect(check()).toHaveLength(2);
});
