import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorkspaceLayoutState } from './useWorkspaceLayoutState';

function resize(width: number) {
  act(() => {
    vi.stubGlobal('innerWidth', width);
    window.dispatchEvent(new Event('resize'));
  });
}
afterEach(() => vi.unstubAllGlobals());

describe('useWorkspaceLayoutState', () => {
  it.each([
    [1180, 640, 320],
    [1280, 740, 320],
    [1440, 840, 360],
    [1600, 933, 400],
    [1920, 1140, 480],
  ])(
    'keeps a readable story and a usable graph at %ipx',
    (width, story, graph) => {
      resize(width);
      const { result } = renderHook(() => useWorkspaceLayoutState());
      expect(result.current.companionWidth).toBe(graph);
      expect(width - result.current.navigatorWidth - graph).toBe(story);
    },
  );
  it('releases the companion graph before navigation and restores pinned widths', () => {
    resize(1180);
    const { result } = renderHook(() => useWorkspaceLayoutState());
    expect(result.current.companionDocked).toBe(true);
    expect(result.current.sidebarDocked).toBe(true);
    act(() => result.current.setCompanionWidth(390));
    resize(1179);
    expect(result.current.companionGraphOpen).toBe(false);
    expect(result.current.sidebarDocked).toBe(true);
    act(result.current.openCompanionGraph);
    expect(result.current.companionOverlay).toBe(true);
    resize(900);
    expect(result.current.sidebarOpen).toBe(false);
    act(result.current.openSidebar);
    expect(result.current.sidebarOverlay).toBe(true);
    act(result.current.openCompanionGraph);
    expect(result.current.companionOverlay).toBe(true);
    expect(result.current.sidebarOpen).toBe(false);
    act(result.current.closeOverlay);
    expect(result.current.companionGraphOpen).toBe(false);
    resize(1180);
    expect(result.current.companionDocked).toBe(true);
    expect(result.current.companionWidth).toBe(390);
    expect(result.current.sidebarDocked).toBe(true);
  });

  it('temporarily narrows the navigator without losing custom widths or reopening a hidden graph', () => {
    resize(1440);
    const { result } = renderHook(() => useWorkspaceLayoutState());
    act(() => result.current.setNavigatorWidth(342));
    act(result.current.toggleCompanionGraph);
    act(result.current.toggleFocusedReading);
    expect(result.current.navigatorWidth).toBeLessThan(342);
    expect(result.current.companionGraphOpen).toBe(false);
    act(result.current.openSidebar);
    expect(result.current.focusedReading).toBe(false);
    expect(result.current.navigatorWidth).toBe(342);
    expect(result.current.companionGraphOpen).toBe(false);
  });

  it('keeps an explicitly closed pane closed after narrow layout', () => {
    const { result } = renderHook(() => useWorkspaceLayoutState());
    act(result.current.toggleCompanionGraph);
    resize(390);
    act(result.current.openCompanionGraph);
    expect(result.current.companionOverlay).toBe(true);
    resize(1440);
    expect(result.current.companionGraphOpen).toBe(false);
  });

  it('collapses navigation only below the debug threshold and leaves it closed on exit', () => {
    resize(1360);
    const { result, rerender } = renderHook(
      ({ chain }) => useWorkspaceLayoutState(chain),
      { initialProps: { chain: false } },
    );
    rerender({ chain: true });
    expect(result.current.sidebarOpen).toBe(true);
    resize(1359);
    expect(result.current.sidebarOpen).toBe(false);
    rerender({ chain: false });
    expect(result.current.sidebarOpen).toBe(false);
    act(result.current.openSidebar);
    expect(result.current.sidebarOpen).toBe(true);
  });
});
