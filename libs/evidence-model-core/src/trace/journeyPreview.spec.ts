import { parseModelSourceFiles } from '../adapters/modelSourceFiles.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import { previewJourneyStep } from './journeyPreview.js';
import { resolveStoryTraces } from './storyResolver.js';

const files = import.meta.glob<string>(
  '../../tests/fixtures/models/multi-context-procurement/.evidence/model/**/*.json',
  { eager: true, query: '?raw', import: 'default' },
);
const model = parseModelSourceFiles(
  Object.entries(files).map(([path, content]) => ({
    path: path.split('/.evidence/model/')[1]!,
    content,
  })),
).document;
const flows = resolveStoryTraces(model);
const preview = (flowId: string, entityId: string) => {
  const flow = flows.find((f) => f.flowId === flowId)!;
  return previewJourneyStep(
    model,
    flow,
    flow.steps.find((s) => s.entityId === entityId)!,
  );
};

describe('journey step preview', () => {
  it('does not choose the last seed for an ambiguous single binding', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const product = document.entities.find(
      ({ key }) => key === 'thing.product',
    )!;
    story.fixtures = [
      {
        id: 'initial',
        workObjectRef: product.id,
        values: { product_code: 'A' },
      },
      {
        id: 'delivery',
        workObjectRef: product.id,
        values: { product_code: 'B' },
      },
      {
        id: 'reserved',
        workObjectRef: product.id,
        dependsOn: ['delivery'],
        values: { product_code: 'C' },
      },
    ];
    document.stories.push(story);
    const rule = document.rules[0]!;
    rule.bindings = {
      latest: { ref: product.id },
      products: { ref: product.id, cardinality: 'many' },
    };
    rule.expression =
      'latest.product_code == "C" && products.map(p, p.product_code) == ["A", "B", "C"]';
    const [flow] = resolveStoryTraces(document);
    const result = previewJourneyStep(document, flow!, flow!.steps[0]!);
    expect(result.rules.map(({ id }) => id)).not.toContain(rule.id);
    delete rule.bindings.latest;
    rule.expression = 'products.map(p, p.product_code) == ["A", "B", "C"]';
    expect(
      previewJourneyStep(document, flow!, flow!.steps[0]!).rules,
    ).toContainEqual(expect.objectContaining({ id: rule.id, value: true }));
  });

  it('resolves an evidence-role binding only once its confirmation is visible', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories.push(story);
    const receipt = document.entities.find(
      ({ id }) => id === story.steps[2]!.workObjectRef,
    )!;
    const slot = {
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      id: '725983be-105c-51e0-980c-e11d031a471a',
      key: 'role.payment-receipt',
      name: 'Payment Receipt',
      label: '付款回执',
      contextRef: story.primaryContextRef,
      attributes: receipt.attributes,
    } as const;
    document.entities.push(slot);
    document.relationships.push({
      type: 'relationship',
      kind: 'plays_role',
      id: 'relation.confirmation-plays-receipt',
      sourceRef: receipt.id,
      targetRef: slot.id,
      label: '履行付款回执角色',
    });
    const rule = document.rules[0]!;
    rule.kind = 'breach';
    rule.bindings = {
      receipt: { ref: slot.id },
      now: { type: 'timestamp' },
    };
    rule.expression =
      'receipt.paid_minor_units == 200 && receipt.confirmed_at == now';

    const [flow] = resolveStoryTraces(document);
    const early = previewJourneyStep(document, flow!, flow!.steps[1]!);
    expect(early.rules.map(({ id }) => id)).not.toContain(rule.id);
    const result = previewJourneyStep(document, flow!, flow!.steps[2]!);
    expect(result.rules).toContainEqual(
      expect.objectContaining({ id: rule.id, value: true }),
    );
    expect(result.triggeredRuleIds).toEqual([rule.id]);
    expect(result.flowKind).toBe('breach_compensation');
  });

  it('replays every golden step without CEL errors or changing model facts', () => {
    const before = JSON.stringify(model);
    expect(flows.map((f) => f.flowId)).toEqual([
      'defect-escalation',
      'defect-escalation-ctx-main-procurement',
      'escrow-release',
      'escrow-signing',
      'happy-path',
      'late-delivery',
      'late-delivery-ctx-main-procurement',
      'procurement-signing',
      'procurement-signing-ctx-sourcing',
    ]);
    for (const flow of flows)
      for (const step of flow.steps) {
        const result = previewJourneyStep(model, flow, step);
        expect(
          result.rules.filter((r) => r.error),
          `${flow.flowId}/${step.entityId}`,
        ).toEqual([]);
        if (flow.flowId === 'happy-path')
          expect(result.flowKind).toBe('primary');
      }
    expect(JSON.stringify(model)).toBe(before);
  });

  it('does not activate a branch or consume future examples before a breach occurs', () => {
    for (const flowId of ['happy-path', 'late-delivery', 'defect-escalation']) {
      expect(
        preview(flowId, '2944bc31-69c7-5e85-bad5-f7a00bdf3ba9').flowKind,
      ).toBe('primary');
      const early = preview(flowId, '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d');
      expect(early.triggeredRuleIds).toEqual([]);
      expect(
        early.rules.some((r) => r.id === 'rule-breach-detection-overdue'),
      ).toBe(false);
    }
    expect(
      preview('happy-path', '51f1ebfe-e665-56b2-8099-f86eaa23bf53').flowKind,
    ).toBe('primary');
  });

  it('detects overdue delivery, activates compensation and derives the modeled penalty', () => {
    const detection = preview(
      'late-delivery',
      '51f1ebfe-e665-56b2-8099-f86eaa23bf53',
    );
    expect(detection.flowKind).toBe('escalation');
    expect(detection.triggeredRuleIds).toContain(
      'rule-breach-detection-overdue',
    );
    const claim = preview(
      'late-delivery',
      'e0525193-1cd8-5e45-bb4b-2e1ccd5814c5',
    );
    expect(
      claim.rules.find((r) => r.id === 'rule-derive-penalty-amount')?.value,
    ).toEqual({ minorUnits: 100000, currency: 'CNY' });
    expect(
      preview('late-delivery', '771bdaaa-13ed-5bf4-bad4-5e4f05a713db').flowKind,
    ).toBe('primary');
  });

  it('upgrades a failed inspection to an independent escrow freeze', () => {
    const inspection = preview(
      'defect-escalation',
      '58e3b3d7-1505-556a-b5f1-fd1b86e5d899',
    );
    expect(inspection.flowKind).toBe('breach_compensation');
    expect(inspection.triggeredRuleIds).toContain('rule-defect-escalation');
    const freeze = preview(
      'defect-escalation',
      '32b3582c-a7d1-550b-9161-da2a03f4647a',
    );
    expect(freeze.flowKind).toBe('primary');
  });

  it('surfaces invalid CEL input instead of treating it as a passed check or a detected breach', () => {
    const flow = structuredClone(
      flows.find((f) => f.flowId === 'late-delivery')!,
    );
    const step = flow.steps.find(
      (s) => s.entityId === '51f1ebfe-e665-56b2-8099-f86eaa23bf53',
    )!;
    const invalid = {
      ...step,
      values: { ...step.values, confirmed_at: 'not-a-time' },
    };
    const result = previewJourneyStep(
      model,
      { ...flow, steps: flow.steps.map((s) => (s === step ? invalid : s)) },
      invalid,
    );
    expect(
      result.rules.find((r) => r.id === 'rule-breach-detection-overdue')?.error,
    ).toContain('timestamp');
    expect(result.triggeredRuleIds).toEqual([]);
  });
});
