import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect, vi } from 'vitest';
import {
  buildDeliveryRoutes,
  resolveEffectiveRoutes,
  synthesizeReadStories,
} from '@evidence/api/delivery';
import {
  createPaymentStory,
  createProcurementModel,
  createRehearsablePaymentModel,
} from '@evidence/model-core/testing';
import type { McpPatchInput } from '@evidence/mcp';
import * as modelIO from '@evidence/model-io';
import { parseRequest } from '@evidence/protocol';
import {
  createEmptyDomainModel,
  isDomainModelDocumentShape,
  type DomainModelDocument,
  type ReadStoryAST,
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

it('maintains the same read stories in editor and MCP transactions', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-read-stories-'));
  try {
    await createWorkspace(root, createProcurementModel());
    const editor = await openEditor(root);
    const binding = bindWorkspaceMcp(editor);
    try {
      const initial = editor.snapshot();
      const { sessionId } = initial;
      const params = (operationId: string) => ({
        sessionId,
        operationId,
        expectedRevision: editor.state().revision,
      });
      const command = {
        operator: 'upsert_stories',
        input: {
          stories: [{ kind: 'fulfillment', story: createPaymentStory() }],
        },
      } satisfies McpPatchInput['command'];

      const edit = parseRequest('model.apply', {
        ...params('add-payment'),
        ...command,
      });
      assert(edit.method === 'model.apply');
      editor.edit(edit);
      const added = editor.snapshot();
      expect(added.revision).toBe(initial.revision + 1);
      const { readStories } = added.document;
      expect(readStories).toContainEqual(
        expect.objectContaining({ origin: 'ai_derived' }),
      );

      editor.edit({ method: 'model.undo', params: params('undo-edit') });
      await editor.flush();
      const restored = editor.snapshot();
      expect(restored.document).toEqual(initial.document);
      const saved = await readWorkspaceSnapshot(root);
      expect(saved.document).toEqual(initial.document);

      const patch = {
        operator: command.operator,
        rationale: 'Add payment',
        command,
        baseline: restored.document,
      } satisfies McpPatchInput;
      await expect(
        binding.handle(sessionId, {
          method: 'preflight_model_operator',
          request: patch,
        }),
      ).resolves.toMatchObject({
        value: { success: true, revision: restored.revision },
      });
      expect(editor.snapshot()).toMatchObject({
        revision: restored.revision,
        document: restored.document,
        canUndo: restored.canUndo,
      });
      expect((await readWorkspaceSnapshot(root)).sourceDigest).toBe(
        saved.sourceDigest,
      );

      await expect(
        binding.handle(sessionId, {
          method: 'commit_model_operator',
          request: patch,
        }),
      ).resolves.toMatchObject({
        success: true,
        revision: restored.revision + 1,
      });
      expect(editor.state().revision).toBe(restored.revision + 1);
      expect((await readWorkspaceSnapshot(root)).document.readStories).toEqual(
        readStories,
      );

      editor.edit({ method: 'model.undo', params: params('undo-mcp') });
      await editor.flush();
      expect(editor.snapshot().document).toEqual(initial.document);
      expect((await readWorkspaceSnapshot(root)).document).toEqual(
        initial.document,
      );
    } finally {
      binding.close();
      await editor.close();
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});

it('revokes a read role in editor and MCP transactions with side-effect-free preflight', async () => {
  const model = createRehearsablePaymentModel();
  const {
    primaryContextRef,
    steps: [sign, request, confirmation],
  } = model.stories[0]!;
  const buyer = sign!.actorRef;
  const seller = request!.actorRef;
  const sellerBinding = model.relationships.find(
    ({ kind, targetRef }) => kind === 'plays_role' && targetRef === seller,
  )!;
  const authored: ReadStoryAST = {
    type: 'read_story',
    id: 'read.payment-proof',
    title: '买方查阅付款凭证',
    origin: 'authored',
    primaryContextRef,
    steps: [
      {
        id: 'get-proof',
        sequence: 1,
        actorRef: buyer,
        targetEntityRef: confirmation!.workObjectRef,
        readKind: 'canonical_detail',
      },
    ],
  };
  model.readStories = [authored];
  model.readStories = synthesizeReadStories(
    model,
    modelIO.DEFAULT_WORKSPACE_CONFIG.delivery.hypermedia,
  );
  const contract = sign!.workObjectRef;
  const expectContractReaders = (
    doc: DomainModelDocument,
    readers: string[],
  ) => {
    const derived = doc.readStories
      .filter(({ origin }) => origin === 'ai_derived')
      .flatMap(({ steps }) => steps)
      .filter(
        ({ targetEntityRef, readKind }) =>
          targetEntityRef === contract && readKind === 'canonical_detail',
      )
      .map(({ actorRef }) => actorRef)
      .sort();
    const delivery = resolveEffectiveRoutes(doc, buildDeliveryRoutes(doc));
    const route = delivery.effectiveRoutes.find(
      ({ id }) => id === `route.read.${contract}`,
    );
    expect(derived).toEqual(readers);
    expect(route?.allowedPartyRoleRefs).toEqual(readers);
  };
  const command = {
    operator: 'delete_relationships',
    input: { relationshipIds: [sellerBinding.id] },
  } satisfies McpPatchInput['command'];

  const root = mkdtempSync(path.join(tmpdir(), 'mcp-read-roles-'));
  try {
    await createWorkspace(root, model);
    const editor = await openEditor(root);
    const binding = bindWorkspaceMcp(editor);
    try {
      const initial = editor.snapshot();
      const { sessionId } = initial;
      const params = (operationId: string) => ({
        sessionId,
        operationId,
        expectedRevision: editor.state().revision,
      });
      expectContractReaders(initial.document, [buyer, seller].sort());
      const edit = parseRequest('model.apply', {
        ...params('revoke-seller-ui'),
        ...command,
      });
      assert(edit.method === 'model.apply');
      editor.edit(edit);
      const edited = editor.snapshot().document;
      expectContractReaders(edited, [buyer]);
      expect(edited.readStories).toContainEqual(authored);

      editor.edit({
        method: 'model.undo',
        params: params('undo-ui-revocation'),
      });
      const saved = await editor.flush();
      const restored = editor.snapshot();
      expect(restored.document).toEqual(initial.document);
      const patch = {
        operator: command.operator,
        rationale: 'Revoke the seller role binding',
        command,
        baseline: restored.document,
      } satisfies McpPatchInput;
      await expect(
        binding.handle(sessionId, {
          method: 'preflight_model_operator',
          request: patch,
        }),
      ).resolves.toMatchObject({
        value: { success: true, revision: restored.revision },
      });
      expect(editor.snapshot()).toEqual(restored);
      expect((await readWorkspaceSnapshot(root)).sourceDigest).toBe(
        saved.sourceDigest,
      );

      await expect(
        binding.handle(sessionId, {
          method: 'commit_model_operator',
          request: patch,
        }),
      ).resolves.toMatchObject({
        success: true,
        revision: restored.revision + 1,
      });
      expect(editor.snapshot().document).toEqual(edited);
      expect((await readWorkspaceSnapshot(root)).document).toEqual(edited);

      editor.edit({
        method: 'model.undo',
        params: params('undo-mcp-revocation'),
      });
      expect(editor.snapshot().document).toEqual(initial.document);
      editor.edit({
        method: 'model.redo',
        params: params('redo-mcp-revocation'),
      });
      await editor.flush();
      expect((await readWorkspaceSnapshot(root)).document).toEqual(edited);
    } finally {
      binding.close();
      await editor.close();
    }
  } finally {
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
