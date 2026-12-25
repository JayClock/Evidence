import { expect, it } from 'vitest';
import {
  createDesktopStoryFixture,
  storyFlow,
  storySnapshot,
} from '@evidence/desktop-testing/story';
import {
  alignStoryVariations,
  parseModelSourceFiles,
  projectModelStories,
  type DocumentCardField,
  type StoryScene,
  projectVariationComparison,
} from '@evidence/model-core';
import { projectBusinessVariationComparison } from './variationComparison';

const document = createDesktopStoryFixture();
const baseFlow = storyFlow('base');
const variantFlow = storyFlow('variant');
const scene = (flow: ReturnType<typeof storyFlow>) =>
  ({
    ...storySnapshot([flow]).projection.scenes[0]!,
    stepRef: flow.steps[0]!.ref,
    engineeringXRay: { inputs: [], derived: [], rules: [] },
  }) satisfies StoryScene;
const base = scene(baseFlow);
const variant = scene(variantFlow);
const field = (
  name: string,
  value: string,
  rawValue: unknown,
  details?: Partial<DocumentCardField>,
): DocumentCardField => ({
  name,
  label: name,
  value,
  rawValue,
  origin: 'submitted',
  ...details,
});
const route = {
  id: 'sign',
  operationId: 'signOrder',
  method: 'POST' as const,
  path: '/sign',
};
const bindings = [
  { flowId: baseFlow.flowId, stepRef: base.stepRef, route },
  { flowId: variantFlow.flowId, stepRef: variant.stepRef, route },
];
const project = (
  left: StoryScene,
  right: StoryScene,
  currentBindings = bindings,
) =>
  projectVariationComparison({
    rows: [{ kind: 'shared_core', base: left, variant: right }],
    baseFlow,
    variantFlow,
    document,
    bindings: currentBindings,
  })[0]!;

it('pairs fields by credential and name, moves a changed source once, and distinguishes value and example states', () => {
  const entity = document.entities.find(
    ({ id }) => id === base.activity.workObject.entityId,
  )!;
  const model = {
    ...document,
    entities: document.entities.map((item) =>
      item === entity
        ? {
            ...item,
            attributes: [
              ...(entity.attributes ?? []),
              {
                name: 'unsampled',
                label: '待补示例字段',
                meaning: '示例',
                valueType: 'string' as const,
                required: false,
              },
            ],
          }
        : item,
    ),
  };
  const left = {
    ...base,
    documentCard: {
      ...base.documentCard,
      submittedFields: [
        field('amount', '0', 0, { unit: '件' }),
        field('moved', '¥15.00', 1500),
        field('legacy', '原始格式', undefined),
        field('oneSided', '仅左侧', '仅左侧'),
        field('unsampled', '例值', '例值'),
      ],
    },
  };
  const right = {
    ...variant,
    documentCard: {
      ...variant.documentCard,
      submittedFields: [
        field('amount', '空值（null）', null, { unit: '箱' }),
        field('legacy', '新显示', undefined),
        field('rightOnly', '', ''),
      ],
      systemFields: [field('moved', '¥15.00', 1500, { origin: 'derived' })],
    },
  };
  const [row] = projectVariationComparison({
    rows: [{ kind: 'shared_core', base: left, variant: right }],
    baseFlow,
    variantFlow,
    document: model,
    bindings,
  });
  expect(row).toMatchObject({
    kind: 'shared_core',
    classification: 'changed',
  });
  expect(
    row!.fields.map(({ label, differences }) => [label, differences]),
  ).toEqual([
    ['amount', ['value', 'unit']],
    ['moved', ['origin']],
    ['legacy', ['display']],
    ['oneSided', ['presence']],
    ['unsampled', ['example']],
    ['rightOnly', ['presence']],
  ]);
  expect(row!.fields.filter(({ group }) => group === 'system')).toHaveLength(1);
  expect(row!.fields.at(-1)?.variant?.field?.rawValue).toBe('');
  expect(row!.fields[3]?.variant?.status).toBe('missing');
  expect(row!.fields[4]?.variant?.status).toBe('unprovided');
});

