import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect, vi } from 'vitest';
import {
  parseRequest,
  parseResult,
  state,
  type Method,
} from '@evidence/protocol';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { createRuntimeHost } from './host.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';
import { commitModelDirectory, openWorkspace } from '@evidence/model-io';
import { openEditor } from './editor.js';
import * as preview from './preview.js';

it.each(['preview', 'failed preview', 'close'] as const)(
  'defers desktop publication until %s without losing the opening revision',
  async (trigger) => {
    const root = mkdtempSync(path.join(tmpdir(), 'deferred-artifacts-'));
    const notify = vi.fn();
    const host = createRuntimeHost(notify, { automated: true });
    const call = (method: Method, params: unknown) =>
      host.handle(parseRequest(method, params));
    try {
      const { document } = await readWorkspaceSnapshot(
        path.resolve(
          import.meta.dirname,
          '../../evidence-model-core/tests/fixtures/acceptance/procurement',
        ),
      );
      await createWorkspace(root, document);
      const { sessionId, revision } = state.parse(
        await call('workspace.open', { root, deferInitialArtifacts: true }),
      );
      await call('workspace.snapshot', { sessionId });
      await call('story.read', { sessionId, revision, flowId: 'payment' });
      expect(
        notify.mock.calls.some(([event]) => event.params.type === 'artifacts'),
      ).toBe(false);
      if (trigger !== 'close') {
        if (trigger === 'failed preview') {
          const failure = vi
            .spyOn(preview, 'previewDelivery')
            .mockRejectedValueOnce(new Error('comparison failed'));
          try {
            await expect(
              call('delivery.preview', { sessionId, revision }),
            ).rejects.toThrow('comparison failed');
          } finally {
            failure.mockRestore();
          }
        } else {
          await call('delivery.preview', { sessionId, revision });
          expect(
            notify.mock.calls.some(
              ([event]) => event.params.type === 'artifacts',
            ),
          ).toBe(false);
        }
        await vi.waitFor(
          () =>
            expect(notify).toHaveBeenCalledWith(
              expect.objectContaining({
                params: expect.objectContaining({
                  type: 'artifacts',
                  revision,
                }),
              }),
            ),
          { timeout: 5000 },
        );
      }
      await call('workspace.close', { sessionId });
      const completed = notify.mock.calls.filter(
        ([event]) =>
          event.params.type === 'artifacts' &&
          event.params.revision === revision &&
          event.params.data.status.delivery.kind === 'synced' &&
          event.params.data.status.sensors.kind === 'checked',
      );
      expect(completed).toHaveLength(1);
    } finally {
      await host.shutdown(true);
      rmSync(root, { recursive: true, force: true });
    }
  },
  15000,
);

it('returns a redacted rejected operation across the desktop RPC boundary, not an unknown write', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-rejected-'));
  const host = createRuntimeHost(vi.fn(), { automated: true });
  try {
    await createWorkspace(root, createProcurementModel());
    const { sessionId, revision } = state.parse(
      await host.handle(parseRequest('workspace.open', { root })),
    );
    const baseline = (await readWorkspaceSnapshot(root)).document;
    for (const field of ['id', 'signed_at']) {
      const story = createPaymentStory();
      story.steps[0]!.values = { quantity: 1, [field]: 'private-value' };
      const operator = 'upsert_stories';
      const input = { stories: [{ kind: 'fulfillment', story }] };
      const request = parseRequest('mcp.write', {
        sessionId,
        operationId: `reject-${field}`,
        expectedRevision: revision,
        trackOperation: true,
        request: {
          operator,
          rationale: 'sign',
          command: { operator, input },
          baseline,
        },
      });
      const receipt = parseResult(await host.handle(request), request);
      expect(receipt).toMatchObject({
        revision,
        data: {
          success: false,
          error: 'OPERATION_FAILED',
          code: 'story.value',
          target: { path: ['stories', 0, 'steps', 0, 'values', field] },
          undoable: false,
          operation: { status: 'rejected', reason: 'WRITE_REJECTED' },
        },
      });
      expect(JSON.stringify(receipt)).not.toMatch(
        /private-value|domain model issue/,
      );
    }
    expect((await readWorkspaceSnapshot(root)).document).toEqual(baseline);
  } finally {
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
});

