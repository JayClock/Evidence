import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import {
  MCP_BEARER_TOKEN_ENV,
  MCP_HTTP_URL_ENV,
  startEvidenceMcpHttp,
  type McpOperationEvidence,
} from '@evidence/mcp';
import * as io from '@evidence/model-io';
import { createEmptyDomainModel } from '@evidence/schema';
import { openEditor, type WorkspaceEditor } from './editor.js';
import { bindWorkspaceMcp, startWorkspaceBridge } from './workspaceMcp.js';
import { createWorkspace, readWorkspaceSnapshot } from './workspaces.js';
import { createWorkspaceAgent } from './workspaceAgent.js';
import type { Approval } from './approvals.js';

const operator = 'update_model_manifest';
const lookupName = 'get_model_operation';
const baseline = createEmptyDomainModel({ name: 'before' });

async function call(
  bridge: { endpoint: string; token: string },
  name: string,
  args: Record<string, unknown>,
  options: { meta?: object; signal?: AbortSignal } = {},
) {
  const response = await fetch(bridge.endpoint, {
    method: 'POST',
    signal: options.signal,
    headers: {
      Authorization: `Bearer ${bridge.token}`,
      Accept: 'application/json, text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: randomUUID(),
      method: 'tools/call',
      params: {
        name,
        arguments: args,
        ...(options.meta && {
          _meta: { 'evidence/modelOperation': options.meta },
        }),
      },
    }),
  });
  const body = (await response.json()) as {
    error?: unknown;
    result?: {
      isError?: boolean;
      structuredContent?: {
        operation?: McpOperationEvidence;
        operations?: McpOperationEvidence[];
      };
    };
  };
  if (!response.ok || !body.result)
    throw new Error(JSON.stringify(body.error ?? body));
  return body.result;
}

async function reserve(bridge: { endpoint: string; token: string }) {
  const result = await call(
    bridge,
    lookupName,
    {},
    { meta: { control: { reserve: operator } } },
  );
  const [entry] = result.structuredContent?.operations ?? [];
  if (entry?.status !== 'not-executed')
    throw new Error('Expected reserved operation');
  return entry.operationId;
}

it('looks up a lost durable receipt after reopening with no conversation and never reapplies it', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-saved-'));
  const persisted = Promise.withResolvers<void>();
  const deliver = Promise.withResolvers<void>();
  let editor: WorkspaceEditor | undefined;
  try {
    await createWorkspace(root, baseline);
    editor = await openEditor(root);
    const originalSession = editor.state().sessionId;
    const workspace = bindWorkspaceMcp(editor);
    const bridge = await startEvidenceMcpHttp({
      recovery: true,
      async handleRequest(request, _context, signal) {
        const result = await workspace.handle(originalSession, request, signal);
        if (request.method === 'commit_model_operator') {
          persisted.resolve();
          await deliver.promise;
        }
        return result;
      },
    });
    let operationId: string;
    try {
      operationId = await reserve(bridge);
      const abort = new AbortController();
      const lost = expect(
        call(
          bridge,
          operator,
          { name: 'after' },
          { meta: { operationId }, signal: abort.signal },
        ),
      ).rejects.toMatchObject({ name: 'AbortError' });
      await persisted.promise;
      expect(editor.state()).toMatchObject({
        revision: 1,
        persistedRevision: 1,
      });
      expect(editor.snapshot().checkpoints).toHaveLength(1);
      abort.abort();
      await lost;
    } finally {
      deliver.resolve();
      await bridge.close();
      workspace.close();
    }
    await editor.close();
    editor = await openEditor(root);
    const reconnected = await startWorkspaceBridge(editor);
    try {
      const proof = await call(reconnected, lookupName, {});
      const [entry] = proof.structuredContent?.operations ?? [];
      expect(entry).toMatchObject({
        operationId,
        status: 'committed',
        editorSessionId: originalSession,
        revision: 1,
      });
      const disk = await readWorkspaceSnapshot(root);
      expect(entry).toHaveProperty('sourceDigest', disk.sourceDigest);
      expect(disk.document.manifest.name).toBe('after');
      expect(
        await call(
          reconnected,
          operator,
          { name: 'after' },
          { meta: { operationId } },
        ),
      ).toMatchObject({
        isError: true,
        structuredContent: { operation: entry },
      });
      expect(
        await call(
          reconnected,
          operator,
          { name: 'wrong' },
          { meta: { operationId } },
        ),
      ).toMatchObject({
        isError: true,
        structuredContent: {
          operation: { status: 'rejected', reason: 'OPERATION_ID_REUSED' },
        },
      });
      expect(
        await call(reconnected, operator, { name: 'after' }),
      ).toMatchObject({
        isError: true,
        structuredContent: { operation: entry },
      });
      expect(editor.state().revision).toBe(0);
      expect(editor.snapshot().canUndo).toBe(false);
      const clock = vi
        .spyOn(Date, 'now')
        .mockReturnValue(Date.now() + 24 * 60 * 60_000);
      try {
        expect(
          await call(reconnected, lookupName, { operationId }),
        ).toMatchObject({
          structuredContent: {
            operations: [
              {
                operationId,
                status: 'unknown',
                reason: 'NO_OPERATION_EVIDENCE',
              },
            ],
          },
        });
        expect(
          await call(
            reconnected,
            operator,
            { name: 'after' },
            { meta: { operationId } },
          ),
        ).toMatchObject({
          isError: true,
          structuredContent: { operation: { status: 'unknown' } },
        });
        expect(editor.state().revision).toBe(0);
      } finally {
        clock.mockRestore();
      }
    } finally {
      await reconnected.close();
    }
  } finally {
    await editor?.close(true);
    rmSync(root, { recursive: true, force: true });
  }
});