it('classifies the same agreement despite different observed cents, dates, or reference values', () => {
  const withExample = (item: StoryScene, amount: number, ref: string) => ({
    ...item,
    expectation: {
      assignedToRoleLabel: '付款方',
      expectedWorkObject: '回执',
      isControlGap: false,
      deadlineNotice: ref,
    },
    documentCard: {
      ...item.documentCard,
      submittedFields: [
        field('amount', String(amount), amount),
        field('receipt', '《订单》', ref, { isReference: true as const }),
      ],
    },
  });
  const row = project(
    withExample(base, 4500, 'base#sign'),
    withExample(variant, 15000, 'variant#sign'),
  );
  expect(row.classification).toBe('shared');
  expect(row.fields[0]).toMatchObject({
    differences: ['value'],
    base: { field: { rawValue: 4500 } },
    variant: { field: { rawValue: 15000 } },
  });
  expect(row.fields[1]?.differences).toContain('reference');
});

it('matches rule contents by reference, distinguishes operation bindings, and keeps uncertain rows separate', () => {
  const withRule = (item: StoryScene, expression: string) => ({
    ...item,
    engineeringXRay: {
      ...item.engineeringXRay!,
      rules: [
        {
          id: 'rule.price',
          kind: 'invariant' as const,
          expression,
          label: '金额校验',
          description: '核对金额',
        },
      ],
    },
  });
  expect(project(base, variant, []).classification).toBe('unverified');
  expect(
    project(base, { ...variant, engineeringXRay: undefined }).classification,
  ).toBe('unverified');
  expect(
    project(withRule(base, 'amount > 0'), withRule(variant, 'amount >= 0'), []),
  ).toMatchObject({
    classification: 'changed',
    reasons: expect.arrayContaining(['rules']),
  });
  expect(
    project(base, variant, [
      bindings[0]!,
      { ...bindings[1]!, route: { ...route, operationId: 'acceptQuote' } },
    ]),
  ).toMatchObject({ classification: 'changed', reasons: ['operation'] });
});

it('keeps the alignment order and exact journey instance references with a missing side', () => {
  const first = { ...base, stepRef: 'journey/a#step-1' };
  const second = { ...base, stepRef: 'journey/b#step-1' };
  const journey = {
    ...baseFlow,
    journey: true as const,
    steps: [first, second].map((item) => ({
      ...baseFlow.steps[0]!,
      ref: item.stepRef,
    })),
  };
  const projection = storySnapshot().projection;
  const aligned = alignStoryVariations(
    { ...projection, scenes: [first, second] },
    { ...projection, scenes: [variant] },
  );
  const rows = projectVariationComparison({
    rows: aligned,
    baseFlow: journey,
    variantFlow,
    document,
    bindings: [],
  });
  expect(rows.map(({ base }) => base?.target?.stepRef).filter(Boolean)).toEqual(
    [first.stepRef, second.stepRef],
  );
  expect(new Set(rows.map(({ key }) => key)).size).toBe(3);
  expect(rows.every(({ classification }) => classification === 'single')).toBe(
    true,
  );
  expect(rows.find(({ base }) => !base)?.variant?.target?.flowId).toBe(
    variantFlow.flowId,
  );
  expect(rows.find(({ variant }) => !variant)?.key).toBe(
    JSON.stringify(['base', 'variant', first.stepRef, null]),
  );
});

it('allows step navigation but never picks among duplicate or outdated field values', () => {
  const amount = field('amount', '50', 50);
  const withFields = (item: StoryScene, fields: DocumentCardField[]) => ({
    ...item,
    documentCard: { ...item.documentCard, submittedFields: fields },
  });
  const [row] = projectVariationComparison({
    rows: [
      {
        kind: 'shared_core',
        base: withFields(base, [amount, amount]),
        variant: withFields(variant, [amount]),
      },
    ],
    baseFlow: {
      ...baseFlow,
      steps: [{ ...baseFlow.steps[0]!, values: { amount: 50 } }],
    },
    variantFlow: {
      ...variantFlow,
      steps: [{ ...variantFlow.steps[0]!, values: { amount: 30 } }],
    },
    document,
    bindings,
  });
  expect(row?.base?.target).toMatchObject({ stepRef: base.stepRef });
  expect(row?.variant?.target).toMatchObject({ stepRef: variant.stepRef });
  expect(row?.fields).toMatchObject([
    { base: { canVisit: false }, variant: { canVisit: false } },
  ]);
});

