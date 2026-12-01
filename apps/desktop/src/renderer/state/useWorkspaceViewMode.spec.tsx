import { act, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useWorkspaceViewMode } from './useWorkspaceViewMode';

describe('useWorkspaceViewMode', () => {
  it('defaults to the canvas and does not bind Alt+2', () => {
    const { result } = renderHook(useWorkspaceViewMode);
    expect(result.current.surface).toBe('canvas');
    act(() => result.current.toggleLedger());
    expect(fireEvent.keyDown(window, { code: 'Digit2', altKey: true })).toBe(
      true,
    );
    expect(result.current.surface).toBe('ledger');
  });

  it('toggles the ledger and returns to the canvas with Alt+1', () => {
    const onGraphShortcut = vi.fn();
    const { result } = renderHook(() => useWorkspaceViewMode(onGraphShortcut));
    act(() => result.current.toggleLedger());
    expect(result.current.surface).toBe('ledger');
    act(() => result.current.toggleLedger());
    expect(result.current.surface).toBe('canvas');
    expect(onGraphShortcut).not.toHaveBeenCalled();
    act(() => result.current.toggleLedger());
    fireEvent.keyDown(window, { code: 'Digit1', altKey: true });
    expect(result.current.surface).toBe('canvas');
    expect(onGraphShortcut).toHaveBeenCalledOnce();
  });
});
