import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useWorkspaceLayoutState } from './useWorkspaceLayoutState';

describe('useWorkspaceLayoutState', () => {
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