it('uses one lease and revision for MCP, editor undo, delivery and external-change protection', async () => {
  const notify = vi.fn();
  const host = createRuntimeHost(notify, { automated: true });
  const root = mkdtempSync(path.join(tmpdir(), 'server-'));
  const call = async (method: Method, params: unknown) =>
    host.handle(parseRequest(method, params)) as Promise<
      Record<string, unknown>
    >;
  try {
    const { sessionId } = await call('workspace.create', {
      root,
      name: 'first',
    });
    expect((await call('workspace.open', { root })).sessionId).toBe(sessionId);
    await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
    const baseline = (await readWorkspaceSnapshot(root)).document;
    const request = {
      operator: 'update_model_manifest',
      rationale: 'rename',
      command: { operator: 'update_model_manifest', input: { name: 'second' } },
      baseline,
    };
    const { data } = await call('mcp.read', {
      sessionId,
      request: {
        method: 'get_model_operation',
        control: { reserve: request.operator },
      },
    });
    if (!data || typeof data !== 'object' || !('value' in data))
      throw new Error('Missing operation reservation');
    const { value } = data;
    if (
      !value ||
      typeof value !== 'object' ||
      !('operations' in value) ||
      !Array.isArray(value.operations)
    )
      throw new Error('Missing operation evidence');
    const mcpOperationId: unknown = value.operations[0]?.operationId;
    expect(mcpOperationId).toEqual(expect.any(String));
    const write = {
      sessionId,
      operationId: 'rename',
      expectedRevision: 0,
      request,
      mcpOperationId,
    };
    const receipt = await call('mcp.write', write);
    const expectedOperation = {
      operationId: mcpOperationId,
      status: 'committed',
      revision: 1,
    };
    expect(receipt).toMatchObject({
      revision: 1,
      data: { success: true, operation: expectedOperation },
    });
    expect(await call('mcp.write', write)).toEqual(receipt);
    expect(
      await call('mcp.read', {
        sessionId,
        request: { method: 'get_model_operation', operationId: mcpOperationId },
      }),
    ).toMatchObject({ data: { value: { operations: [expectedOperation] } } });
    await expect(
      call('model.undo', {
        sessionId,
        operationId: 'stale',
        expectedRevision: 0,
      }),
    ).rejects.toThrow('REVISION_CONFLICT');
    await call('model.undo', {
      sessionId,
      operationId: 'undo',
      expectedRevision: 1,
    });
    await call('workspace.flush', { sessionId });
    await vi.waitFor(
      () =>
        expect(notify).toHaveBeenCalledWith(
          expect.objectContaining({
            params: expect.objectContaining({ type: 'artifacts', revision: 2 }),
          }),
        ),
      { timeout: 5000 },
    );
    await call('workspace.close', { sessionId });
    const current = await readWorkspaceSnapshot(root);
    expect(current.document.manifest.name).toBe('first');
    current.document.manifest.name = 'external';
    await commitModelDirectory(openWorkspace(root).model, current.document, {
      expectedDigest: current.sourceDigest,
    });
    await vi.waitFor(
      () =>
        expect(notify).toHaveBeenCalledWith(
          expect.objectContaining({
            params: expect.objectContaining({ type: 'conflict' }),
          }),
        ),
      { timeout: 5000 },
    );
    await expect(
      call('model.redo', {
        sessionId,
        operationId: 'redo',
        expectedRevision: 2,
      }),
    ).rejects.toThrow('SOURCE_CHANGED');
    await call('workspace.close', { sessionId, discard: true });
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'external',
    );
  } finally {
    await host.shutdown(true);
    rmSync(root, { recursive: true, force: true });
  }
}, 15000);
