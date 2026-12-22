import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect, vi } from 'vitest';
import * as modelIO from '@evidence/model-io';
import {
  createEmptyDomainModel,
  isDomainModelDocumentShape,
} from '@evidence/schema';
import { openEditor } from './editor.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';
import {
  bindWorkspaceMcp,
  openStandaloneMcp,
  startWorkspaceBridge,
} from './workspaceMcp.js';
const baseline = createEmptyDomainModel({ name: 'before' });
const request = {
  method: 'commit_model_operator',
  request: {
    operator: 'update_model_manifest',
    rationale: 'rename',
    command: { operator: 'update_model_manifest', input: { name: 'after' } },
    baseline,
  },
} as const;
it('leases a standalone workspace through persistence and checks the saved edit without a canvas', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-cli-'));
  try {
    await createWorkspace(root, baseline);
    const mcp = await openStandaloneMcp(root);
    try {
      await expect(openEditor(root)).rejects.toThrow('WORKSPACE_BUSY');
      await expect(
        mcp.handle({ method: 'get_canvas_screenshot' }),
      ).rejects.toThrow('CANVAS_UNAVAILABLE');
      expect(await mcp.handle(request)).toMatchObject({
        success: true,
        revision: 1,
        undoable: true,
      });
      expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
        'after',
      );
      expect(await mcp.handle({ method: 'run_sensors' })).toHaveProperty(
        'value',
      );
    } finally {
      await mcp.close();
    }
    await expect(mcp.handle(request)).rejects.toThrow('SESSION_CLOSED');
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
it('retains the standalone binding after a failed close and retries only on an accepted write', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-recovery-'));
  await createWorkspace(root, baseline);
  const mcp = await openStandaloneMcp(root);
  const write = vi
    .spyOn(modelIO, 'commitModelDirectory')
    .mockRejectedValueOnce(Error('disk full'));
  try {
    await expect(mcp.handle(request)).rejects.toThrow('SAVE_FAILED');
    await expect(mcp.close()).rejects.toThrow('SAVE_FAILED');
    await expect(
      mcp.handle({ method: 'run_stage_gate', target: 'api' }),
    ).rejects.toThrow('SAVE_FAILED');
    const current = await mcp.handle({ method: 'get_domain_model' });
    if (
      !current ||
      typeof current !== 'object' ||
      !('document' in current) ||
      !isDomainModelDocumentShape(current.document)
    )
      throw Error('Missing draft');
    expect(current.document.manifest.name).toBe('after');
    expect(write).toHaveBeenCalledOnce();
    await expect(
      mcp.handle({
        ...request,
        request: {
          ...request.request,
          baseline: current.document,
          command: {
            operator: 'update_model_manifest',
            input: { name: 'latest' },
          },
        },
      }),
    ).resolves.toMatchObject({ success: true, revision: 2 });
    expect(write).toHaveBeenCalledTimes(2);
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'latest',
    );
  } finally {
    write.mockRestore();
    await mcp.close();
    rmSync(root, { force: true, recursive: true });
  }
});

it('isolates bridge credentials, handles and undo state', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-bridge-'));
  await createWorkspace(root, baseline);
  const editor = await openEditor(root);
  const { sessionId } = editor.state();
  const binding = bindWorkspaceMcp(editor);
  const bridge = await startWorkspaceBridge(editor);
  try {
    const response = await fetch(bridge.endpoint, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + 'x'.repeat(43) },
    });
    expect(response.status).toBe(401);
    await expect(binding.handle('other', request)).rejects.toThrow(
      'SESSION_CLOSED',
    );
    expect(editor.state().revision).toBe(0);
    expect(await binding.handle(sessionId, request)).toMatchObject({
      success: true,
      revision: 1,
    });
    editor.edit({
      method: 'model.undo',
      params: { sessionId, operationId: 'undo', expectedRevision: 1 },
    });
    expect(
      await binding.handle(sessionId, { method: 'get_domain_model' }),
    ).toMatchObject({ document: { manifest: { name: 'before' } } });
  } finally {
    binding.close();
    await bridge.close();
    await editor.close();
    rmSync(root, { force: true, recursive: true });
  }
});
