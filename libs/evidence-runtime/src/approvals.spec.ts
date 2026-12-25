import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect, vi } from 'vitest';
import { MCP_BEARER_TOKEN_ENV, type McpPatchInput } from '@evidence/mcp';
import { createEmptyDomainModel } from '@evidence/schema';
import type { PatchTransaction } from '@evidence/protocol/agent';
import { createAgentRuntime } from './agentRuntimeService.js';
import { createApprovals, type Approval } from './approvals.js';
import { openEditor } from './editor.js';
import { createWorkspace } from './workspaces.js';
const document = createEmptyDomainModel({ name: 'before' });
const patch: McpPatchInput = {
  baseline: document,
  operator: 'update_model_manifest',
  rationale: 'rename',
  command: { operator: 'update_model_manifest', input: { name: 'after' } },
};
it('releases approval timers and abort listeners on every settlement', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  try {
    const publish = vi.fn<(ticket: Approval) => void>();
    const approvals = createApprovals(publish, 25);
    const controller = new AbortController();
    const added = vi.spyOn(controller.signal, 'addEventListener');
    const removed = vi.spyOn(controller.signal, 'removeEventListener');
    const request = () =>
      approvals.request({
        taskId: 'turn',
        revision: 7,
        patch,
        signal: controller.signal,
      });

    const approved = request();
    const { approvalId } = publish.mock.calls[0][0];
    approvals.resolve(approvalId, 'turn', 7, true);
    await expect(approved).resolves.toBe(true);
    expect(() => approvals.resolve(approvalId, 'turn', 7, true)).toThrow(
      'APPROVAL_EXPIRED',
    );
    const expired = request();
    await vi.advanceTimersByTimeAsync(25);
    await expect(expired).resolves.toBe(false);
    expect(() =>
      approvals.resolve(publish.mock.calls[1][0].approvalId, 'turn', 7, true),
    ).toThrow('APPROVAL_EXPIRED');

    const closed = request();
    approvals.close();
    await expect(closed).resolves.toBe(false);
    const failed = Error('approval notification failed');
    publish.mockImplementationOnce(() => {
      throw failed;
    });
    await expect(request()).rejects.toBe(failed);
    expect(vi.getTimerCount()).toBe(0);
    expect(removed.mock.calls).toEqual(
      added.mock.calls.map(([event, listener]) => [event, listener]),
    );
  } finally {
    vi.useRealTimers();
  }
});

it('expires an approval even if its timeout callback has not run yet', async () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    const publish = vi.fn<(ticket: Approval) => void>();
    const approvals = createApprovals(publish, 25);
    const signal = new AbortController().signal;
    const pending = approvals.request({
      taskId: 'turn',
      revision: 7,
      patch,
      signal,
    });
    clock.mockReturnValue(25);
    const { approvalId } = publish.mock.calls[0][0];
    expect(() => approvals.resolve(approvalId, 'turn', 7, true)).toThrow(
      'APPROVAL_EXPIRED',
    );
    await expect(pending).resolves.toBe(false);
  } finally {
    clock.mockRestore();
  }
});

