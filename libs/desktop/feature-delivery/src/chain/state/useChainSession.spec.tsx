import { StrictMode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type {
  CallReceipt,
  ChainSnapshot,
  EvidenceChainDebugApi,
} from '@evidence/desktop-contracts/chainDebug';
import { stepsThrough } from './stepsThrough';
import { useChainSession } from './useChainSession';

const stepOf = (ref: string): ChainSnapshot['steps'][number] => ({
  ref,
  entityId: 'order',
  routeId: 'route',
  allowedRoles: [{ ref: 'alternate', label: 'alternate' }],
  roleRef: 'default',
  method: 'POST',
  path: '/orders',
  url: 'http://stub.example/orders',
  navigation: { kind: 'entry', path: '/orders' },
  dependencies: [],
  callback: false,
  inputs: {},
  variables: {},
  caseIds: [],
  receipt: undefined,
});

const step = stepOf('purchase#first');
const empty: ChainSnapshot = {
  flowId: 'purchase',
  steps: [step],
  caseReceipts: {},
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

const failed: CallReceipt = {
  id: 'test/1',
  flow: 'purchase',
  tier: 'happy',
  name: step.ref,
  url: step.url!,
  method: 'POST',
  status: 500,
  expectedStatus: 201,
  passed: false,
  skipped: false,
  errored: false,
  durationMs: 1,
  assertions: [],
  body: undefined,
  captures: {},
  navigation: [],
};

const deniedCase = { stepRef: step.ref, caseId: 'orders.denied' };
const missingCase = { stepRef: step.ref, caseId: 'orders.missing' };
const negativeSnapshot: ChainSnapshot = {
  ...empty,
  steps: [{ ...step, caseIds: [deniedCase.caseId, missingCase.caseId] }],
};
const deniedReceipt: CallReceipt = {
  ...failed,
  flow: deniedCase.caseId,
  status: 403,
  expectedStatus: 403,
  passed: true,
};
const deniedResult = {
  receipt: deniedReceipt,
  snapshot: {
    ...negativeSnapshot,
    caseReceipts: { [deniedCase.caseId]: deniedReceipt },
  },
};

function setup(mode?: 'negative') {
  const initial = { rootPath: '/model', revision: 1, flowId: 'purchase' };
  const api = {
    startSession: vi.fn<EvidenceChainDebugApi['startSession']>(
      async ({ flowId }) => ({ ...empty, flowId }),
    ),
    stopSession: vi.fn<EvidenceChainDebugApi['stopSession']>(
      async () => undefined,
    ),
    resetSession: vi.fn<EvidenceChainDebugApi['resetSession']>(
      async () => empty,
    ),
    invoke: vi.fn<EvidenceChainDebugApi['invoke']>(),
  };
  const focusEntity = vi.fn();
  const render = () =>
    renderHook(
      ({ request }) =>
        useChainSession({ api, enabled: true, request, mode, focusEntity }),
      { initialProps: { request: initial }, wrapper: StrictMode },
    );
  return { api, focusEntity, initial, render };
}

it('walks dependencies and navigation in order without adding unrelated occurrences', () => {
  const parent = stepOf('purchase#parent');
  const unrelated = stepOf('purchase#unrelated');
  const target = {
    ...stepOf('purchase#target'),
    dependencies: [step.ref, 'domain-seed'],
    navigation: { kind: 'follow-location' as const, fromStepRef: parent.ref },
  };
  expect(stepsThrough([step, unrelated, parent, target], target.ref)).toEqual([
    step,
    parent,
    target,
  ]);
});

it('starts once in StrictMode, ignores a double run, and stops once after unmount', async () => {
  const { api, focusEntity, render } = setup();
  const response = deferred<Awaited<ReturnType<typeof api.invoke>>>();
  api.invoke.mockReturnValue(response.promise);
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(empty));
  const input = api.startSession.mock.calls[0]![0];
  expect(api.startSession).toHaveBeenCalledTimes(1);
  act(() => {
    hook.result.current.runTo(step.ref);
    hook.result.current.runTo(step.ref);
  });
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith({
    id: input.id,
    stepRef: step.ref,
  });
  hook.unmount();
  await waitFor(() =>
    expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(input.id),
  );
  response.resolve({ snapshot: empty, receipt: failed });
  await response.promise;
  expect(focusEntity).not.toHaveBeenCalled();
});

it('starts only the final selected flow after the late start has been released', async () => {
  const { api, initial, render } = setup();
  const start = deferred<ChainSnapshot>();
  const stop = deferred<void>();
  const request = { ...initial, revision: 3, flowId: 'final' };
  const finalStep = stepOf('final#first');
  const finalSnapshot = { ...empty, flowId: 'final', steps: [finalStep] };
  api.startSession
    .mockReturnValueOnce(start.promise)
    .mockResolvedValueOnce(finalSnapshot);
  api.stopSession.mockReturnValueOnce(stop.promise);
  const hook = render();
  await waitFor(() => expect(api.startSession).toHaveBeenCalledTimes(1));
  const firstId = api.startSession.mock.calls[0]![0].id;

  await act(async () =>
    hook.rerender({ request: { ...initial, revision: 2, flowId: 'other' } }),
  );
  await act(async () => hook.rerender({ request }));
  expect(hook.result.current.snapshot).toBeUndefined();
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.stopSession).not.toHaveBeenCalled();

  await act(async () => start.resolve(empty));
  expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(firstId);
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(hook.result.current.snapshot).toBeUndefined();
  await act(async () => hook.result.current.runTo(step.ref));
  expect(api.invoke).not.toHaveBeenCalled();

  await act(async () => stop.resolve(undefined));
  expect(hook.result.current.snapshot).toEqual(finalSnapshot);
  expect(hook.result.current.revision).toBe(request.revision);
  expect(api.startSession).toHaveBeenCalledTimes(2);
  expect(api.startSession).toHaveBeenLastCalledWith(
    expect.objectContaining(request),
  );
  expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(firstId);
  expect(api.stopSession.mock.invocationCallOrder[0]).toBeLessThan(
    api.startSession.mock.invocationCallOrder[1]!,
  );

  const finalId = api.startSession.mock.calls[1]![0].id;
  const receipt = {
    ...failed,
    name: finalStep.ref,
    flow: request.flowId,
    passed: true,
    status: 201,
  };
  api.invoke.mockResolvedValueOnce({ receipt, snapshot: finalSnapshot });
  await act(async () => hook.result.current.runTo(finalStep.ref));
  expect(finalId).not.toBe(firstId);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith({
    id: finalId,
    stepRef: finalStep.ref,
  });
});

