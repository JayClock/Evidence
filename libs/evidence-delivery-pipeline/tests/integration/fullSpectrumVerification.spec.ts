import {
  buildFmCheckReport,
  resolveStoryTraces,
  parseModelSourceFiles,
  serializeDomainModel,
} from '@evidence/model-core';
import { createModelSession, primaryNodeIdOf } from '@evidence/model-session';
import { evaluateRuleOnExample } from '@evidence/cel';
import { computeFulfillmentLayout } from '@evidence/canvas-interaction';
import { strictValidateDomainModel } from '@evidence/schema';
import { renderDeliverables } from '../../src/index.js';
import { fullSpectrumModel } from '../support/fullSpectrumModel.js';

describe('full-spectrum model lifecycle acceptance', () => {
  it('keeps schema, fmCheck, source tree roundtrip and all causal stories valid', () => {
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
      'defect-escalation-ctx-main-procurement',
      'escrow-release',
      'escrow-signing',
      'happy-path',
      'late-delivery',
      'late-delivery-ctx-main-procurement',
      'procurement-signing',
      'procurement-signing-ctx-sourcing',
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
      flows.find((f) => f.flowId === 'escrow-release')!.steps.at(-1)?.entityId,
    ).toBe('771bdaaa-13ed-5bf4-bad4-5e4f05a713db');
    expect(
      flows.find((f) => f.flowId === 'defect-escalation')!.steps.at(-1)
        ?.entityId,
    ).toBe('c692afc5-959d-54f3-abb7-4fbbce248213');
  });

  it('evaluates every CEL kind using actual scenario data and modeled capability parameters', () => {
    const model = fullSpectrumModel();
    const scenarioIds = new Set([
      'defect-escalation',
      'escrow-release',
      'escrow-signing',
      'happy-path',
      'late-delivery',
      'procurement-signing',
    ]);
    const scenarios = resolveStoryTraces(model).filter(({ flowId }) =>
      scenarioIds.has(flowId),
    );
    for (const flow of scenarios) {
      const values = new Map(flow.steps.map((s) => [s.entityId, s.values]));
      expect(
        values.get('c3745721-6290-50f0-9f79-e429d096c364')?.penalty_daily_rate,
      ).toBe(0.0005);
      if (
        [
          'happy-path',
          'escrow-release',
          'late-delivery',
          'defect-escalation',
        ].includes(flow.flowId)
      )
        expect(
          values.get('58e3b3d7-1505-556a-b5f1-fd1b86e5d899')?.iso_standard_code,
        ).toBe('ISO-10218');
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
          asOf: flow.steps.at(-1)!.asOf!,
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

  it('projects every procurement entity, modeled relationship and signing party', () => {
    const model = fullSpectrumModel();
    const graph = createModelSession({ document: model }).getGraph();
    const layout = computeFulfillmentLayout(graph);
    const entities = [
      ...layout.nodeById.keys(),
      ...layout.contextGroupById.keys(),
    ].sort();
    expect(entities).toHaveLength(35);
    expect(entities).toEqual(model.entities.map((e) => e.id).sort());
    const modeled = layout.edges.filter((e) => e.kind !== 'role_refs');
    expect(modeled).toHaveLength(32);
    expect(
      modeled
        .map((e) => [e.relationshipId, e.kind, e.sourceRef, e.targetRef])
        .sort(),
    ).toEqual(
      model.relationships
        .map((r) => [r.id, r.kind, r.sourceRef, r.targetRef])
        .sort(),
    );
    expect(layout.edges.filter((e) => e.kind === 'role_refs')).toHaveLength(4);
  });

  it('does not create history or lose selection when laying out the graph, including undo and redo', () => {
    const session = createModelSession({ document: fullSpectrumModel() });
    session.select('71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d');
    const before = session.getDocument();
    computeFulfillmentLayout(session.getGraph());
    expect(session.canUndo()).toBe(false);
    expect(session.getDocument()).toBe(before);
    expect(primaryNodeIdOf(session.getSelection())).toBe(
      '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
    );
    session.dispatch({
      operator: 'rename_entity',
      input: {
        entityId: '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
        label: '经评审的交付窗口',
      },
    });
    const changed = session.getDocument();
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(before);
    expect(session.redo()).toBe(true);
    expect(session.getDocument()).toEqual(changed);
    const layout = computeFulfillmentLayout(session.getGraph());
    expect(
      layout.nodeById.get('71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d')?.entity.label,
    ).toBe('经评审的交付窗口');
    expect(primaryNodeIdOf(session.getSelection())).toBe(
      '71b1c7b5-ecf9-58b5-bad3-6e3593bb3f7d',
    );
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
    expect(Object.keys(after.releaseFiles)).toContain('openapi.json');
  });
});
