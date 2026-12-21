import { editorClientForTest } from '@evidence/desktop-testing/desktopApi';
import { act, renderHook } from '@testing-library/react';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { StrictMode, type PropsWithChildren } from 'react';
import type { WorkspaceRevisionQuery } from '@evidence/desktop-contracts/ipc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModelSession } from '@evidence/model-session';
import type { LiveDeliveryResult } from '@evidence/desktop-contracts/delivery';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { liveDeliveryPreview } from '@evidence/desktop-testing/liveDelivery';
import { useDeliveryHub } from './useDeliveryHub';

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
};

const setup = () => {
  vi.useFakeTimers();
  const api = installDesktopApi();
  const base = createDesktopFixture();
  const session = createModelSession({ document: base });
  const request = vi.fn(
    async (input: WorkspaceRevisionQuery): Promise<LiveDeliveryResult> => ({
      success: true,
      analysis: liveDeliveryPreview(input.revision),
    }),
  );
  api.projects.deliveryLivePreview = request;
  const client = editorClientForTest(session);
  const queryClient = new QueryClient();
  const initialProps = {
    settingsRevision: 0,
    baseline: base,
    handle: 'opened' as string | undefined,
  };
  const wrapper = ({ children }: PropsWithChildren) => (
    <StrictMode>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </StrictMode>
  );
  const observe = () =>
    renderHook(
      ({ settingsRevision, baseline, handle }) =>
        useDeliveryHub(
          api.projects,
          '/models/test',
          handle,
          client,
          baseline,
          settingsRevision,
        ),
      { initialProps, wrapper },
    );
  const hook = observe();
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
  return {
    api,
    session,
    client,
    request,
    hook,
    edit,
    queryClient,
    initialProps,
    observe,
  };
};
const tick = async (ms = 150) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
};
afterEach(() => vi.useRealTimers());