it('releases a start that finishes after unmount even when the drawer stays closed', async () => {
  const { api, render } = setup();
  const start = deferred<ChainSnapshot>();
  api.startSession.mockReturnValueOnce(start.promise);
  const hook = render();
  await waitFor(() => expect(api.startSession).toHaveBeenCalledTimes(1));
  const id = api.startSession.mock.calls[0]![0].id;

  await act(async () => hook.unmount());
  expect(api.stopSession).not.toHaveBeenCalled();
  await act(async () => start.resolve(empty));

  expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(id);
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.invoke).not.toHaveBeenCalled();
});

it('waits for release before opening the same flow on the same API after remount', async () => {
  const { api, render } = setup();
  const start = deferred<ChainSnapshot>();
  const stop = deferred<void>();
  api.startSession.mockReturnValueOnce(start.promise);
  api.stopSession.mockReturnValueOnce(stop.promise);
  const first = render();
  await waitFor(() => expect(api.startSession).toHaveBeenCalledTimes(1));
  const firstId = api.startSession.mock.calls[0]![0].id;

  first.unmount();
  const reopened = render();
  await act(async () => reopened.result.current.runTo(step.ref));
  expect(reopened.result.current.snapshot).toBeUndefined();
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.stopSession).not.toHaveBeenCalled();
  expect(api.invoke).not.toHaveBeenCalled();
  await act(async () =>
    start.resolve({ ...empty, steps: [{ ...step, receipt: failed }] }),
  );
  expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(firstId);
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(reopened.result.current.snapshot).toBeUndefined();

  await act(async () => stop.resolve(undefined));
  expect(reopened.result.current.snapshot).toEqual(empty);
  expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(firstId);
  expect(api.startSession).toHaveBeenCalledTimes(2);
  const reopenedId = api.startSession.mock.calls[1]![0].id;
  expect(reopenedId).not.toBe(firstId);
  expect(api.invoke).not.toHaveBeenCalled();

  reopened.unmount();
  await waitFor(() =>
    expect(api.stopSession.mock.calls).toEqual([[firstId], [reopenedId]]),
  );
});

