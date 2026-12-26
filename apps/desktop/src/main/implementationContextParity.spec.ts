import { startEvidenceMcpHttp, type EvidenceMcpAppResult } from '@evidence/mcp';
import { WORKSPACE_RELATIVE_PATHS, workspacePaths } from '@evidence/model-io';
import { parseRequest } from '@evidence/protocol';
import { createRuntimeHost, type EditorState } from '@evidence/runtime';
import type { ImplementationQuery } from '@evidence/delivery-contracts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
// eslint-disable-next-line @nx/enforce-module-boundaries -- Exercise the real CLI entry point from this cross-surface test.
import { dispatch } from '../../../cli/src/router';
import { procurementReviewRoot } from '../../tests/fixtures/storyLensCutover';
import { agentClient } from '../preload/agent';
import { workspaceQueries } from '../preload/queries';
import { workspaceBridge } from '../workspaceBridge';

type Audience = NonNullable<ImplementationQuery['audience']>;

const target = {
  flowId: 'order-from-quotation',
  occurrenceId: 'order-from-quotation#sign',
};
type OccurrenceQuery = ImplementationQuery & { target: typeof target };

it('D5: keeps CLI, MCP, and Desktop implementation context in parity across all four views', async () => {
  const rootPath = mkdtempSync(path.join(tmpdir(), 'implementation-parity-'));
  const paths = workspacePaths(rootPath);
  const listeners = new Set<(message: unknown) => void>();
  const host = createRuntimeHost(({ params }) => {
    for (const listener of listeners) listener(params);
  });
  onTestFinished(async () => {
    try {
      await host.shutdown(true);
    } finally {
      rmSync(rootPath, { recursive: true, force: true });
    }
  });

  cpSync(path.join(procurementReviewRoot, '.evidence/model'), paths.model, {
    recursive: true,
  });

  const movedRule = 'rules/定价/order total.json';
  mkdirSync(path.dirname(path.join(paths.model, movedRule)));
  renameSync(
    path.join(paths.model, 'rules/rule--order-total.json'),
    path.join(paths.model, movedRule),
  );

  const request = (method: string, params: unknown) =>
    host.handle(parseRequest(method, params));
  const { sessionId, revision } = (await request('workspace.open', {
    root: rootPath,
  })) as EditorState;
  const bridge = workspaceBridge(
    (_channel, handle, method, params) => {
      if (typeof method !== 'string') throw Error('INVALID_WORKSPACE_METHOD');
      return request(method, { ...(params as object), sessionId: handle });
    },
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  );
  const agent = agentClient(bridge);
  agent.bind(rootPath, sessionId, revision);
  const { implementationContext } = workspaceQueries(agent, bridge);

  const mcp = await startEvidenceMcpHttp({
    async handleRequest(message) {
      const result = (await request('mcp.read', {
        sessionId,
        request: message,
      })) as { data: { value: EvidenceMcpAppResult } };
      return result.data.value;
    },
  });
  onTestFinished(() => mcp.close());

  const queryMcp = async (args: ImplementationQuery) => {
    const response = await fetch(mcp.endpoint, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${mcp.token}`,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'get_implementation_context', arguments: args },
      }),
    });
    expect(response.status).toBe(200);
    const reply = (await response.json()) as {
      result: { isError?: boolean; content: [{ type: 'text'; text: string }] };
    };
    expect(reply).toMatchObject({
      result: { content: [{ type: 'text', text: expect.any(String) }] },
    });
    return {
      isError: reply.result.isError ?? false,
      value: JSON.parse(reply.result.content[0].text) as unknown,
    };
  };

  const queryCli = async (
    { flowId, occurrenceId }: typeof target,
    audience: Audience,
  ) => {
    const stdout: string[] = [];
    const stderr: string[] = [];
    const status = await dispatch(
      ['context', occurrenceId, '--flow', flowId, '--audience', audience],
      {
        cwd: rootPath,
        color: false,
        stdout: (text) => stdout.push(text),
        stderr: (text) => stderr.push(text),
      },
    );
    return { status, stdout, stderr };
  };

  const compareView = async (
    { target, audience = 'full' }: OccurrenceQuery,
    queryRevision = revision,
  ) => {
    const args = { target, audience };
    const cli = await queryCli(target, audience);
    expect(cli.status, cli.stderr.join('\n')).toBe(0);
    expect(cli.stdout).toHaveLength(1);
    const view = await implementationContext({
      rootPath,
      revision: queryRevision,
      ...args,
    });
    expect(view.audience).toBe(audience);
    expect(view).not.toHaveProperty('clientObligations');
    expect(view).not.toHaveProperty('data.scenes');
    if (view.status === 'available') {
      for (const interaction of view.interactions)
        expect(interaction).not.toHaveProperty('observations');
    }
    expect(JSON.parse(cli.stdout[0]!), `CLI ${audience}`).toEqual(view);
    expect(await queryMcp(args), `MCP ${audience}`).toEqual({
      isError: false,
      value: view,
    });
    return view;
  };

  const full = await compareView({ target, audience: 'full' });
  if (full.status !== 'available' || full.audience !== 'full')
    throw new Error('Expected the full view');
  expect(full).toMatchObject({
    source: {
      modelId: 'commodity-rfp',
      contentDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
    },
    snapshot: {
      modelId: 'commodity-rfp',
      modelDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
    },
    planDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
    verificationDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
    selection: target,
    identity: { kind: 'write' },
    coverage: { status: 'exercised' },
  });
  const {
    source,
    snapshot,
    planDigest,
    verificationDigest,
    sliceKey,
    identity,
    summary,
    dependsOn,
    dependents,
    coverage,
    selection,
  } = full;
  const signingCase = full.card.data.cases.find(
    ({ flowId, occurrenceId }) =>
      flowId === target.flowId && occurrenceId === target.occurrenceId,
  );
  if (!signingCase) throw Error('Expected the selected signing case');
  expect(signingCase.obligations).toContainEqual(
    expect.objectContaining({
      assertion: {
        kind: 'json-equal',
        target: '$["total_amount_minor"]',
        expected: 15_000,
      },
    }),
  );

  expect(full.card.data.rules).toContainEqual(
    expect.objectContaining({ source: { file: movedRule, pointer: '#' } }),
  );
  expect(full.interactions).toEqual([
    expect.objectContaining({ occurrences: [target] }),
  ]);
  const responsibilities = {
    frontend: 'client',
    backend: 'service',
    testing: 'verification',
  } as const;
  for (const audience of ['frontend', 'backend', 'testing'] as const) {
    const view = await compareView({ target, audience });
    if (view.status !== 'available' || view.audience === 'full')
      throw new Error('Expected an audience view with a continuation');
    expect(view).toMatchObject({
      source,
      snapshot,
      planDigest,
      verificationDigest,
      sliceKey,
      identity,
      summary,
      dependsOn,
      dependents,
      coverage,
      selection,
      full: { target, audience: 'full' },
      omitted: ['card'],
      interactions: full.interactions,
      gaps: full.gaps,
    });
    expect(view.tasks.length).toBeGreaterThan(0);
    expect(view.tasks).toEqual(
      full.tasks.filter(
        ({ responsibility }) => responsibility === responsibilities[audience],
      ),
    );
    if (view.audience === 'frontend') {
      const { operationId, id } = signingCase.step.route;
      expect(view.data.operations).toMatchObject([
        {
          operationId,
          routeId: id,
          allowedRoles: [signingCase.step.actingRoleRef],
        },
      ]);
      expect(view.data.navigation).toContainEqual(
        expect.objectContaining({
          sourceRouteId: id,
          kind: 'action',
          rel: 'ev:request-delivery',
        }),
      );
      for (const task of view.tasks) {
        expect(task.obligationRefs).toEqual([]);
        expect(task.completionCriteria).toContain(operationId);
      }
    } else {
      expect(view.tasks.flatMap((task) => task.obligationRefs)).toEqual(
        expect.arrayContaining(
          signingCase.obligations.map(({ obligationId }) => ({
            kind: 'acceptance',
            obligationId,
          })),
        ),
      );
    }
    if (view.audience === 'backend') {
      expect(view.data.cases).toEqual([signingCase]);
      expect(view.data.rules).toContainEqual(
        expect.objectContaining({ source: { file: movedRule, pointer: '#' } }),
      );
    }
    if (view.audience === 'testing') {
      expect(view.data.cases).toEqual([signingCase]);
      expect(view.data.obligations).toEqual(signingCase.obligations);
    }
    const continuation = view.full;
    if (!('flowId' in continuation.target))
      throw Error('Expected occurrence continuation');
    expect(
      await compareView({ ...continuation, target: continuation.target }),
    ).toEqual(full);
  }

  const direct = { flowId: 'direct-order', occurrenceId: 'direct-order#sign' };
  const directView = await compareView({ target: direct, audience: 'testing' });
  if (directView.status !== 'available' || directView.audience !== 'testing')
    throw Error('Expected the direct signing test view');
  expect(directView).toMatchObject({
    source,
    snapshot,
    planDigest,
    verificationDigest,
    selection: direct,
    interactions: [expect.objectContaining({ occurrences: [direct] })],
  });
  expect(directView.data.obligations).toContainEqual(
    expect.objectContaining({
      assertion: {
        kind: 'json-equal',
        target: '$["total_amount_minor"]',
        expected: 4500,
      },
    }),
  );
  expect(
    directView.data.obligations.every(
      ({ flowId, occurrenceId }) =>
        flowId === direct.flowId && occurrenceId === direct.occurrenceId,
    ),
  ).toBe(true);

  const swapped = { ...target, flowId: 'direct-order' };
  const cli = await queryCli(swapped, 'full');
  expect(cli).toEqual({
    status: 1,
    stdout: [],
    stderr: [expect.stringContaining('SLICE_TARGET')],
  });
  expect(await queryMcp({ target: swapped, audience: 'full' })).toMatchObject({
    isError: true,
    value: { error: { message: expect.stringContaining('SLICE_TARGET') } },
  });
  await expect(
    implementationContext({
      rootPath,
      revision,
      target: swapped,
      audience: 'full',
    }),
  ).rejects.toThrow('SLICE_TARGET');
  expect(existsSync(paths.delivery)).toBe(false);
  expect(existsSync(paths.acceptance)).toBe(false);
  await request('delivery.export', {
    sessionId,
    expectedRevision: revision,
    operationId: 'publish-parity-fixture',
  });
  const manifest = JSON.parse(
    readFileSync(
      path.join(
        rootPath,
        WORKSPACE_RELATIVE_PATHS.implementationDir,
        'manifest.json',
      ),
      'utf8',
    ),
  );
  expect(manifest).toMatchObject({ source: snapshot, data: { planDigest } });
  expect(manifest.data.slices).toContainEqual(
    expect.objectContaining({
      sliceKey,
      semanticDigest: source.contentDigest,
      verificationDigest,
    }),
  );
  expect(manifest.data.rules).toContainEqual(
    expect.objectContaining({ source: { file: movedRule, pointer: '#' } }),
  );
  await expect(
    request('delivery.verify', { sessionId, revision }),
  ).resolves.toMatchObject({
    data: {
      valid: true,
      implementationValidation: { data: { conclusion: 'passed' } },
    },
  });
  const formerPath = 'rules/rule--order-total.json';
  const moved = manifest.data.rules.find(
    ({ source }: { source: { file: string } }) => source.file === movedRule,
  );
  moved.source.file = formerPath;
  const manifestPath = path.join(
    rootPath,
    WORKSPACE_RELATIVE_PATHS.implementationDir,
    'manifest.json',
  );
  const invalidManifest = JSON.stringify(manifest);
  writeFileSync(manifestPath, invalidManifest);
  await expect(
    request('delivery.verify', { sessionId, revision }),
  ).resolves.toMatchObject({
    data: {
      valid: false,
      implementationValidation: {
        data: {
          conclusion: 'failed',
          findings: expect.arrayContaining([
            expect.objectContaining({
              code: 'IMPLEMENTATION_MODEL_SOURCE',
              reason: expect.stringContaining(formerPath),
            }),
          ]),
        },
      },
    },
  });
  expect(readFileSync(manifestPath, 'utf8')).toBe(invalidManifest);

  const saveAndCompare = async (edit: {
    expectedRevision: number;
    operationId: string;
    operator: string;
    input: object;
  }) => {
    const editedRevision = edit.expectedRevision + 1;
    const args = { target, audience: 'backend' as const };
    let beforeSave: Awaited<ReturnType<typeof implementationContext>>;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      await expect(
        request('model.apply', { sessionId, ...edit }),
      ).resolves.toMatchObject({ revision: editedRevision });
      beforeSave = await implementationContext({
        rootPath,
        revision: editedRevision,
        ...args,
      });
      await expect(
        request('workspace.snapshot', { sessionId }),
      ).resolves.toMatchObject({
        data: {
          revision: editedRevision,
          persistedRevision: edit.expectedRevision,
        },
      });
      await expect(
        request('workspace.flush', { sessionId }),
      ).resolves.toMatchObject({
        revision: editedRevision,
        persistedRevision: editedRevision,
      });
    } finally {
      vi.useRealTimers();
    }
    const saved = await compareView({ target }, editedRevision);
    if (saved.status !== 'available' || saved.audience !== 'full')
      throw Error('Expected the saved full view');
    const {
      source,
      snapshot,
      planDigest,
      verificationDigest,
      sliceKey,
      identity,
      summary,
      selection,
    } = saved;
    for (const audience of ['frontend', 'backend', 'testing'] as const) {
      const view = await compareView({ target, audience }, editedRevision);
      expect(view).toMatchObject({
        source,
        snapshot,
        planDigest,
        verificationDigest,
        sliceKey,
        identity,
        summary,
        selection,
      });
      if (audience === args.audience) expect(view).toEqual(beforeSave);
    }
    return saved;
  };

  const manifestEdit = {
    expectedRevision: revision,
    operationId: 'rename-for-stale-context',
    operator: 'update_model_manifest',
    input: { name: 'Updated commodity procurement' },
  };
  const renamed = await saveAndCompare(manifestEdit);
  expect(renamed.snapshot.modelDigest).not.toBe(snapshot.modelDigest);
  const stale = { revision, target, audience: 'full' as const };
  await expect(implementationContext({ rootPath, ...stale })).rejects.toThrow(
    'REVISION_CONFLICT',
  );
  await expect(
    request('delivery.context', { sessionId, ...stale }),
  ).rejects.toMatchObject({
    code: 'REVISION_CONFLICT',
    currentRevision: revision + 1,
  });

  const label = 'Updated order total';
  const edited = await saveAndCompare({
    expectedRevision: revision + 1,
    operationId: 'edit-moved-rule',
    operator: 'mutate_rules',
    input: { upsert: [{ ruleId: 'rule.order-total', patch: { label } }] },
  });
  expect(edited.source.contentDigest).not.toBe(renamed.source.contentDigest);
  expect(edited.card.data.rules).toContainEqual(
    expect.objectContaining({
      id: 'rule.order-total',
      definition: expect.objectContaining({ label }),
      source: { file: movedRule, pointer: '#' },
    }),
  );
  expect(
    JSON.parse(readFileSync(path.join(paths.model, movedRule), 'utf8')),
  ).toMatchObject({ id: 'rule.order-total', label });
  expect(existsSync(path.join(paths.model, formerPath))).toBe(false);
  await expect(
    request('model.apply', { sessionId, ...manifestEdit }),
  ).resolves.toMatchObject({ revision: revision + 1 });
  await expect(
    implementationContext({ rootPath, revision: revision + 2, target }),
  ).resolves.toEqual(edited);

  const beforeDeleteRevision = revision + 3;
  const deletedRevision = beforeDeleteRevision + 1;
  const restoredRevision = deletedRevision + 1;
  let restored: typeof edited;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    // The copied stories omit the derived total. Keep them valid after deletion.
    await request('model.apply', {
      sessionId,
      operationId: 'allow-deleting-moved-rule',
      expectedRevision: revision + 2,
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: 'contract.commodity-order',
            attributes: {
              upsert: [
                {
                  attributeName: 'total_amount_minor',
                  patch: { required: false },
                },
              ],
            },
          },
        ],
      },
    });
    await expect(
      request('workspace.flush', { sessionId }),
    ).resolves.toMatchObject({ persistedRevision: beforeDeleteRevision });
    await expect(
      request('model.apply', {
        sessionId,
        operationId: 'delete-moved-rule',
        expectedRevision: beforeDeleteRevision,
        operator: 'mutate_rules',
        input: { removeIds: ['rule.order-total'], cascade: true },
      }),
    ).resolves.toMatchObject({ revision: deletedRevision });
    await expect(
      request('workspace.flush', { sessionId }),
    ).resolves.toMatchObject({ persistedRevision: deletedRevision });
    expect(existsSync(path.join(paths.model, movedRule))).toBe(false);
    await expect(
      request('model.undo', {
        sessionId,
        operationId: 'restore-moved-rule',
        expectedRevision: deletedRevision,
      }),
    ).resolves.toMatchObject({ revision: restoredRevision });
    const view = await implementationContext({
      rootPath,
      revision: restoredRevision,
      target,
    });
    if (view.status !== 'available' || view.audience !== 'full')
      throw Error('Expected the restored full view');
    restored = view;
    expect(await queryMcp({ target, audience: 'full' })).toEqual({
      isError: false,
      value: restored,
    });
    expect(restored.card.data.rules).toContainEqual(
      expect.objectContaining({
        id: 'rule.order-total',
        source: { file: movedRule, pointer: '#' },
      }),
    );
    await expect(
      request('workspace.flush', { sessionId }),
    ).resolves.toMatchObject({ persistedRevision: restoredRevision });
  } finally {
    vi.useRealTimers();
  }
  expect(
    JSON.parse(readFileSync(path.join(paths.model, movedRule), 'utf8')),
  ).toMatchObject({ id: 'rule.order-total', label });
  expect(existsSync(path.join(paths.model, formerPath))).toBe(false);
  expect(await compareView({ target }, restoredRevision)).toEqual(restored);
}, 120_000);