describe('live delivery subscription', () => {
  it('projects the current applied document even when a change arrives before the preview timer', async () => {
    const { client, request, edit } = setup();
    act(() => edit('已生效的名称'));
    await tick();
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenLastCalledWith({
      rootPath: '/models/test',
      revision: client.revision(),
    });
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
    const { session, client, request, edit, hook } = setup();
    act(() => {
      edit('changed');
      edit('changed twice');
    });
    expect(request).not.toHaveBeenCalled();
    await tick();
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenLastCalledWith({
      rootPath: '/models/test',
      revision: client.revision(),
    });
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

  it('keeps the new revision current when the old response arrives last', async () => {
    const { request, edit, hook, client } = setup();
    const old = deferred<LiveDeliveryResult>();
    request.mockReturnValueOnce(old.promise);
    await tick();
    act(() => edit('new revision'));
    expect(hook.result.current.analysis).toBeNull();
    expect(hook.result.current.stale).toBe(true);
    await tick();
    const revision = client.revision();
    expect(hook.result.current.analysis?.revision).toBe(revision);
    old.resolve({ success: true, analysis: liveDeliveryPreview(0) });
    await tick(0);
    expect(hook.result.current.analysis?.revision).toBe(revision);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('clears closed and disconnected scopes and rejects a late result after reopening the same path and revision', async () => {
    const { request, hook, queryClient, initialProps } = setup();
    const old = deferred<LiveDeliveryResult>();
    request.mockReturnValueOnce(old.promise);
    await tick();
    hook.rerender({ ...initialProps, handle: undefined });
    expect(
      queryClient.getQueriesData({ queryKey: ['delivery.preview', 'opened'] }),
    ).toEqual([]);
    expect(hook.result.current.analysis).toBeNull();
    request.mockResolvedValueOnce({
      success: true,
      analysis: { ...liveDeliveryPreview(0), modelDigest: 'reopened' },
    });
    hook.rerender({ ...initialProps, handle: 'reopened' });
    await tick();
    expect(hook.result.current.analysis?.modelDigest).toBe('reopened');
    old.resolve({
      success: true,
      analysis: { ...liveDeliveryPreview(0), modelDigest: 'closed' },
    });
    await tick(0);
    expect(hook.result.current.analysis?.modelDigest).toBe('reopened');
    expect(request.mock.calls).toEqual([
      [{ rootPath: '/models/test', revision: 0 }],
      [{ rootPath: '/models/test', revision: 0 }],
    ]);
    hook.unmount();
    expect(
      queryClient.getQueriesData({
        queryKey: ['delivery.preview', 'reopened'],
      }),
    ).toEqual([]);
  });

  it('deduplicates observers and ignores focus and reconnect, then explicitly refreshes without hiding the previous preview', async () => {
    const { api, request, hook, observe } = setup();
    const other = observe();
    await tick();
    const previous = hook.result.current.analysis;
    expect(previous).not.toBeNull();
    expect(other.result.current.analysis).toBe(previous);
    expect(request).toHaveBeenCalledOnce();
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
    });
    await tick();
    expect(request).toHaveBeenCalledOnce();
    const refresh = deferred<LiveDeliveryResult>();
    request.mockReturnValueOnce(refresh.promise);
    act(() => {
      hook.result.current.refresh?.();
      other.result.current.refresh?.();
    });
    await tick(0);
    expect(hook.result.current.analysis).toBe(previous);
    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.stale).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
    refresh.resolve({
      success: true,
      analysis: { ...liveDeliveryPreview(0), modelDigest: 'refreshed' },
    });
    await tick(0);
    expect(hook.result.current.analysis?.modelDigest).toBe('refreshed');
    expect(hook.result.current.loading).toBe(false);
    expect(hook.result.current.stale).toBe(false);
    expect(api.calls.persistence).toEqual([]);
    expect(api.calls.prompt).toEqual([]);
    expect(api.calls.triggerSensors).toEqual([]);
  });

  it('keeps a pending preview and supports refresh when another observer leaves', async () => {
    const { request, hook, observe, queryClient } = setup();
    const initial = deferred<LiveDeliveryResult>();
    request.mockReturnValueOnce(initial.promise);
    const other = observe();
    await tick();
    expect(request).toHaveBeenCalledOnce();
    other.unmount();
    initial.resolve({ success: true, analysis: liveDeliveryPreview(0) });
    await tick(0);
    const previous = hook.result.current.analysis;
    expect(previous?.revision).toBe(0);

    const returning = observe();
    await tick();
    expect(returning.result.current.analysis).toBe(previous);
    returning.unmount();
    request.mockResolvedValueOnce({
      success: true,
      analysis: { ...liveDeliveryPreview(0), modelDigest: 'still-observed' },
    });
    act(() => hook.result.current.refresh?.());
    await tick(0);
    expect(request).toHaveBeenCalledTimes(2);
    expect(hook.result.current.analysis?.modelDigest).toBe('still-observed');
    hook.unmount();
    expect(
      queryClient.getQueriesData({ queryKey: ['delivery.preview', 'opened'] }),
    ).toEqual([]);
  });

  it('evicts a successful preview on disconnect and rejects its pending refresh', async () => {
    const { request, hook, queryClient, initialProps } = setup();
    await tick();
    expect(hook.result.current.analysis).not.toBeNull();
    const refresh = deferred<LiveDeliveryResult>();
    request.mockReturnValueOnce(refresh.promise);
    act(() => hook.result.current.refresh?.());
    await tick(0);
    expect(hook.result.current.loading).toBe(true);

    hook.rerender({ ...initialProps, handle: undefined });
    const scope = { queryKey: ['delivery.preview', 'opened'] };
    expect(queryClient.getQueriesData(scope)).toEqual([]);
    expect(hook.result.current.analysis).toBeNull();
    expect(hook.result.current.loading).toBe(false);
    act(() => hook.result.current.refresh?.());
    refresh.resolve({
      success: true,
      analysis: { ...liveDeliveryPreview(0), modelDigest: 'disconnected' },
    });
    await tick();
    expect(queryClient.getQueriesData(scope)).toEqual([]);
    expect(hook.result.current.analysis).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('invalidates a replaced baseline and compares against it locally', async () => {
    const { request, hook, edit, session, initialProps } = setup();
    act(() => edit('new baseline'));
    await tick();
    expect(
      hook.result.current.modelDiff?.summary.modifiedCount,
    ).toBeGreaterThan(0);
    hook.rerender({ ...initialProps, baseline: session.getDocument() });
    expect(hook.result.current.analysis).toBeNull();
    await tick();
    expect(request).toHaveBeenCalledTimes(2);
    expect(hook.result.current.modelDiff?.summary.modifiedCount).toBe(0);
  });

  it('invalidates a late response after delivery settings change and requires a current retry on failure', async () => {
    const { request, hook, initialProps } = setup();
    const old = deferred<LiveDeliveryResult>();
    request.mockReturnValueOnce(old.promise);
    await tick();
    hook.rerender({ ...initialProps, settingsRevision: 1 });
    await act(async () =>
      old.resolve({ success: true, analysis: liveDeliveryPreview(0) }),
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