it('does not start the replacement when releasing the current session fails', async () => {
  const { api, initial, render } = setup();
  const stopped = deferred<void>();
  api.stopSession.mockImplementationOnce(async () => {
    await stopped.promise;
    throw new Error('stop failed');
  });
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(empty));
  await act(async () =>
    hook.rerender({ request: { ...initial, revision: 2 } }),
  );
  await act(async () => stopped.resolve());
  expect(hook.result.current.error).toContain('释放失败');
  expect(hook.result.current.snapshot).toBeUndefined();
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.invoke).not.toHaveBeenCalled();
});

it('drops a late reset after reopening the same path and revision with a new handle', async () => {
  const { api, initial, focusEntity } = setup();
  const reset = deferred<ChainSnapshot>();
  api.resetSession.mockReturnValueOnce(reset.promise);
  const hook = renderHook(
    (workspaceId: string) =>
      useChainSession({
        api,
        enabled: true,
        workspaceId,
        request: initial,
        focusEntity,
      }),
    { initialProps: 'first' },
  );
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(empty));
  const old = hook.result.current;
  act(() => old.reset());
  await act(async () => hook.rerender('second'));
  expect(api.stopSession).toHaveBeenCalledExactlyOnceWith(
    api.startSession.mock.calls[0]![0].id,
  );
  expect(api.startSession).toHaveBeenCalledTimes(2);
  act(() => hook.result.current.setRole(step.ref, 'alternate'));
  await act(async () => reset.resolve(negativeSnapshot));
  expect(hook.result.current.snapshot).toEqual(empty);
  expect(hook.result.current.roleOf(step)).toBe('alternate');
  expect(hook.result.current.resetVersion).toBe(old.resetVersion);
});

it('shows a startup failure and opens a usable session only after reconnect', async () => {
  const { api, initial, render } = setup();
  api.startSession.mockRejectedValueOnce(new Error('Failed to open model'));
  const hook = render();
  await waitFor(() => expect(hook.result.current.error).toContain('启动失败'));
  expect(hook.result.current.snapshot).toBeUndefined();
  expect(hook.result.current.busy).toBe(false);

  hook.rerender({ request: { ...initial } });
  await act(async () => hook.result.current.runTo(step.ref));
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.invoke).not.toHaveBeenCalled();
  expect(hook.result.current.error).toContain('启动失败');

  await act(async () => hook.result.current.reconnect());
  expect(hook.result.current.snapshot).toEqual(empty);
  expect(hook.result.current.error).toBeUndefined();
  expect(api.startSession).toHaveBeenCalledTimes(2);
  expect(api.invoke).not.toHaveBeenCalled();

  const firstId = api.startSession.mock.calls[0]![0].id;
  const retryId = api.startSession.mock.calls[1]![0].id;
  expect(retryId).not.toBe(firstId);
  api.invoke.mockResolvedValueOnce({
    receipt: { ...failed, passed: true, status: 201 },
    snapshot: empty,
  });
  await act(async () => hook.result.current.runTo(step.ref));
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith({
    id: retryId,
    stepRef: step.ref,
  });
});

it('ignores receipts from the old target and clears role choices on reset', async () => {
  const { api, focusEntity, render } = setup();
  const response = deferred<Awaited<ReturnType<typeof api.invoke>>>();
  api.invoke.mockReturnValue(response.promise);
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(empty));
  act(() => {
    hook.result.current.setRole(step.ref, 'alternate');
    hook.result.current.runTo(step.ref);
  });
  expect(api.invoke).toHaveBeenCalledWith(
    expect.objectContaining({ roleRef: 'alternate' }),
  );
  const target = { mode: 'backend' as const, baseUrl: 'https://test.example' };
  act(() => hook.result.current.setTarget(target));
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(empty));
  expect(api.startSession).toHaveBeenLastCalledWith(
    expect.objectContaining({ target }),
  );
  await act(async () => {
    response.resolve({
      snapshot: { ...empty, steps: [{ ...step, receipt: failed }] },
      receipt: failed,
    });
  });
  expect(hook.result.current.snapshot).toEqual(empty);
  expect(focusEntity).not.toHaveBeenCalled();
  act(() => hook.result.current.setRole(step.ref, 'alternate'));
  expect(hook.result.current.roleOf(step)).toBe('alternate');
  await act(async () => hook.result.current.reset());
  expect(hook.result.current.roleOf(step)).toBe('default');
});

