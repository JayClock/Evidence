import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useWorkspaceLayoutState } from './useWorkspaceLayoutState';

const setup = (toggleLedger = vi.fn()) =>
  renderHook(() => useWorkspaceLayoutState(true, toggleLedger));

const press = (init: KeyboardEventInit) => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { ...init, bubbles: true }),
    );
  });
};

describe('useWorkspaceLayoutState', () => {
  it('starts with the entity directory open but no tool drawer or overlay', () => {
    const { result } = setup();

    expect(result.current.activeLeftDrawer).toBe('directory');
    expect(result.current.isProblemsPanelOpen).toBe(false);
    expect(result.current.isDeliveryOpen).toBe(false);
  });

  it('toggles the ledger with Mod+1 without opening a drawer', () => {
    const toggleLedger = vi.fn();
    const { result } = setup(toggleLedger);

    press({ key: '1', metaKey: true });
    press({ key: '1', metaKey: true });

    expect(toggleLedger).toHaveBeenCalledTimes(2);
    expect(result.current.isProblemsPanelOpen).toBe(false);
  });

  it('puts the diagnostics list under the canvas, not in a drawer', () => {
    const { result } = setup();

    press({ key: '2', metaKey: true });

    expect(result.current.isProblemsPanelOpen).toBe(true);

    press({ key: '2', metaKey: true });
    expect(result.current.isProblemsPanelOpen).toBe(false);
  });

  it('uses one mutually exclusive drawer for Mod+3 and Mod+4', () => {
    const { result } = setup();

    press({ key: '3', metaKey: true });
    expect(result.current.activeLeftDrawer).toBe('flows');
    press({ key: '4', metaKey: true });
    expect(result.current.activeLeftDrawer).toBe('directory');

    press({ key: '4', ctrlKey: true });
    expect(result.current.activeLeftDrawer).toBeNull();
    act(() => result.current.openLeftDrawer('flows'));
    expect(result.current.activeLeftDrawer).toBe('flows');
    act(() => result.current.closeLeftDrawer());
    expect(result.current.activeLeftDrawer).toBeNull();
  });

  it('opens the problems panel on the finding it was asked for', () => {
    const { result } = setup();

    act(() => result.current.openProblemsWithIssue('check_fm:1'));

    expect(result.current.isProblemsPanelOpen).toBe(true);
    expect(result.current.activeIssueId).toBe('check_fm:1');

    act(() => result.current.closeProblemsPanel());

    expect(result.current.isProblemsPanelOpen).toBe(false);
    expect(result.current.activeIssueId).toBeNull();
  });

  it('leaves the digits to a text field', () => {
    const toggleLedger = vi.fn();
    const { result } = setup(toggleLedger);
    const input = document.createElement('input');
    document.body.append(input);

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '1',
          metaKey: true,
          bubbles: true,
        }),
      );
    });

    expect(result.current.activeLeftDrawer).toBe('directory');
    expect(toggleLedger).not.toHaveBeenCalled();
    act(() => input.remove());
  });

  it('opens and closes the delivery hub', () => {
    const { result } = setup();

    act(() => result.current.openDelivery());
    expect(result.current.isDeliveryOpen).toBe(true);

    act(() => result.current.closeDelivery());
    expect(result.current.isDeliveryOpen).toBe(false);
  });
});
