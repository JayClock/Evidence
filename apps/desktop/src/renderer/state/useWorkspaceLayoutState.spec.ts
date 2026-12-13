import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useWorkspaceLayoutState } from './useWorkspaceLayoutState';

describe('useWorkspaceLayoutState', () => {
  it('keeps sidebar disclosure independent of engineering diagnostics', () => {
    const { result } = renderHook(useWorkspaceLayoutState);
    expect(result.current.sidebarOpen).toBe(true);
    expect(result.current.isProblemsPanelOpen).toBe(false);

    act(() => result.current.toggleSidebar());
    act(() => result.current.openProblemsWithIssue('check_fm:1'));
    expect(result.current.sidebarOpen).toBe(false);
    expect(result.current.isProblemsPanelOpen).toBe(true);
    expect(result.current.activeIssueId).toBe('check_fm:1');

    act(() => result.current.openSidebar());
    act(() => result.current.closeProblemsPanel());
    expect(result.current.sidebarOpen).toBe(true);
    expect(result.current.isProblemsPanelOpen).toBe(false);
    expect(result.current.activeIssueId).toBeNull();
  });
});