it('keeps a negative receipt only for the current revision and session until reset', async () => {
  const { api, initial, render } = setup();
  const caseId = 'rule.case';
  const current = { ...empty, steps: [{ ...step, caseIds: [caseId] }] };
  const receipt = {
    ...failed,
    flow: caseId,
    status: 403,
    expectedStatus: 403,
    passed: true,
  };
  const response = {
    receipt,
    snapshot: { ...current, caseReceipts: { [caseId]: receipt } },
  };
  const late = deferred<typeof response>();
  api.startSession.mockResolvedValue(current);
  api.resetSession.mockResolvedValue(current);
  api.invoke.mockReturnValueOnce(late.promise).mockResolvedValue(response);
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(current));
  const request = { stepRef: step.ref, caseId };
  act(() => hook.result.current.invoke([request]));
  hook.rerender({ request: { ...initial, revision: 2 } });
  expect(hook.result.current.snapshot).toBeUndefined();
  await waitFor(() =>
    expect(api.startSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ revision: 2 }),
    ),
  );
  await act(async () => late.resolve(response));
  expect(hook.result.current.snapshot?.caseReceipts).toEqual({});

  await act(async () => hook.result.current.invoke([request]));
  expect(hook.result.current.snapshot?.caseReceipts).toEqual({
    [caseId]: receipt,
  });
  expect(hook.result.current.snapshot?.steps[0]?.receipt).toBeUndefined();
  await act(async () => hook.result.current.reset());
  expect(hook.result.current.snapshot?.caseReceipts).toEqual({});
  hook.rerender({
    request: { ...initial, revision: 2, rootPath: '/other-model' },
  });
  expect(hook.result.current.snapshot).toBeUndefined();
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(current));
  expect(api.invoke).toHaveBeenCalledTimes(2);
  expect(api.invoke.mock.calls[0]![0].id).not.toBe(
    api.invoke.mock.calls[1]![0].id,
  );
});

it('resets after the active prerequisite settles and discards its late receipt', async () => {
  const { api, focusEntity, render } = setup();
  const target = { ...stepOf('purchase#target'), dependencies: [step.ref] };
  const snapshot = { ...empty, steps: [step, target] };
  const receipt = { ...failed, passed: true, status: 201 };
  const completed = {
    receipt,
    snapshot: { ...snapshot, steps: [{ ...step, receipt }, target] },
  };
  const response = deferred<typeof completed>();
  const reset = deferred<ChainSnapshot>();
  api.startSession.mockResolvedValue(snapshot);
  api.invoke.mockReturnValueOnce(response.promise);
  api.resetSession.mockReturnValueOnce(reset.promise);
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(snapshot));
  const id = api.startSession.mock.calls[0]![0].id;
  const version = hook.result.current.resetVersion;

  act(() => {
    hook.result.current.setRole(step.ref, 'alternate');
    hook.result.current.runTo(target.ref);
  });
  const firstCall = {
    id,
    stepRef: step.ref,
    prerequisite: true,
    roleRef: 'alternate',
  };
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  expect(hook.result.current.roleOf(step)).toBe('alternate');
  expect(hook.result.current.report?.targetRef).toBe(target.ref);

  await act(async () => hook.result.current.reset());
  expect(api.resetSession).not.toHaveBeenCalled();
  await act(async () => response.resolve(completed));
  expect(api.resetSession).toHaveBeenCalledExactlyOnceWith(id);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  expect(hook.result.current.snapshot?.steps[0]?.receipt).toBeUndefined();
  expect(hook.result.current.report?.rows[0]?.receipt).toBeUndefined();
  expect(focusEntity).not.toHaveBeenCalled();

  await act(async () => reset.resolve(snapshot));
  expect(hook.result.current.snapshot).toEqual(snapshot);
  expect(hook.result.current.roleOf(step)).toBe('default');
  expect(hook.result.current.report).toBeUndefined();
  expect(hook.result.current.resetVersion).toBe(version + 1);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
});

