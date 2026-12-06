import { useState } from 'react';
import type { ModelPatchRequest } from '@evidence-poc/evidence-model-core';
import { act, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createModelSession } from '@evidence-poc/evidence-model-core';
import type { McpRendererRequest } from '@evidence-poc/desktop-contracts/mcpIpc';

import { useMcpBridge } from './useMcpBridge';
import { useLiveModelBridge } from './useLiveModelBridge';
import {
  healthyReport,
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';

const BridgeHarness = ({
  session,
  report = null,
}: {
  session: ReturnType<typeof createModelSession>;
  report?: ReturnType<typeof healthyReport> | null;
}) => {
  const [base] = useState(session.getDocument);
  const live = useLiveModelBridge(projectSummary().rootPath, session, base);
  useMcpBridge({
    project: projectSummary(),
    session,
    report,
    getRevision: live.getRevision,
    commitMcpPatch: live.commitMcpPatch,
  });

  return <p>bridge</p>;
};

const request = (
  method: McpRendererRequest['method'],
  payload: unknown = null,
): McpRendererRequest => ({ requestId: `req-${method}`, method, payload });

const answerFor = async (
  api: ReturnType<typeof installDesktopApi>,
  req: McpRendererRequest | ModelPatchRequest,
) => {
  await act(async () => {
    if ('operator' in req) api.mcpMock.requestWrite(req);
    else api.mcpMock.request(req);
  });

  await waitFor(() => {
    expect(api.mcpMock.responses).toHaveLength(1);
  });

  const [response] = api.mcpMock.responses;

  api.mcpMock.responses.length = 0;

  return response!;
};

describe('useMcpBridge', () => {
  it('projects the app state with the document revision', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} report={healthyReport()} />);

    const response = await answerFor(api, request('get_app_state'));

    expect(response).toMatchObject({
      success: true,
      result: {
        isRunning: true,
        activeProject: {
          rootPath: '/models/procurement',
          modelId: 'desktop-fixture',
          documentRevision: 1,
        },
        sensorsSummary: { blockCount: 0, decisionOwedCount: 0 },
      },
    });
  });

  it('filters the domain model by context', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} />);

    const response = await answerFor(
      api,
      request('get_domain_model', {
        contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      }),
    );

    expect(response).toMatchObject({ success: true });
    const result = (
      response as { result: { document: { entities: { id: string }[] } } }
    ).result;

    expect(result.document.entities.map((entity) => entity.id)).toEqual([
      'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      '5afa0590-beb3-53e9-a423-4578e2f61936',
      'bab41fd4-d764-53a0-a8a0-5c0daca7879c',
      '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6',
    ]);
  });

  it('refuses a selection question when nothing is selected', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} />);

    const response = await answerFor(api, request('get_selected_entity'));

    expect(response).toMatchObject({
      success: false,
      error: { code: 'NO_SELECTION' },
    });
  });

  it('returns the selected entity with its fulfillment pair', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    session.select('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    render(<BridgeHarness session={session} />);

    const response = await answerFor(api, request('get_selected_entity'));
    const result = (
      response as {
        result: {
          entity: { id: string };
          context: { id: string };
          fulfillmentPair: { confirmations: unknown[] } | null;
        };
      }
    ).result;

    expect(result.entity.id).toBe('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    expect(result.context.id).toBe('e0d0675e-06b3-5915-af89-0107287723fe');
    expect(result.fulfillmentPair?.confirmations).toHaveLength(1);
  });

  it('replays a main-process write into session history and supports undo', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });
    const before = session.getDocument();

    render(<BridgeHarness session={session} />);

    const response = await answerFor(api, {
      operator: 'update_attribute',
      rationale: '标注请求开始时间',
      patches: [{ op: 'test', path: '', value: before }],
      command: {
        operator: 'update_attribute',
        input: {
          entityId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          attributeName: 'started_at',
          patch: { label: '申请开始时间' },
        },
      },
    });

    expect(response).toMatchObject({
      success: true,
      result: { success: true, appliedCommands: ['update_attribute'] },
    });
    expect(
      session
        .getGraph()
        .attribute('9f790b4d-f91f-59f1-afa0-5408679f49dd', 'started_at')?.label,
    ).toBe('申请开始时间');

    await act(async () => {
      expect(session.acceptReview()).toBe(true);
      expect(session.undo()).toBe(true);
    });
    expect(session.getDocument()).toEqual(before);
  });

  it('reports a rejected patch instead of throwing', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} />);

    const response = await answerFor(api, {
      operator: 'apply_model_patch',
      rationale: '删除被引用的实体',
      patches: [{ op: 'remove', path: '/entities/9999' }],
    });

    expect(response).toMatchObject({
      success: true,
      result: { success: false },
    });
    expect(JSON.stringify(response)).toContain('out-of-bounds array index');
  });

  it('blocks a new MCP write while a review is pending and serves reads at the current revision', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });
    render(<BridgeHarness session={session} />);

    const rename = (label: string) =>
      answerFor(api, {
        operator: 'apply_model_patch',
        rationale: label,
        patches: [{ op: 'replace', path: '/entities/0/label', value: label }],
      });
    expect(await rename('first')).toMatchObject({
      result: { success: true, revision: 2 },
    });
    expect(await rename('blocked')).toMatchObject({
      result: { success: false, revision: 2, error: '请先完成当前修改复核。' },
    });
    const firstTurn = session.getPendingReview()?.turnId;
    expect(firstTurn).toBeTruthy();
    act(() => expect(session.acceptReview()).toBe(true));
    expect(await rename('second')).toMatchObject({
      result: { success: true, revision: 4 },
    });
    expect(session.getPendingReview()?.turnId).not.toBe(firstTurn);
    expect(await answerFor(api, request('get_domain_model'))).toMatchObject({
      result: {
        document: {
          entities: [
            expect.objectContaining({ label: 'second' }),
            ...session.getDocument().entities.slice(1),
          ],
        },
      },
    });
    expect(await answerFor(api, request('get_app_state'))).toMatchObject({
      result: { activeProject: { documentRevision: 4 } },
    });

    act(() => expect(session.acceptReview()).toBe(true));
    const tested = await answerFor(api, {
      operator: 'apply_model_patch',
      rationale: 'assert current identity',
      patches: [{ op: 'test', path: '/entities/0/label', value: 'second' }],
    });
    expect(tested).toMatchObject({ result: { success: true, revision: 5 } });
    const rejected = await answerFor(api, {
      operator: 'apply_model_patch',
      rationale: 'stale snapshot',
      patches: [
        { op: 'replace', path: '/entities/0/label', value: 'must roll back' },
        { op: 'test', path: '/entities/0/id', value: 'stale-id' },
      ],
    });
    expect(rejected).toMatchObject({ result: { success: false, revision: 5 } });
    expect(session.getDocument().entities[0].label).toBe('second');
  });

  it('rejects unexpected fields at the main-process patch boundary', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });
    const before = session.getDocument();
    render(<BridgeHarness session={session} />);
    const response = await answerFor(api, {
      operator: 'apply_model_patch',
      rationale: 'mark a draft',
      patches: [{ op: 'replace', path: '/entities/0/label', value: 'Draft' }],
      extra: true,
    } as ModelPatchRequest);
    expect(response).toMatchObject({ result: { success: false, revision: 1 } });
    expect(session.getDocument()).toBe(before);
    expect(session.canUndo()).toBe(false);
  });

  it('refuses a concurrent write without asking main to consume the ticket', async () => {
    const api = installDesktopApi();
    const commit = vi.spyOn(api.agent, 'commitMcpPatch');
    const session = createModelSession({ document: createDesktopFixture() });
    render(<BridgeHarness session={session} />);
    const unlock = session.lockDocument();
    try {
      const response = await answerFor(api, {
        operator: 'apply_model_patch',
        rationale: 'concurrent',
        patches: [
          { op: 'replace', path: '/entities/0/label', value: 'never applied' },
        ],
      });
      expect(response).toMatchObject({
        result: { success: false, revision: 1 },
      });
      expect(commit).not.toHaveBeenCalled();
      expect(session.canUndo()).toBe(false);
    } finally {
      unlock();
    }
  });

  it('returns null when the canvas is not laid out', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} />);

    const response = await answerFor(api, request('get_capture_rect'));

    expect(response).toMatchObject({ success: true, result: null });
  });

  it('rejects an unknown method without hanging the caller', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} />);

    api.mcpMock.request({
      requestId: 'req-unknown',
      method: 'run_stage_gate' as never,
      payload: null,
    });

    await waitFor(() => {
      expect(api.mcpMock.responses).toHaveLength(1);
    });
    expect(api.mcpMock.responses[0]).toMatchObject({
      success: false,
      error: { code: 'INTERNAL_ERROR' },
    });
  });

  it('toggles screenshot mode on the body element', async () => {
    const api = installDesktopApi();
    const session = createModelSession({ document: createDesktopFixture() });

    render(<BridgeHarness session={session} />);

    api.mcpMock.setCaptureMode(true);

    await waitFor(() => {
      expect(document.body.dataset.evidenceCapture).toBe('true');
    });

    api.mcpMock.setCaptureMode(false);

    await waitFor(() => {
      expect(document.body.dataset.evidenceCapture).toBe('false');
    });
  });
});
