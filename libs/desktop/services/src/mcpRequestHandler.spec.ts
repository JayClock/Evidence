import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { expect, it, vi } from 'vitest';
import { createMcpRequestHandler } from './mcpRequestHandler.js';

const setup = () => {
  const result = { value: { model: 'live' } };
  const readSession = vi.fn(async () => result);
  const commitOperator = vi.fn(async () => ({
    success: true as const,
    appliedCommands: [],
    createdIds: [],
    createdEntities: [],
    revision: 2,
    undoable: true,
    diagnostics: [],
  }));
  const renderer = vi.fn(async () => ({
    x: 24,
    y: 24,
    width: 320,
    height: 120,
  }));
  const capture = vi.fn(async () => ({
    width: 320,
    height: 120,
    data: 'ZmFrZQ==',
  }));
  const onCall = vi.fn();
  return { result, readSession, commitOperator, renderer, capture, onCall };
};

it('routes to the session, writer or canvas without asking the canvas for model state', async () => {
  const deps = setup();
  const handle = createMcpRequestHandler(deps);
  const read = { method: 'get_domain_model', includeRules: false } as const;
  await expect(handle(read)).resolves.toBe(deps.result);
  const request = {
    operator: 'update_model_manifest',
    command: { operator: 'update_model_manifest', input: { name: 'updated' } },
    rationale: '修改名称',
    baseline: createEmptyDomainModel(),
  } as const;
  await handle({
    method: 'commit_model_operator',
    request,
  });
  expect(deps.commitOperator).toHaveBeenCalledWith(request);
  expect(deps.readSession).toHaveBeenCalledExactlyOnceWith(read);
  expect(deps.renderer).not.toHaveBeenCalled();
  await expect(
    handle({ method: 'get_canvas_screenshot' }),
  ).resolves.toMatchObject({ data: 'ZmFrZQ==', mimeType: 'image/png' });
  expect(deps.renderer).toHaveBeenCalledExactlyOnceWith('get_capture_rect', {
    targetNodeId: undefined,
  });
  expect(deps.capture).toHaveBeenCalledWith({
    x: 24,
    y: 24,
    width: 320,
    height: 120,
  });
  expect(deps.onCall.mock.calls).toEqual([
    ['get_domain_model'],
    ['commit_model_operator'],
    ['get_canvas_screenshot'],
  ]);
});

it('reports no active project without misreporting the host as down', async () => {
  const handle = createMcpRequestHandler({
    ...setup(),
    readSession: undefined,
    renderer: async () => null,
  });
  await expect(handle({ method: 'get_app_state' })).resolves.toMatchObject({
    isRunning: true,
    activeProject: null,
  });
  await expect(
    handle({ method: 'run_stage_gate', target: 'api' }),
  ).rejects.toMatchObject({ code: 'NO_ACTIVE_PROJECT' });
  await expect(
    handle({ method: 'get_canvas_screenshot' }),
  ).rejects.toMatchObject({ code: 'SCREENSHOT_FAILED' });
});