it('discards a late negative result and its callback when resetting a batch', async () => {
  const { api, render } = setup('negative');
  const response = deferred<typeof deniedResult>();
  const reset = deferred<ChainSnapshot>();
  const onResult = vi.fn();
  api.startSession.mockResolvedValue(negativeSnapshot);
  api.invoke.mockReturnValueOnce(response.promise);
  api.resetSession.mockReturnValueOnce(reset.promise);
  const hook = render();
  await waitFor(() =>
    expect(hook.result.current.snapshot).toEqual(negativeSnapshot),
  );
  const id = api.startSession.mock.calls[0]![0].id;
  const firstCall = { id, ...deniedCase };

  act(() => hook.result.current.invoke([deniedCase, missingCase], onResult));
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  await act(async () => hook.result.current.reset());
  expect(api.resetSession).not.toHaveBeenCalled();

  await act(async () => response.resolve(deniedResult));
  expect(api.resetSession).toHaveBeenCalledExactlyOnceWith(id);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  expect(
    hook.result.current.snapshot?.caseReceipts[deniedCase.caseId],
  ).toBeUndefined();
  expect(onResult).not.toHaveBeenCalled();

  await act(async () => reset.resolve(negativeSnapshot));
  expect(hook.result.current.snapshot).toEqual(negativeSnapshot);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  expect(onResult).not.toHaveBeenCalled();
});

it('stops a negative batch if one concurrent request has an unknown result', async () => {
  const { api, render } = setup('negative');
  api.startSession.mockResolvedValue(negativeSnapshot);
  api.invoke.mockResolvedValueOnce({
    snapshot: negativeSnapshot,
    receipt: {
      ...failed,
      status: undefined,
      errored: true,
      resultUnknown: true,
    },
  });
  const hook = render();
  await waitFor(() =>
    expect(hook.result.current.snapshot).toEqual(negativeSnapshot),
  );
  await act(async () => hook.result.current.invoke([missingCase, deniedCase]));
  expect(api.invoke).toHaveBeenCalledTimes(1);
  expect(hook.result.current.error).toContain('结果未知');
});
it('continues a negative batch after a local preflight error without claiming an unknown result', async () => {
  const { api, render } = setup('negative');
  api.startSession.mockResolvedValue(negativeSnapshot);
  api.invoke
    .mockResolvedValueOnce({
      snapshot: negativeSnapshot,
      receipt: {
        ...failed,
        status: undefined,
        errored: true,
        failureDetails: 'Missing primary auth profile',
      },
    })
    .mockResolvedValueOnce(deniedResult);
  const hook = render();
  await waitFor(() =>
    expect(hook.result.current.snapshot).toEqual(negativeSnapshot),
  );
  await act(async () => hook.result.current.invoke([missingCase, deniedCase]));
  expect(api.invoke.mock.calls.map(([input]) => input.caseId)).toEqual([
    missingCase.caseId,
    deniedCase.caseId,
  ]);
  expect(hook.result.current.error).toBeUndefined();
  expect(hook.result.current.snapshot?.caseReceipts).toEqual(
    deniedResult.snapshot.caseReceipts,
  );
});
it('requires explicit reconnect and a fresh command after a negative disconnection', async () => {
  const { api, render } = setup('negative');
  const disconnected = deferred<void>();
  const onResult = vi.fn();
  api.startSession.mockResolvedValue(negativeSnapshot);
  api.invoke.mockImplementationOnce(async () => {
    await disconnected.promise;
    throw new Error('CLI_DISCONNECTED');
  });
  const hook = render();
  await waitFor(() =>
    expect(hook.result.current.snapshot).toEqual(negativeSnapshot),
  );
  const firstId = api.startSession.mock.calls[0]![0].id;
  const firstCall = { id: firstId, ...deniedCase };

  act(() => hook.result.current.invoke([deniedCase, missingCase], onResult));
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  await act(async () => disconnected.resolve(undefined));
  expect(hook.result.current.error).toContain('结果未知');
  expect(onResult).not.toHaveBeenCalled();

  await act(async () => hook.result.current.invoke([missingCase], onResult));
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  expect(hook.result.current.error).toContain('结果未知');

  await act(async () => hook.result.current.reconnect());
  expect(api.startSession).toHaveBeenCalledTimes(2);
  expect(hook.result.current.snapshot).toEqual(negativeSnapshot);
  expect(hook.result.current.error).toBeUndefined();
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(firstCall);
  expect(onResult).not.toHaveBeenCalled();

  const newId = api.startSession.mock.calls[1]![0].id;
  expect(newId).not.toBe(firstId);
  api.invoke.mockResolvedValueOnce(deniedResult);
  await act(async () => hook.result.current.invoke([deniedCase], onResult));
  expect(api.invoke.mock.calls).toEqual([
    [firstCall],
    [{ id: newId, ...deniedCase }],
  ]);
  expect(hook.result.current.snapshot?.caseReceipts).toEqual(
    deniedResult.snapshot.caseReceipts,
  );
  expect(onResult).toHaveBeenCalledExactlyOnceWith(deniedCase, deniedReceipt);
});

