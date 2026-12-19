import { mkdtempSync, rmSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, it, expect } from 'vitest';
import { createEmptyDomainModel } from '@evidence/schema';
import {
  openEditor,
  type WorkspaceEditor,
  type EditRequest,
} from './editor.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';
const dirs: string[] = [];
const editors: WorkspaceEditor[] = [];
afterEach(async () => {
  for (const e of editors.splice(0)) await e.close(true);
  for (const root of dirs.splice(0))
    rmSync(root, { recursive: true, force: true });
});
async function setup() {
  const root = mkdtempSync(path.join(tmpdir(), 'editor-'));
  dirs.push(root);
  const workspace = await createWorkspace(
    root,
    createEmptyDomainModel({ name: 'Initial' }),
  );
  const saved: number[] = [];
  const editor = await openEditor(root, {
    persisted: (m) => saved.push(m.revision),
  });
  editors.push(editor);
  return { editor, workspace, saved };
}
function rename(
  e: WorkspaceEditor,
  name: string,
  operationId: string,
): EditRequest {
  const { sessionId, revision } = e.state();
  return {
    id: 1,
    jsonrpc: '2.0',
    method: 'model.apply',
    params: {
      operationId,
      sessionId,
      expectedRevision: revision,
      operator: 'update_model_manifest',
      input: { name },
    },
  };
}
it('serializes competing edits, replays only identical operations and flushes the newest revision', async () => {
  const { editor: e, saved } = await setup();
  const a = rename(e, 'A', 'a'),
    b = rename(e, 'B', 'b');
  const applied = e.edit(a);
  expect(applied.revision).toBe(1);
  expect(e.edit({ ...a, id: 3 })).toEqual(applied);
  expect(() => e.edit(b)).toThrow('REVISION_CONFLICT');
  expect(() => e.edit(rename(e, 'B', 'a'))).toThrow('OPERATION_ID_REUSED');
  e.edit(rename(e, 'B', 'b'));
  expect(e.state().persistedRevision).toBe(0);
  expect((await e.flush()).persistedRevision).toBe(2);
  expect(saved).toEqual([2]);
  await expect(openEditor(e.root)).rejects.toThrow('WORKSPACE_BUSY');
  const reader = await openEditor(e.root, { readOnly: true });
  editors.push(reader);
  expect(reader.snapshot().document.manifest.name).toBe('B');
  expect(() => reader.edit(rename(reader, 'x', 'x'))).toThrow('READ_ONLY');
  await e.close();
  const next = await openEditor(e.root);
  editors.push(next);
  expect(() => next.edit(a)).toThrow('SESSION_CLOSED');
});
it('restores a named checkpoint as an undoable change without resetting the version', async () => {
  const { editor: e } = await setup();
  function params() {
    return {
      sessionId: e.state().sessionId,
      expectedRevision: e.state().revision,
      operationId: crypto.randomUUID(),
    };
  }
  const { checkpointId } = e.edit({
    jsonrpc: '2.0',
    id: 1,
    method: 'checkpoint.create',
    params: params(),
  });
  if (!checkpointId) throw Error('checkpoint');
  e.edit(rename(e, 'A', 'a'));
  e.edit({
    jsonrpc: '2.0',
    id: 2,
    method: 'checkpoint.restore',
    params: { ...params(), checkpointId },
  });
  expect(e.snapshot().document.manifest.name).toBe('Initial');
  e.edit({ jsonrpc: '2.0', id: 3, method: 'model.undo', params: params() });
  expect(e.snapshot().document.manifest.name).toBe('A');
  e.edit({ jsonrpc: '2.0', id: 4, method: 'model.redo', params: params() });
  expect(e.snapshot().document.manifest.name).toBe('Initial');
  expect(e.state().revision).toBe(4);
});
it('retains unsaved edits and ownership after an external source change', async () => {
  const { editor: e, workspace } = await setup();
  const previous = e.state().sourceDigest;
  e.edit(rename(e, 'A', 'a'));
  appendFileSync(workspace.manifest, '\n');
  await expect(e.close()).rejects.toThrow('SOURCE_CHANGED');
  expect(e.snapshot().document.manifest.name).toBe('A');
  expect(() => e.edit(rename(e, 'B', 'b'))).toThrow('SOURCE_CHANGED');
  await expect(openEditor(e.root)).rejects.toThrow('WORKSPACE_BUSY');
  await e.close(true);
  await expect(
    openEditor(e.root, { expectedDigest: previous }),
  ).rejects.toThrow('SOURCE_CHANGED');
  expect((await readWorkspaceSnapshot(e.root)).document.manifest.name).toBe(
    'Initial',
  );
});
