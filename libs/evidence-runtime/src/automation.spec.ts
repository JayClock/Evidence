import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect, vi } from 'vitest';
import { parseRequest, type Method } from '@evidence/protocol';
import { createRuntimeHost } from './host.js';
import { readWorkspaceSnapshot } from './workspaces.js';
import { commitModelDirectory, openWorkspace } from '@evidence/model-io';
import { openEditor } from './editor.js';

it('uses one lease and revision for MCP, editor undo, delivery and external-change protection', async () => {
  const notify = vi.fn();
  const host = createRuntimeHost(notify, { automated: true });
  const root = mkdtempSync(path.join(tmpdir(), 'server-'));
  let id = 0;
  const call = async (method: Method, params: unknown) =>
    host.handle(
      parseRequest({ jsonrpc: '2.0', id: ++id, method, params }),
    ) as Promise<Record<string, unknown>>;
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
    const write = {
      sessionId,
      operationId: 'rename',
      expectedRevision: 0,
      request,
    };
    const receipt = await call('mcp.write', write);
    expect(receipt).toMatchObject({ revision: 1, data: { success: true } });
    expect(await call('mcp.write', write)).toEqual(receipt);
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