it('retains the instructed target and marks unattempted downstream steps after failure', async () => {
  const { api, focusEntity, render } = setup();
  const target = { ...stepOf('purchase#target'), dependencies: [step.ref] };
  const initial = { ...empty, steps: [step, target] };
  api.startSession.mockResolvedValue(initial);
  api.invoke.mockResolvedValueOnce({ receipt: failed, snapshot: initial });
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  act(() => hook.result.current.runTo(target.ref));
  await waitFor(() =>
    expect(hook.result.current.report?.stop?.kind).toBe('receipt'),
  );
  expect(hook.result.current.report).toMatchObject({
    revision: 1,
    targetRef: target.ref,
    stop: { stepRef: step.ref, reveal: true },
    rows: [{ ref: step.ref, receipt: failed }, { ref: target.ref }],
  });
  expect(hook.result.current.report?.rows[1]?.receipt).toBeUndefined();
  expect(api.invoke).toHaveBeenCalledOnce();
  expect(focusEntity).toHaveBeenCalledExactlyOnceWith(
    initial.flowId,
    step.ref,
    step.entityId,
  );
});

it.each([
  { ...failed, status: 201, failureDetails: 'expected 4500, received 4499' },
  {
    ...failed,
    status: undefined,
    errored: true,
    resultUnknown: true as const,
    failureDetails: 'connection lost',
  },
])(
  'does not replay a prerequisite write with receipt $failureDetails',
  async (receipt) => {
    const { api, render } = setup();
    const target = { ...stepOf('purchase#target'), dependencies: [step.ref] };
    const initial = { ...empty, steps: [step, target] };
    const attempted = {
      ...empty,
      steps: [{ ...step, receipt, writeAttempted: true as const }, target],
    };
    api.startSession.mockResolvedValue(initial);
    api.invoke.mockResolvedValueOnce({ receipt, snapshot: attempted });
    const hook = render();
    await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
    await act(async () => hook.result.current.runTo(target.ref));
    expect(hook.result.current.snapshot).toEqual(attempted);
    if (receipt.errored)
      expect(hook.result.current.error).toContain('结果未知');
    else expect(hook.result.current.error).toBeUndefined();

    await act(async () => hook.result.current.runTo(target.ref));
    expect(hook.result.current.report).toMatchObject({
      stop: {
        stepRef: step.ref,
        kind: 'receipt',
        message: receipt.failureDetails,
      },
      rows: [{ ref: step.ref, reused: true, receipt }, { ref: target.ref }],
    });
    expect(hook.result.current.report?.rows[1]?.receipt).toBeUndefined();
    expect(api.invoke).toHaveBeenCalledOnce();

    const retried = {
      ...receipt,
      passed: true,
      status: 201,
      errored: false,
      resultUnknown: undefined,
      failureDetails: undefined,
    };
    api.invoke.mockResolvedValueOnce({
      receipt: retried,
      snapshot: { ...empty, steps: [{ ...step, receipt: retried }, target] },
    });
    await act(async () => hook.result.current.runTo(step.ref));
    expect(hook.result.current.report?.rows[0]?.receipt).toEqual(retried);
    expect(api.invoke.mock.calls.map(([input]) => input.stepRef)).toEqual([
      step.ref,
      step.ref,
    ]);
  },
);