it('keeps pre-submit cancellation distinct from missing evidence and workspace changes', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-cancel-'));
  const other = mkdtempSync(path.join(tmpdir(), 'mcp-other-'));
  try {
    await Promise.all([
      createWorkspace(root, baseline),
      createWorkspace(other, baseline),
    ]);
    const editor = await openEditor(root);
    const alternate = await openEditor(other);
    try {
      const workspace = bindWorkspaceMcp(editor);
      const session = editor.state().sessionId;
      const [reservation] = editor.mcpOperations.lookup(
        { method: lookupName, control: { reserve: operator } },
        session,
      ).operations;
      const operationId = reservation.operationId;
      const request = {
        method: 'commit_model_operator',
        operationId,
        request: {
          operator,
          baseline,
          rationale: 'remove metadata',
          command: { operator, input: { name: 'after' } },
        },
      } as const;
      const signal = AbortSignal.abort();
      const cancelled = await workspace.handle(session, request, signal);
      expect(cancelled).toMatchObject({
        success: false,
        operation: { operationId, status: 'cancelled' },
      });
      expect(await workspace.handle(session, request)).toMatchObject({
        success: false,
        operation: { status: 'cancelled' },
      });
      expect(editor.state()).toMatchObject({
        revision: 0,
        persistedRevision: 0,
      });
      expect(editor.snapshot().canUndo).toBe(false);
      const unknown = bindWorkspaceMcp(alternate);
      const otherSession = alternate.state().sessionId;
      expect(
        await unknown.handle(otherSession, { method: lookupName, operationId }),
      ).toEqual({
        operations: [
          { operationId, status: 'unknown', reason: 'NO_OPERATION_EVIDENCE' },
        ],
      });
      expect(await unknown.handle(otherSession, request)).toMatchObject({
        success: false,
        operation: { status: 'unknown' },
      });
      expect((await readWorkspaceSnapshot(other)).document.manifest.name).toBe(
        'before',
      );
      workspace.close();
      unknown.close();
    } finally {
      await editor.close();
      await alternate.close();
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(other, { recursive: true, force: true });
  }
});

