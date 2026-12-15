import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorkspaceLayoutState } from './useWorkspaceLayoutState';

function installViewport(initialWidth: number) {
  let width = initialWidth;
  const queries = new Map<
    string,
    EventTarget & { readonly matches: boolean }
  >();
  vi.stubGlobal('matchMedia', (query: string) => {
    const existing = queries.get(query);
    if (existing) return existing;
    const breakpoint = Number(/(\d+)px/.exec(query)?.[1]);
    const media = new (class extends EventTarget {
      get matches() {
        return width < breakpoint;
      }
    })();
    queries.set(query, media);
    return media;
  });
  return (next: number) =>
    act(() => {
      width = next;
      for (const media of queries.values())
        media.dispatchEvent(new Event('change'));
    });
}

afterEach(() => vi.unstubAllGlobals());

describe('useWorkspaceLayoutState', () => {
  it('starts with navigation closed on a narrow viewport', () => {
    installViewport(1179);
    expect(
      renderHook(() => useWorkspaceLayoutState()).result.current.sidebarOpen,
    ).toBe(false);
  });

  it('collapses once when entering each constraint, without preventing manual reopening', () => {
    const resize = installViewport(1460);
    const { result, rerender } = renderHook(
      ({ chain }) => useWorkspaceLayoutState(chain),
      { initialProps: { chain: false } },
    );
    resize(1180);
    expect(result.current.sidebarOpen).toBe(true);
    rerender({ chain: true });
    expect(result.current.sidebarOpen).toBe(false);
    act(result.current.openSidebar);
    resize(1250);
    expect(result.current.sidebarOpen).toBe(true);
    resize(1179);
    expect(result.current.sidebarOpen).toBe(false);
    act(result.current.openSidebar);
    rerender({ chain: false });
    expect(result.current.sidebarOpen).toBe(true);
    expect(result.current.companionGraphOpen).toBe(true);
  });
  it('toggles the sidebar independently of the companion graph', () => {
    const { result } = renderHook(useWorkspaceLayoutState);
    expect(result.current.sidebarOpen).toBe(true);
    act(() => result.current.toggleSidebar());
    expect(result.current.sidebarOpen).toBe(false);
    expect(result.current.companionGraphOpen).toBe(true);
    act(() => result.current.toggleCompanionGraph());
    act(() => result.current.openSidebar());
    expect(result.current.sidebarOpen).toBe(true);
    expect(result.current.companionGraphOpen).toBe(false);
  });
});
