import { describe, expect, it } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';
import { createEvidenceTools, TOOL_NAMES } from '../server/toolset.js';
import { createInProcessMcpSession } from './inProcessMcpSession.js';

const setup = (withBaseline: boolean) => {
  const document = createProcurementModel();
  const session = createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    initial: {
      document,
      revision: 1,
      ...(withBaseline && { baseDocument: document }),
    },
  });
  const tools = createEvidenceTools(session.client);
  const tool = (name: string) =>
    tools.find((candidate) => candidate.name === name)!;
  return { document, session, tool };
};

describe('model session history', () => {
  it('lists committed operator summaries newest first with a bounded result', async () => {
    const { document, session, tool } = setup(true);
    const entityId = document.entities.find(
      ({ key }) => key === 'contract.procurement',
    )!.id;
    const {
      id: relationshipId,
      sourceRef,
      targetRef,
    } = document.relationships[0];
    const history = tool(TOOL_NAMES.modelHistory);
    const update = tool(TOOL_NAMES.upsert_entities);
    const change = { entities: [{ ref: entityId, notes: 'changed' }] };
    await update.run(change);
    await tool(TOOL_NAMES.upsert_relationships).run({
      relationships: [{ relationshipId, label: 'new relation label' }],
    });
    await update.run(change); // no-op
    const result = await history.run({ limit: 1 });
    expect(result.value).toEqual({
      revision: 3,
      total: 2,
      transactions: [
        {
          operator: TOOL_NAMES.upsert_relationships,
          rationale: expect.any(String),
          affectedIds: [relationshipId, sourceRef, targetRef],
          createdIds: [],
        },
      ],
    });
    await expect(history.run({ limit: 0 })).rejects.toThrow();
    expect(
      (await history.run({ includeBaselineDiff: true })).value,
    ).toMatchObject({
      transactions: [
        { operator: TOOL_NAMES.upsert_relationships },
        { operator: TOOL_NAMES.upsert_entities },
      ],
      baselineDiff: {
        entities: [{ id: entityId, changeType: 'modified', fields: ['notes'] }],
        relationships: [{ id: relationshipId, changeType: 'modified' }],
        rules: [],
      },
    });
    session.replace({ document, revision: 4 });
    expect(
      (await history.run({ includeBaselineDiff: true })).value,
    ).toMatchObject({
      revision: 4,
      total: 0,
      transactions: [],
      baselineDiff: { entities: [], relationships: [] },
    });
  });

  it('restores the published revision and history when a staged review fails', async () => {
    const { session, tool } = setup(true);
    const before = session.getSnapshot();
    const settle = session.beginBatch();
    const update = tool(TOOL_NAMES.update_model_manifest);
    expect(await update.run({ name: '未完成的审阅变更' })).toMatchObject({
      value: { success: true },
    });
    expect(session.getSnapshot().revision).toBe(before.revision + 1);
    settle(false);
    expect(session.getSnapshot()).toEqual(before);
    expect(await update.run({ name: '已完成的审阅变更' })).toMatchObject({
      value: { success: true },
    });
    expect(session.getSnapshot().revision).toBe(before.revision + 1);
  });

  it('returns a null diff instead of inventing a missing baseline', async () => {
    const { tool } = setup(false);
    expect(
      (await tool(TOOL_NAMES.modelHistory).run({ includeBaselineDiff: true }))
        .value,
    ).toEqual({
      revision: 1,
      total: 0,
      transactions: [],
      baselineDiff: null,
    });
  });
});