it('limits approvals to one action, owner, revision and lifetime', async () => {
  const requests: Approval[] = [];
  const approvals = createApprovals((value) => requests.push(value), 25);
  const controller = new AbortController();
  const request = () =>
    approvals.request({
      taskId: 'turn',
      revision: 7,
      patch,
      signal: controller.signal,
    });
  const answer = request();
  const id = requests[0].approvalId;
  expect(() => approvals.resolve(id, 'other', 7, true)).toThrow(
    'APPROVAL_EXPIRED',
  );
  expect(() => approvals.resolve(id, 'turn', 8, true)).toThrow(
    'APPROVAL_EXPIRED',
  );
  approvals.resolve(id, 'turn', 7, false);
  expect(await answer).toBe(false);
  expect(() => approvals.resolve(id, 'turn', 7, true)).toThrow(
    'APPROVAL_EXPIRED',
  );
  expect(await request()).toBe(false);
  const aborted = request();
  controller.abort();
  expect(await aborted).toBe(false);
  expect(() =>
    approvals.resolve(requests[2].approvalId, 'turn', 7, true),
  ).toThrow('APPROVAL_EXPIRED');
});
it('blocks direct field review replay and still saves and restores an ordinary approved ACP edit', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'agent-turn-'));
  await createWorkspace(root, document);
  const editor = await openEditor(root);
  const events: Approval[] = [];
  const approvals = createApprovals((a) => events.push(a));
  const committed: PatchTransaction[] = [];
  const prompt = vi.fn<() => Promise<void>>(async () => undefined);
  let token = '';
  const runtime = createAgentRuntime({
    rootPath: editor.root,
    approve: approvals.request,
    mcpLaunch: {
      command: process.execPath,
      args: ['cli.js', 'mcp', '--stdio', '--bridge'],
    },
    mcpEndpoint: 'http://127.0.0.1:1/mcp',
    resolveLaunchSpec: async () => ({
      agentId: 'builtin',
      launch: { command: 'fake' },
      supportsMcpPassthrough: true,
    }),
    sessionFactory: (options) => {
      token =
        options.mcpServers
          .flatMap((s) => ('env' in s ? s.env : []))
          .find((e) => e.name === MCP_BEARER_TOKEN_ENV)?.value ?? '';
      return {
        start: async () => undefined,
        getSessionId: () => 'session',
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
    transport: {
      publishSessionState: () => undefined,
      publishReport: () => undefined,
      publishEvent: () => undefined,
      publishPatch: (tx) => editor.commitTurn([tx]),
    },
  });
  try {
    runtime.notifyModelChanged({
      rootPath: editor.root,
      revision: 0,
      document,
      baseDocument: document,
    });
    const fieldReview = {
      kind: 'canvas',
      storyReviewFocus: {
        flowId: 'procurement',
        comments: [
          {
            storyId: 'procurement',
            stepId: 'sign',
            stepSequence: 1,
            workObjectRef: 'b3fddea5-e2d7-5daf-a560-1fd47ec02a27',
            fieldName: 'asOf',
            comment: '核对签约日期',
          },
        ],
      },
    } as const;
    await runtime.prompt('请修订所选字段', fieldReview, 0, [], 'field-review');
    expect(prompt).toHaveBeenCalledOnce();
    const replayed: PatchTransaction[] = [];
    await expect(
      runtime.prompt(
        '请修订所选字段',
        fieldReview,
        0,
        replayed,
        'replay',
        'field-review',
      ),
    ).rejects.toThrow('请重新核对审阅事项后发起新的写入。');
    expect(prompt).toHaveBeenCalledOnce();
    expect(events).toHaveLength(0);
    expect(replayed).toHaveLength(0);
    expect(editor.snapshot().revision).toBe(0);
    prompt.mockImplementationOnce(async () => {
      expect((await runtime.requestSessionPatch(patch, 'wrong')).success).toBe(
        false,
      );
      expect(
        runtime.commitMcpPatch(patch, 0, { sessionToken: token }),
      ).toMatchObject({
        success: false,
        code: 'review.required',
        error: '写入未获授权。',
      });
      expect(events).toHaveLength(0);
      const denied = runtime.requestSessionPatch(patch, token);
      const first = events[0];
      approvals.resolve(first.approvalId, first.taskId, 0, false);
      await expect(denied).resolves.toMatchObject({
        success: false,
        code: 'review.required',
        revision: 0,
      });
      expect(committed).toHaveLength(0);
      const answer = runtime.requestSessionPatch(patch, token);
      const ticket = events[1];
      expect(ticket.operator).toBe(patch.operator);
      approvals.resolve(ticket.approvalId, ticket.taskId, 0, true);
      expect((await answer).success).toBe(true);
    });
    await runtime.prompt('edit', undefined, 0, committed, 'turn');
    expect(committed).toHaveLength(1);
    expect(editor.commitTurn(committed).revision).toBe(1);
    expect(editor.snapshot().document.manifest.name).toBe('after');
    const { sessionId } = await editor.flush();
    editor.edit({
      method: 'checkpoint.restore',
      params: {
        sessionId,
        expectedRevision: 1,
        operationId: 'restore',
        checkpointId: 'turn',
      },
    });
    expect(editor.snapshot().document.manifest.name).toBe('before');
  } finally {
    approvals.close();
    runtime.dispose();
    await editor.close();
    rmSync(root, { recursive: true, force: true });
  }
});