it.each([
  { ...failed, status: 503 },
  { ...failed, status: undefined, errored: true },
  { ...failed, status: 201, passed: true },
])(
  'stops after rereading a prerequisite of an attempted write with status $status',
  async (receipt) => {
    const { api, render } = setup();
    const read = { ...stepOf('purchase#discover'), method: 'GET' as const };
    const write = { ...step, dependencies: [read.ref] };
    const target = { ...stepOf('purchase#bill'), dependencies: [step.ref] };
    const readReceipt = {
      ...failed,
      method: 'GET' as const,
      status: 200,
      passed: true,
    };
    const currentRead = { ...read, receipt: readReceipt };
    const attempted = { ...write, writeAttempted: true as const };
    const ready = { ...empty, steps: [currentRead, write, target] };
    const invalidated = { ...empty, steps: [currentRead, attempted, target] };
    api.startSession.mockResolvedValue({
      ...empty,
      steps: [currentRead, { ...attempted, receipt }, target],
    });
    api.invoke.mockResolvedValueOnce({
      receipt: readReceipt,
      snapshot: invalidated,
    });
    const hook = render();
    await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());

    await act(async () => hook.result.current.runTo(read.ref));
    await act(async () => hook.result.current.runTo(target.ref));
    expect(hook.result.current.report).toMatchObject({
      stop: { stepRef: write.ref, kind: 'preflight' },
      rows: [
        { ref: read.ref, reused: true },
        { ref: write.ref },
        { ref: target.ref },
      ],
    });
    expect(hook.result.current.report?.rows[1]?.receipt).toBeUndefined();
    expect(hook.result.current.report?.rows[1]?.reused).toBeUndefined();
    expect(api.invoke.mock.calls.map(([input]) => input.stepRef)).toEqual([
      read.ref,
    ]);

    api.invoke.mockResolvedValueOnce({ receipt, snapshot: invalidated });
    await act(async () => hook.result.current.runTo(write.ref));
    expect(api.invoke.mock.lastCall?.[0]).toEqual({
      id: expect.any(String),
      stepRef: write.ref,
    });

    api.resetSession.mockResolvedValue(ready);
    await act(async () => hook.result.current.reset());
    api.invoke.mockResolvedValueOnce({
      receipt: failed,
      snapshot: invalidated,
    });
    await act(async () => hook.result.current.runTo(target.ref));
    expect(api.invoke.mock.lastCall?.[0]).toEqual({
      id: expect.any(String),
      stepRef: write.ref,
      prerequisite: true,
    });
  },
);

it('requires an explicit rerun to change the identity of a completed prerequisite write', async () => {
  const { api, render } = setup();
  const target = { ...stepOf('purchase#target'), dependencies: [step.ref] };
  const receipt = { ...failed, passed: true, status: 201 };
  api.startSession.mockResolvedValue({
    ...empty,
    steps: [{ ...step, receipt, writeAttempted: true }, target],
  });
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  await act(async () => {
    hook.result.current.setRole(step.ref, 'alternate');
    hook.result.current.runTo(target.ref);
  });
  expect(hook.result.current.report).toMatchObject({
    stop: { stepRef: step.ref, kind: 'preflight' },
    rows: [{ ref: step.ref, reused: true, receipt }, { ref: target.ref }],
  });
  expect(api.invoke).not.toHaveBeenCalled();
});

