import { editorClientForTest } from '@evidence/desktop-testing/desktopApi';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModelSession } from '@evidence/model-session';
import type {
  LiveDeliveryInput,
  LiveDeliveryResult,
} from '@evidence/desktop-contracts/delivery';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { liveDeliveryPreview } from '@evidence/desktop-testing/liveDelivery';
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
  const client = editorClientForTest(session);
  const hook = renderHook(
    ({ settingsRevision }) =>
      useDeliveryHub(
        api.projects,
        '/models/test',
        client,
        base,
        settingsRevision,
      ),
    { initialProps: { settingsRevision: 0 } },
  );
  const edit = (label: string) =>
    session.dispatch(
      {
        operator: 'upsert_entities',
        input: {
          entities: [{ ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', label }],
        },
      },
      { rationale: 'update-entity' },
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
  it('projects the current applied document even when a change arrives before the preview timer', async () => {
    const { session, request, edit } = setup();
    act(() => edit('已生效的名称'));
    await tick();
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]?.[0].document).toBe(session.getDocument());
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
    expect(
      hook.result.current.modelDiff?.summary.modifiedCount,
    ).toBeGreaterThan(0);
    act(() => session.select('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'));
    await tick();
    expect(request).toHaveBeenCalledOnce();
    act(() => session.undo());
    act(() => session.undo());
    await tick();
    expect(hook.result.current.modelDiff?.summary.modifiedCount).toBe(0);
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

  it('invalidates a late response after delivery settings change and requires a current retry on failure', async () => {
    const { request, hook } = setup();
    let resolveOld: (result: LiveDeliveryResult) => void = () => undefined;
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    );
    await tick();
    hook.rerender({ settingsRevision: 1 });
    await act(async () =>
      resolveOld({ success: true, analysis: liveDeliveryPreview(0) }),
    );
    expect(hook.result.current.analysis).toBeNull();
    expect(hook.result.current.stale).toBe(true);
    request.mockResolvedValueOnce({
      success: true,
      analysis: liveDeliveryPreview(99),
    });
    await tick();
    expect(hook.result.current.error).toBe('API 预览版本不匹配。');
    expect(hook.result.current.stale).toBe(true);
    act(() => hook.result.current.refresh?.());
    await tick();
    expect(hook.result.current.analysis?.revision).toBe(0);
    expect(hook.result.current.stale).toBe(false);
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
