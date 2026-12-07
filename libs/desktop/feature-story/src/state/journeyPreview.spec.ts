import {
  resolveStoryTraces,
  parseModelSourceFiles,
} from '@evidence-poc/evidence-model-core';
import { previewJourneyStep } from './journeyPreview';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';

const files = import.meta.glob<string>(
  '../../../../evidence-model-core/tests/fixtures/models/multi-context-procurement/.evidence/model/**/*.json',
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
  it('binds the latest inventory and all established inventories from domain seeds', () => {
    const document = createDesktopStoryFixture({ withFixture: true });
    const story = document.stories[0]!;
    const inventory = story.fixtures![0]!;
    story.fixtures!.push(
      { ...inventory, id: 'delivery', values: { name: '交付库存' } },
      {
        ...inventory,
        id: 'reserved',
        dependsOn: ['delivery'],
        values: { name: '预留库存' },
      },
    );
    const rule = document.rules[0]!;
    rule.bindings = {
      latest: { ref: inventory.workObjectRef },
      inventories: { ref: inventory.workObjectRef, cardinality: 'many' },
    };
    rule.expression =
      'latest.name == "预留库存" && size(inventories) == 3 && inventories[0].name == "设备库存"';
    const [flow] = resolveStoryTraces(document);
    const result = previewJourneyStep(document, flow!, flow!.steps[0]!);
    expect(result.rules).toContainEqual(
      expect.objectContaining({ id: rule.id, value: true }),
    );
  });

  it('replays every golden step without CEL errors or changing model facts', () => {
    const before = JSON.stringify(model);
    expect(flows.map((f) => f.flowId)).toEqual([
      'defect-escalation',
      'escrow-release',
      'escrow-signing',
      'happy-path',
      'late-delivery',
      'procurement-signing',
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
    expect(detection.flowKind).toBe('breach_compensation');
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
    expect(inspection.flowKind).toBe('escalation');
    expect(inspection.triggeredRuleIds).toContain('rule-defect-escalation');
    const freeze = preview(
      'defect-escalation',
      '32b3582c-a7d1-550b-9161-da2a03f4647a',
    );
    expect(freeze.flowKind).toBe('escalation');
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