it('does not continue a run after its drawer is hidden, or replay on reconnect', async () => {
  const { api, focusEntity, initial } = setup();
  const target = { ...stepOf('purchase#target'), dependencies: [step.ref] };
  const snapshot = { ...empty, steps: [step, target] };
  const response = deferred<Awaited<ReturnType<typeof api.invoke>>>();
  api.startSession.mockResolvedValue(snapshot);
  api.invoke.mockReturnValue(response.promise);
  const hook = renderHook(
    ({ visible }) =>
      useChainSession({
        api,
        request: initial,
        enabled: true,
        visible,
        focusEntity,
      }),
    { initialProps: { visible: true } },
  );
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  act(() => hook.result.current.runTo(target.ref));
  hook.rerender({ visible: false });
  await act(async () =>
    response.resolve({ snapshot, receipt: { ...failed, passed: true } }),
  );
  expect(api.invoke).toHaveBeenCalledOnce();
  expect(focusEntity).not.toHaveBeenCalled();
  hook.rerender({ visible: true });
  act(() => hook.result.current.reconnect());
  expect(hook.result.current.snapshot).toBeUndefined();
  await waitFor(() => expect(api.startSession).toHaveBeenCalledTimes(2));
  expect(api.invoke).toHaveBeenCalledOnce();
});

it('keeps the real chain session and its receipt across a dictionary handoff', async () => {
  const { api, focusEntity, initial } = setup();
  const hook = renderHook(
    ({ visible, mode }) =>
      useChainSession({
        api,
        request: initial,
        enabled: true,
        visible,
        mode,
        focusEntity,
      }),
    {
      initialProps: {
        visible: true,
        mode: 'positive' as 'positive' | 'sample',
      },
    },
  );
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  const backend = {
    mode: 'backend',
    baseUrl: 'http://backend.example',
  } as const;
  act(() => hook.result.current.setTarget(backend));
  await waitFor(() =>
    expect(api.startSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ target: backend }),
    ),
  );
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  const receipt = { ...failed, passed: true };
  const completed = { ...empty, steps: [{ ...step, receipt }] };
  api.invoke.mockResolvedValueOnce({ receipt, snapshot: completed });
  act(() => hook.result.current.runTo(step.ref));
  await waitFor(() => expect(hook.result.current.snapshot).toEqual(completed));
  const invocation = api.invoke.mock.calls[0]![0];
  expect(api.startSession).toHaveBeenCalledTimes(2);
  expect(api.stopSession).toHaveBeenCalledTimes(1);

  hook.rerender({ visible: false, mode: 'positive' });
  hook.rerender({ visible: true, mode: 'sample' });
  hook.rerender({ visible: false, mode: 'sample' });
  hook.rerender({ visible: true, mode: 'positive' });

  expect(hook.result.current.snapshot).toEqual(completed);
  expect(hook.result.current.report?.rows[0]?.receipt).toEqual(receipt);
  expect(api.startSession).toHaveBeenCalledTimes(2);
  expect(api.stopSession).toHaveBeenCalledTimes(1);
  expect(api.invoke).toHaveBeenCalledExactlyOnceWith(invocation);
  expect(api.resetSession).not.toHaveBeenCalled();
});

it('shows an invocation error and waits for an explicit retry', async () => {
  const { api, render } = setup();
  api.invoke.mockRejectedValueOnce(new Error('Session expired'));
  api.invoke.mockResolvedValueOnce({
    snapshot: empty,
    receipt: { ...failed, passed: true },
  });
  const hook = render();
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  act(() => hook.result.current.runTo(step.ref));
  await waitFor(() =>
    expect(hook.result.current.report?.stop).toMatchObject({
      kind: 'error',
      message: 'Session expired',
    }),
  );
  expect(hook.result.current.error).toContain('结果未知');
  expect(api.startSession).toHaveBeenCalledTimes(1);
  expect(api.invoke).toHaveBeenCalledOnce();
  await act(async () => hook.result.current.reconnect());
  await waitFor(() => expect(hook.result.current.snapshot).toBeDefined());
  expect(api.startSession).toHaveBeenCalledTimes(2);
  expect(hook.result.current.error).toBeUndefined();
  expect(api.invoke).toHaveBeenCalledOnce();
  act(() => hook.result.current.runTo(step.ref));
  await waitFor(() => expect(api.invoke).toHaveBeenCalledTimes(2));
  expect(api.invoke.mock.calls[1]?.[0].id).not.toBe(
    api.invoke.mock.calls[0]?.[0].id,
  );
});
