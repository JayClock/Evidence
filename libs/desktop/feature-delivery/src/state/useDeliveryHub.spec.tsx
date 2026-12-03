import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModelSession } from '@evidence-poc/evidence-model-core';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
} from '@evidence-poc/desktop-contracts/delivery';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { liveDeliveryPreview } from '@evidence-poc/desktop-testing/liveDelivery';
import { useDeliveryHub } from './useDeliveryHub';

const setup = () => {
  vi.useFakeTimers();
  const api = installDesktopApi();
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  const request = vi.fn(
    async (input: LiveDeliveryInput): Promise<LiveDeliveryResult> => ({
      success: true,
      analysis: liveDeliveryPreview(input.revision),
    }),
  );
  api.projects.deliveryLivePreview = request;
  const hook = renderHook(() =>
    useDeliveryHub(api.projects, '/models/test', session, base),
  );
  const edit = (label: string, turnId?: string) =>
    session.dispatch(
      {
        operator: 'rename_entity',
        input: {
          entityId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          field: 'label',
          value: label,
        },
      },
      { rationale: 'update-entity', review: turnId ? { turnId } : undefined },
    );
  return { api, base, session, request, hook, edit };
};
const tick = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(150);
  });
};
afterEach(() => vi.useRealTimers());

describe('live delivery subscription', () => {
  it('projects the last accepted document even when a turn stages before the preview timer fires', async () => {
    const { base, session, request, edit } = setup();
    act(() => edit('待审名称', 'turn'));
    await tick();
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]![0].document).toBe(base);

    act(() => session.acceptReview());
    await tick();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1]![0].document).toBe(session.getDocument());
  });

  it('uses the injected transport without a desktop global', async () => {
    const { request, hook } = setup();
    Reflect.deleteProperty(window, 'evidenceAPI');
    await tick();
    expect(request).toHaveBeenCalledOnce();
    expect(hook.result.current.analysis).not.toBeNull();
    hook.unmount();
  });

  it('debounces document changes, ignores selection and retains the opening baseline on undo/redo', async () => {
    const { session, base, request, edit, hook } = setup();
    act(() => {
      edit('changed');
      edit('changed twice');
    });
    expect(request).not.toHaveBeenCalled();
    await tick();
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]![0].baseDocument).toBe(base);
    act(() => session.select('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'));
    await tick();
    expect(request).toHaveBeenCalledOnce();
    act(() => session.undo());
    await tick();
    act(() => session.redo());
    await tick();
    expect(request).toHaveBeenCalledTimes(3);
    expect(hook.result.current.stale).toBe(false);
  });

  it('drops older replies even when they finish during the next debounce interval', async () => {
    const { request, edit, hook } = setup();
    const resolvers: ((result: LiveDeliveryResult) => void)[] = [];
    request.mockImplementation(
      () => new Promise((resolve) => resolvers.push(resolve)),
    );
    await tick();
    act(() => edit('new revision'));
    await act(async () => {
      resolvers[0]!({ success: true, analysis: liveDeliveryPreview(1) });
    });
    expect(hook.result.current.analysis).toBeNull();
    expect(hook.result.current.stale).toBe(true);
    await tick();
    const revision = request.mock.calls[1]![0].revision;
    await act(async () => {
      resolvers[1]!({ success: true, analysis: liveDeliveryPreview(revision) });
    });
    expect(hook.result.current.analysis?.revision).toBe(revision);
  });

  it('clears the preview on failures and cancels timers at unmount', async () => {
    const { request, hook } = setup();
    request.mockRejectedValue(new Error('projection failed'));
    await tick();
    expect(hook.result.current.analysis).toBeNull();
    expect(hook.result.current.error).toBe('projection failed');
    hook.unmount();
    await tick();
    expect(request).toHaveBeenCalledOnce();
    const another = setup();
    another.hook.unmount();
    await tick();
    expect(another.request).not.toHaveBeenCalled();
  });
});

it('applies the saved IPC result and ignores overlapping toggles until it arrives', async () => {
  const { api, hook } = setup();
  let finish!: (result: LiveDeliveryResult) => void;
  const write = vi
    .spyOn(api.projects, 'updateDeliverySelection')
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  await tick();
  act(() => {
    hook.result.current.updateSelection(['optional']);
    hook.result.current.updateSelection([]);
  });
  expect(write).toHaveBeenCalledTimes(1);
  expect(write.mock.calls[0]?.[0]).toMatchObject({
    selectedOptionalRouteIds: ['optional'],
    revision: 2,
    rootPath: '/models/test',
  });
  await act(async () =>
    finish({
      success: true,
      analysis: {
        ...liveDeliveryPreview(2),
        selection: {
          schemaVersion: '1.0',
          selectedOptionalRouteIds: ['optional'],
        },
      },
    }),
  );
  expect(
    hook.result.current.analysis?.selection.selectedOptionalRouteIds,
  ).toEqual(['optional']);
  expect(hook.result.current.loading).toBe(false);
});
