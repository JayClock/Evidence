import { describe, expect, it } from 'vitest';
import { createProcurementModel } from '@evidence-poc/evidence-model-core/testing';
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
    const update = tool(TOOL_NAMES.update_entity);
    const change = { entityId, patch: { notes: 'changed' } };
    await update.run(change);
    await tool(TOOL_NAMES.rename_relationship).run({
      relationshipId,
      label: 'new relation label',
    });
    await update.run(change); // no-op
    const result = await history.run({ limit: 1 });
    expect(result.value).toEqual({
      revision: 3,
      total: 2,
      transactions: [
        {
          operator: TOOL_NAMES.rename_relationship,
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
        { operator: TOOL_NAMES.rename_relationship },
        { operator: TOOL_NAMES.update_entity },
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
