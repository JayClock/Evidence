import {
  buildFmCheckReport,
  resolveStoryTraces,
  createModelSession,
  parseModelSourceFiles,
  serializeDomainModel,
} from '@evidence-poc/evidence-model-core';
import { evaluateRuleOnExample } from '@evidence-poc/evidence-cel';
import { computeFulfillmentLayout } from '@evidence-poc/evidence-canvas-interaction';
import { strictValidateDomainModel } from '@evidence-poc/evidence-schema';
import { renderDeliverables } from './renderDeliverables.js';
import { fullSpectrumModel } from '../tests/support/fullSpectrumModel.js';

describe('full-spectrum model lifecycle acceptance', () => {
  it('keeps schema, fmCheck, source tree roundtrip and all three causal scenes valid', () => {
    const model = fullSpectrumModel();
    expect(strictValidateDomainModel(model).issues).toEqual([]);
    const { report } = buildFmCheckReport({ model });
    expect(report).toMatchObject({
      valid: true,
      consistent: true,
      errors: [],
      humanConfirmation: 'not-asserted-by-machine',
    });
    const reparsed = parseModelSourceFiles(serializeDomainModel(model));
    expect(reparsed.issues).toEqual([]);
    expect(reparsed.document).toEqual(model);
    const flows = resolveStoryTraces(model);
    expect(flows.map((f) => f.flowId)).toEqual([
      'defect-escalation',
      'happy-path',
      'late-delivery',
    ]);
    for (const flow of flows) {
      const completed = new Set<string>();
      for (const [i, step] of flow.steps.entries()) {
        expect(step.sequence).toBe(i + 1);
        expect(step.basedOn.every((ref) => completed.has(ref))).toBe(true);
        completed.add(`${step.storyId}#${step.stepId}`);
      }
    }
    expect(
      flows.find((f) => f.flowId === 'happy-path')!.steps.at(-1)?.entityId,
    ).toBe('conf-escrow-release');
    expect(
      flows.find((f) => f.flowId === 'defect-escalation')!.steps.at(-1)
        ?.entityId,
    ).toBe('conf-escrow-freeze');
  });

  it('evaluates every CEL kind using actual scenario data and modeled capability parameters', () => {
    const model = fullSpectrumModel();
    for (const flow of resolveStoryTraces(model)) {
      const values = new Map(flow.steps.map((s) => [s.entityId, s.values]));
      expect(values.get('doc-procurement-contract')?.penalty_daily_rate).toBe(
        0.0005,
      );
      expect(values.get('doc-sgs-inspection-cert')?.iso_standard_code).toBe(
        'ISO-10218',
      );
      for (const rule of model.rules) {
        const bindings = Object.fromEntries(
          Object.entries(rule.bindings).flatMap(([alias, binding]) =>
            'ref' in binding && values.has(binding.ref)
              ? [[alias, values.get(binding.ref)]]
              : [],
          ),
        );
        if (Object.keys(bindings).length !== Object.keys(rule.bindings).length)
          continue;
        const result = evaluateRuleOnExample(model, rule, {
          bindings,
          asOf: flow.steps.at(-1)!.asOf,
        });
        if (rule.kind === 'derivation')
          expect(result).toEqual({ minorUnits: 100000, currency: 'CNY' });
        else if (rule.id === 'rule-breach-detection-overdue')
          expect(result).toBe(flow.flowId === 'late-delivery');
        else if (rule.id === 'rule-defect-escalation')
          expect(result).toBe(flow.flowId === 'defect-escalation');
        else expect(result, `${flow.flowId}/${rule.id}`).toBe(true);
      }
    }
  });

  it.each(['simplified', 'standard', 'expanded'] as const)(
    'projects every procurement entity, modeled relationship and signing party in %s mode',
    (mode) => {
      const model = fullSpectrumModel();
      const graph = createModelSession({ document: model }).getGraph();
      const layout = computeFulfillmentLayout(graph, mode);
      const entities = [
        ...layout.nodeById.keys(),
        ...layout.contextGroupById.keys(),
      ].sort();
      expect(entities).toHaveLength(35);
      expect(entities).toEqual(model.entities.map((e) => e.id).sort());
      const modeled = layout.edges.filter((e) => e.kind !== 'role_refs');
      expect(modeled).toHaveLength(31);
      expect(
        modeled
          .map((e) => [e.relationshipId, e.kind, e.sourceRef, e.targetRef])
          .sort(),
      ).toEqual(
        model.relationships
          .map((r) => [r.id, r.kind, r.sourceRef, r.targetRef])
          .sort(),
      );
      expect(layout.edges.filter((e) => e.kind === 'role_refs')).toHaveLength(
        4,
      );
      expect(layout.fulfillmentGroups).toHaveLength(5);
      expect(layout.timelines).toHaveLength(mode === 'simplified' ? 0 : 6);
    },
  );

  it('does not create history or lose selection when changing density, including undo and redo', () => {
    const session = createModelSession({ document: fullSpectrumModel() });
    session.select('req-equipment-delivery');
    const before = session.getDocument();
    for (const density of ['simplified', 'standard', 'expanded'] as const) {
      computeFulfillmentLayout(session.getGraph(), density);
      expect(session.canUndo()).toBe(false);
      expect(session.getDocument()).toBe(before);
      expect(session.getSelection().nodeId).toBe('req-equipment-delivery');
    }
    session.mutate((draft) => {
      draft.entities.find((e) => e.id === 'req-equipment-delivery')!.label =
        '经评审的交付窗口';
    });
    const changed = session.getDocument();
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(before);
    expect(session.redo()).toBe(true);
    expect(session.getDocument()).toEqual(changed);
    const layout = computeFulfillmentLayout(session.getGraph());
    expect(layout.nodeById.get('req-equipment-delivery')?.entity.label).toBe(
      '经评审的交付窗口',
    );
    expect(session.getSelection().nodeId).toBe('req-equipment-delivery');
  });

  it('exports a deterministic OpenAPI contract before and after laying out the journey', async () => {
    const model = fullSpectrumModel();
    const options = { openapi: true, tests: false };
    const before = await renderDeliverables(model, options);
    computeFulfillmentLayout(
      createModelSession({ document: model }).getGraph(),
    );
    const after = await renderDeliverables(model, options);
    expect(after).toEqual(before);
    expect(after.endpointCount).toBeGreaterThan(0);
    expect(Object.keys(after.files)).toContain('openapi.json');
  });
});