it('preserves the real procurement examples and the source of every amount', () => {
  const source = import.meta.glob<string>(
    '../../../../evidence-model-core/tests/fixtures/regression/commodity-rfp/.evidence/model/**/*.json',
    { eager: true, query: '?raw', import: 'default' },
  );
  expect(Object.keys(source).length).toBeGreaterThan(0);
  const { document, issues } = parseModelSourceFiles(
    Object.entries(source).map(([path, content]) => ({
      path: path.split('/.evidence/model/')[1]!,
      content,
    })),
  );
  expect(issues).toEqual([]);
  const direct = projectModelStories(document, {
    targetFlowId: 'direct-order',
  }).selected!;
  const quoted = projectModelStories(document, {
    targetFlowId: 'order-from-quotation',
  }).selected!;
  const rows = projectBusinessVariationComparison({
    base: direct.projection,
    variant: quoted.projection,
    baseFlow: direct.flow,
    variantFlow: quoted.flow,
    document,
    bindings: [],
  });
  expect(rows).toHaveLength(7);
  const signing = rows.find(
    ({ base }) => base?.target?.stepRef === 'direct-order#sign',
  )!;
  expect(signing).toMatchObject({
    hasDifferences: true,
    roleChanged: true,
    credentialChanged: false,
    sourceChanged: true,
    variant: { target: { stepRef: 'order-from-quotation#sign' } },
  });
  expect(signing.variant?.sources).toEqual([
    expect.objectContaining({
      flowId: 'order-from-quotation',
      stepRef: 'order-from-quotation-procurement-negotiation#quote',
    }),
  ]);
  expect(signing.fields.find(({ name }) => name === 'quantity')).toMatchObject({
    differences: ['value'],
    base: { canVisit: true, field: { rawValue: 3 } },
    variant: { canVisit: true, field: { rawValue: 12 } },
  });
  expect(
    signing.fields.find(({ name }) => name === 'unit_price_minor'),
  ).toMatchObject({
    base: { field: { value: expect.stringMatching(/15\.00/) } },
    variant: { field: { value: expect.stringMatching(/12\.50/) } },
  });
  const payment = rows.find(
    ({ base, variant }) =>
      base?.target?.stepRef === 'direct-order#pay' &&
      variant?.target?.stepRef === 'order-from-quotation#pay',
  )!;
  expect(
    payment.fields.find(({ name }) => name === 'paid_minor'),
  ).toMatchObject({
    differences: ['value'],
    base: {
      field: { rawValue: 4500 },
      sources: [
        { stepRef: 'direct-order#sign', fieldName: 'total_amount_minor' },
      ],
      rule: { id: 'rule.payment-total' },
    },
    variant: {
      field: { rawValue: 15000 },
      sources: [
        {
          stepRef: 'order-from-quotation#sign',
          fieldName: 'total_amount_minor',
        },
      ],
      rule: { id: 'rule.payment-total' },
    },
  });
  expect(payment.reasons).toEqual([]);
});

it('aligns a changed credential only when its unique authored purpose matches within the business context', () => {
  const projection = storySnapshot().projection;
  const otherCredential = {
    ...variant,
    activity: {
      ...variant.activity,
      workObject: {
        ...variant.activity.workObject,
        entityId: 'other-credential',
      },
    },
    documentCard: { ...variant.documentCard, statusLabel: '已拒绝' },
  };
  const compare = (variantScene: StoryScene, context: string) =>
    projectBusinessVariationComparison({
      base: { ...projection, scenes: [base] },
      variant: { ...projection, scenes: [variantScene] },
      baseFlow: {
        ...baseFlow,
        steps: baseFlow.steps.map((step) => ({
          ...step,
          contextRef: 'procurement',
        })),
      },
      variantFlow: {
        ...variantFlow,
        steps: variantFlow.steps.map((step) => ({
          ...step,
          contextRef: context,
        })),
      },
      document,
      bindings,
    });
  const [row] = compare(otherCredential, 'procurement');
  expect(row).toMatchObject({
    hasDifferences: true,
    credentialChanged: true,
    resultChanged: true,
    base: expect.anything(),
    variant: expect.anything(),
  });
  expect(compare(otherCredential, 'unrelated').map(({ kind }) => kind)).toEqual(
    ['variation_fork', 'variation_fork'],
  );
});
