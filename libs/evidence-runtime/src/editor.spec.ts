import {
  appendFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, it, expect, vi } from 'vitest';
import * as modelIO from '@evidence/model-io';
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
  vi.restoreAllMocks();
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
  expect(e.edit(a)).toEqual(applied);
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
    method: 'checkpoint.create',
    params: params(),
  });
  if (!checkpointId) throw Error('checkpoint');
  e.edit(rename(e, 'A', 'a'));
  e.edit({
    method: 'checkpoint.restore',
    params: { ...params(), checkpointId },
  });
  expect(e.snapshot().document.manifest.name).toBe('Initial');
  e.edit({ method: 'model.undo', params: params() });
  expect(e.snapshot().document.manifest.name).toBe('A');
  e.edit({ method: 'model.redo', params: params() });
  expect(e.snapshot().document.manifest.name).toBe('Initial');
  expect(e.state().revision).toBe(4);
});
it('restores the original rule path when undo queues behind a deletion write', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'editor-'));
  dirs.push(root);
  const { model } = modelIO.workspacePaths(root);
  cpSync(
    path.resolve(
      import.meta.dirname,
      '../../../examples/commodity-rfp/.evidence/model',
    ),
    model,
    { recursive: true },
  );
  const ruleId = 'rule.order-total';
  const movedRule = 'rules/定价/order total.json';
  mkdirSync(path.dirname(path.join(model, movedRule)));
  renameSync(
    path.join(model, 'rules/rule--order-total.json'),
    path.join(model, movedRule),
  );
  const saved: [number, string | undefined][] = [];
  const editor = await openEditor(root, {
    persisted: ({ revision, sourcePaths }) => {
      saved.push([revision, sourcePaths?.get(ruleId)]);
    },
  });
  editors.push(editor);
  const { sessionId } = editor.state();
  // The copied stories omit the derived total. Keep them valid after deletion.
  editor.edit({
    method: 'model.apply',
    params: {
      sessionId,
      operationId: 'allow-deleting-rule',
      expectedRevision: 0,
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
    },
  });
  await editor.flush();
  const { document } = editor.snapshot();
  editor.edit({
    method: 'model.apply',
    params: {
      sessionId,
      operationId: 'delete-rule',
      expectedRevision: 1,
      operator: 'mutate_rules',
      input: { removeIds: [ruleId], cascade: true },
    },
  });
  const flush = editor.flush();
  expect(editor.status()).toMatchObject({ kind: 'writing', revision: 2 });
  editor.edit({
    method: 'model.undo',
    params: { sessionId, operationId: 'undo-delete', expectedRevision: 2 },
  });
  expect(editor.snapshot().document).toBe(document);
  const restored = editor.implementationSnapshot(document);
  expect(restored.sourcePaths.get(ruleId)).toBe(movedRule);
  expect((await flush).persistedRevision).toBe(3);
  expect(saved).toEqual([
    [1, movedRule],
    [2, undefined],
    [3, movedRule],
  ]);
  expect((await readWorkspaceSnapshot(root)).sourcePaths.get(ruleId)).toBe(
    movedRule,
  );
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
it('keeps external bytes and the latest draft when a slow save conflicts', async () => {
  const { editor, workspace } = await setup();
  const reached = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const commit = modelIO.commitModelDirectory;
  const write = vi
    .spyOn(modelIO, 'commitModelDirectory')
    .mockImplementationOnce(async (...args) => {
      reached.resolve();
      await release.promise;
      return commit(...args);
    });
  editor.edit(rename(editor, 'first', 'first'));
  const flushing = expect(editor.flush()).rejects.toThrow('SOURCE_CHANGED');
  await reached.promise;
  editor.edit(rename(editor, 'latest', 'latest'));
  const closing = expect(editor.close()).rejects.toThrow('SOURCE_CHANGED');
  try {
    const external = await readWorkspaceSnapshot(editor.root);
    external.document.manifest.name = 'external';
    await commit(workspace.model, external.document, {
      expectedDigest: external.sourceDigest,
    });
  } finally {
    release.resolve();
    await Promise.all([flushing, closing]);
  }
  expect(editor.snapshot()).toMatchObject({
    revision: 2,
    persistedRevision: 0,
    document: { manifest: { name: 'latest' } },
  });
  await expect(editor.flush(true)).rejects.toThrow('SOURCE_CHANGED');
  await expect(openEditor(editor.root)).rejects.toThrow('WORKSPACE_BUSY');
  expect(write).toHaveBeenCalledOnce();
  expect(
    (await readWorkspaceSnapshot(editor.root)).document.manifest.name,
  ).toBe('external');
});

it('locks out edits through close teardown before releasing the workspace', async () => {
  const { editor } = await setup();
  editor.edit(rename(editor, 'saved', 'accepted'));
  const reached = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const closed = editor.close(false, async () => {
    reached.resolve();
    await release.promise;
  });
  try {
    await reached.promise;
    expect(() => editor.edit(rename(editor, 'too late', 'late'))).toThrow(
      'SESSION_CLOSED',
    );
    await expect(openEditor(editor.root)).rejects.toThrow('WORKSPACE_BUSY');
  } finally {
    release.resolve();
    await closed;
  }
  const reopened = await openEditor(editor.root);
  editors.push(reopened);
  expect(reopened.snapshot().document.manifest.name).toBe('saved');
});

it('retains the lease when the disk changes during close teardown', async () => {
  const { editor, workspace } = await setup();
  editor.edit(rename(editor, 'saved', 'accepted'));
  await expect(
    editor.close(false, async () => {
      appendFileSync(workspace.manifest, '\n');
      await editor.checkSource();
    }),
  ).rejects.toThrow('SOURCE_CHANGED');
  expect(editor.snapshot()).toMatchObject({
    revision: 1,
    persistedRevision: 1,
    document: { manifest: { name: 'saved' } },
  });
  await expect(openEditor(editor.root)).rejects.toThrow('WORKSPACE_BUSY');
  await editor.close(true);
  const reopened = await openEditor(editor.root);
  editors.push(reopened);
  expect(reopened.state().sourceDigest).not.toBe(editor.state().sourceDigest);
});
