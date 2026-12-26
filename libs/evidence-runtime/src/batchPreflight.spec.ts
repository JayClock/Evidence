import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import type { McpPatchInput } from '@evidence/mcp';
import type { Assumption } from '@evidence/schema';
import { it, expect, vi } from 'vitest';
import { createRuntimeMcpSession } from './mcpSession.js';
import type { ReviewWrite } from './reviewTurn.js';
import { openStandaloneMcp } from './workspaceMcp.js';
import {
  createWorkspace,
  readWorkspaceSnapshot,
  workspaceFingerprint,
} from './workspaces.js';

const assumption: Assumption = {
  type: 'assumption',
  id: 'assumption.payment',
  category: 'pricing_and_derivation',
  impact: 'high',
  status: 'ai_assumed',
  summary: '确认记账口径',
  rationale: '尚无依据',
  currentChoice: '按实付',
  alternatives: [
    { id: 'ordered', label: '按应付', businessEffect: '差额另行核销' },
  ],
  targetRefs: [{ storyId: 'payment', stepId: 'sign' }],
};
const resolution = {
  id: assumption.id,
  action: 'select_alternative',
  alternativeId: 'ordered',
} as const;
const makeModel = () => ({
  ...createProcurementModel(),
  stories: [createPaymentStory()],
  assumptions: [assumption],
});

it('preflights against actual workspace data without touching files, revision, history or pending assumptions', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'ev-preflight-'));
  try {
    await createWorkspace(root, makeModel());
    const mcp = await openStandaloneMcp(root);
    try {
      const before = await readWorkspaceSnapshot(root);
      const fingerprint = await workspaceFingerprint(root);
      const history = await mcp.handle({ method: 'get_model_history' });
      const rename = {
        operator: 'update_model_manifest',
        rationale: '申请修改模型名称',
        command: {
          operator: 'update_model_manifest',
          input: { name: '已经预检的新名称' },
        },
        baseline: before.document,
      } satisfies McpPatchInput;
      await expect(
        mcp.handle({ method: 'preflight_model_operator', request: rename }),
      ).resolves.toMatchObject({ value: { success: true, revision: 0 } });
      await expect(
        mcp.handle({
          method: 'preflight_model_operator',
          request: {
            operator: 'resolve_assumptions',
            rationale: '尝试确认未审核假设',
            command: {
              operator: 'resolve_assumptions',
              input: { resolutions: [resolution] },
            },
            baseline: before.document,
          },
        }),
      ).resolves.toMatchObject({
        value: {
          success: false,
          diagnostic: {
            code: 'review.required',
            requiredAction: expect.any(String),
          },
        },
      });
      expect(await workspaceFingerprint(root)).toBe(fingerprint);
      expect((await readWorkspaceSnapshot(root)).document).toEqual(
        before.document,
      );
      expect(await mcp.handle({ method: 'get_domain_model' })).toMatchObject({
        document: { assumptions: [assumption] },
      });
      expect(await mcp.handle({ method: 'get_model_history' })).toEqual(
        history,
      );
      await expect(
        mcp.handle({ method: 'commit_model_operator', request: rename }),
      ).resolves.toMatchObject({ success: true, revision: 1 });
      expect((await readWorkspaceSnapshot(root)).document.manifest.name).toBe(
        '已经预检的新名称',
      );
    } finally {
      await mcp.close();
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});

it('neither requests authorization nor poisons an active review while preflighting', async () => {
  const rootPath = path.resolve('preflight-review-fixture');
  const document = makeModel();
  const approve = vi.fn(async () => false);
  const onCommit = vi.fn();
  const context = { sessionToken: 'active-turn' };
  const review: ReviewWrite = { request: { kind: 'assumption', resolution } };
  const turn = {
    canvas: {
      projectRoot: rootPath,
      modelId: document.manifest.id,
      selection: { kind: 'none' as const },
      selectedEntities: [],
    },
    focusNodeId: null,
    id: 'review-turn',
    readOnly: false,
    running: true,
    controller: new AbortController(),
    ...context,
    review,
  };
  let active = false;
  const runtime = createRuntimeMcpSession({
    rootPath,
    getTurn: () => (active ? turn : null),
    approve,
    writePolicy: 'session-authorized',
    onCommit,
    publishReport: () => undefined,
  });
  runtime.replace({ rootPath, document, baseDocument: document, revision: 3 });
  active = true;
  const settlement = (
    action: typeof resolution | { id: string; action: 'dismiss' },
  ): McpPatchInput => ({
    operator: 'resolve_assumptions',
    rationale: '检查审核申请',
    baseline: document,
    command: {
      operator: 'resolve_assumptions',
      input: { resolutions: [action] },
    },
  });
  try {
    for (const action of [
      { id: assumption.id, action: 'dismiss' } as const,
      resolution,
    ]) {
      await expect(
        runtime.handleMcpRead(
          { method: 'preflight_model_operator', request: settlement(action) },
          context,
        ),
      ).resolves.toMatchObject({
        value: {
          success: false,
          revision: 3,
          diagnostic: {
            code: 'review.required',
            requiredAction: expect.any(String),
          },
        },
      });
    }
    expect(approve).not.toHaveBeenCalled();
    expect(review).toEqual({ request: { kind: 'assumption', resolution } });
    await expect(
      runtime.requestSessionPatch(settlement(resolution), context.sessionToken),
    ).resolves.toMatchObject({ success: false, code: 'review.required' });
    expect(approve).toHaveBeenCalledOnce();
    expect(onCommit).not.toHaveBeenCalled();
    expect(runtime.snapshot()).toMatchObject({ revision: 3, document });
  } finally {
    runtime.dispose();
  }
});