it('retains received commits across an explicit turn retry, and rejects a concurrent stale approval', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-agent-retry-'));
  await createWorkspace(root, baseline);
  const editor = await openEditor(root);
  let bridge: { endpoint: string; token: string };
  const prompt = vi.fn<() => Promise<void>>(async () => undefined);
  const approval = vi.fn<(ticket: Approval) => void>();
  const agent = createWorkspaceAgent(
    editor,
    {
      resolveLaunchSpec: async () => ({
        agentId: 'builtin',
        launch: { command: 'fixture' },
        supportsMcpPassthrough: true,
      }),
      mcpLaunch: { command: process.execPath, args: [] },
      sessionFactory(options) {
        const env = new Map(
          options.mcpServers.flatMap((server) =>
            'env' in server
              ? server.env.map(({ name, value }) => [name, value] as const)
              : [],
          ),
        );
        bridge = {
          endpoint: env.get(MCP_HTTP_URL_ENV)!,
          token: env.get(MCP_BEARER_TOKEN_ENV)!,
        };
        return {
          start: async () => undefined,
          getSessionId: () => 'new-session',
          getConfigOptions: () => [],
          hasSystemPrompt: () => true,
          setConfigOption: async () => [],
          subscribeConfigOptions: () => () => undefined,
          subscribe: () => () => undefined,
          prompt,
          abort: async () => undefined,
          dispose: async () => undefined,
        };
      },
    },
    () => undefined,
    approval,
  );
  try {
    const initialTurn = randomUUID();
    let originalReceipt: McpOperationEvidence | undefined;
    prompt.mockImplementationOnce(async () => {
      const initial = await reserve(bridge);
      const concurrent = await reserve(bridge);
      const [first, second] = [
        Promise.withResolvers<Approval>(),
        Promise.withResolvers<Approval>(),
      ];
      approval
        .mockImplementationOnce(first.resolve)
        .mockImplementationOnce(second.resolve);
      const write = call(
        bridge,
        operator,
        { name: 'after' },
        { meta: { operationId: initial } },
      );
      const firstApproval = await first.promise;
      const stale = call(
        bridge,
        operator,
        { name: 'stale' },
        { meta: { operationId: concurrent } },
      );
      const staleApproval = await second.promise;
      expect(staleApproval.revision).toBe(0);
      agent.resolve(
        firstApproval.approvalId,
        initialTurn,
        firstApproval.revision,
        true,
      );
      const written = await write;
      originalReceipt = written.structuredContent?.operation;
      expect(originalReceipt).toMatchObject({
        operationId: initial,
        status: 'committed',
        revision: 1,
      });
      agent.resolve(
        staleApproval.approvalId,
        initialTurn,
        staleApproval.revision,
        true,
      );
      expect(await stale).toMatchObject({
        isError: true,
        structuredContent: {
          error: { operation: operator, code: expect.any(String) },
          operation: { operationId: concurrent, status: 'rejected' },
        },
      });
      await call(
        bridge,
        lookupName,
        {},
        { meta: { control: { acknowledge: initial } } },
      );
      expect(
        (await call(bridge, lookupName, {})).structuredContent?.operations,
      ).not.toContainEqual(originalReceipt);
    });
    await agent.run(initialTurn, '改名', new AbortController().signal);
    prompt.mockImplementationOnce(async () => {
      expect(
        (await call(bridge, lookupName, {})).structuredContent?.operations,
      ).toContainEqual(originalReceipt);
      for (const name of ['after', 'rephrased write intent']) {
        const retry = await reserve(bridge);
        expect(
          await call(
            bridge,
            operator,
            { name },
            { meta: { operationId: retry } },
          ),
        ).toMatchObject({
          isError: true,
          structuredContent: { operation: originalReceipt },
        });
      }
    });
    await agent.run(
      randomUUID(),
      '重试改名',
      new AbortController().signal,
      undefined,
      initialTurn,
    );
    expect(approval).toHaveBeenCalledTimes(2);
    expect(editor.state()).toMatchObject({ revision: 1, persistedRevision: 1 });
    expect(editor.snapshot().checkpoints).toHaveLength(1);
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'after',
    );
    editor.edit({
      method: 'model.undo',
      params: {
        sessionId: editor.state().sessionId,
        operationId: randomUUID(),
        expectedRevision: 1,
      },
    });
    await editor.flush();
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'before',
    );
    expect(editor.snapshot().canUndo).toBe(false);
  } finally {
    await agent.close();
    await editor.close(true);
    rmSync(root, { recursive: true, force: true });
  }
});
it('keeps an interrupted save without durable evidence unknown, even when business data reached disk', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mcp-unknown-'));
  let editor: WorkspaceEditor | undefined;
  const save = io.commitModelDirectory;
  const failAfterSave = vi
    .spyOn(io, 'commitModelDirectory')
    .mockImplementationOnce(async (...args) => {
      await save(...args);
      throw new Error('interrupted before persistence was reported');
    });
  try {
    await createWorkspace(root, baseline);
    editor = await openEditor(root);
    const bridge = await startWorkspaceBridge(editor);
    let operationId: string;
    try {
      operationId = await reserve(bridge);
      expect(
        await call(
          bridge,
          operator,
          { name: 'after' },
          { meta: { operationId } },
        ),
      ).toMatchObject({
        isError: true,
        structuredContent: { operation: { status: 'unknown' } },
      });
      expect(editor.snapshot().checkpoints).toHaveLength(1);
      expect(editor.state()).toMatchObject({
        revision: 1,
        persistedRevision: 0,
      });
    } finally {
      await bridge.close();
    }
    await editor.close(true);
    expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
      'after',
    );
    editor = await openEditor(root);
    const reconnected = await startWorkspaceBridge(editor);
    try {
      const evidence = {
        operationId,
        status: 'unknown',
        reason: 'COMMIT_EVIDENCE_MISSING',
      };
      expect(await call(reconnected, lookupName, {})).toMatchObject({
        structuredContent: { operations: [evidence] },
      });
      expect(
        await call(
          reconnected,
          operator,
          { name: 'after' },
          { meta: { operationId } },
        ),
      ).toMatchObject({
        isError: true,
        structuredContent: { operation: evidence },
      });
      expect(
        await call(reconnected, operator, { name: 'changed intent' }),
      ).toMatchObject({
        isError: true,
        structuredContent: { operation: evidence },
      });
      expect(editor.state().revision).toBe(0);
      expect(editor.snapshot().canUndo).toBe(false);
    } finally {
      await reconnected.close();
    }
  } finally {
    failAfterSave.mockRestore();
    await editor?.close(true);
    rmSync(root, { recursive: true, force: true });
  }
});
