import { useCallback, useEffect, useState } from 'react';

const ACTIVITY_RAIL_TABS = ['diagnostics', 'flows'] as const;
export type ActivityRailTabId = (typeof ACTIVITY_RAIL_TABS)[number];

export interface WorkspaceLayoutState {
  readonly isFlowsDrawerOpen: boolean;
  readonly isProblemsPanelOpen: boolean;
  readonly activeIssueId: string | null;
}

export interface WorkspaceLayoutActions {
  openFlowsDrawer: () => void;
  toggleRailTab: (tab: ActivityRailTabId) => void;
  toggleProblemsPanel: () => void;
  openProblemsPanel: () => void;
  openProblemsWithIssue: (issueId: string) => void;
  closeProblemsPanel: () => void;
}

export type WorkspaceLayoutController = WorkspaceLayoutState &
  WorkspaceLayoutActions;

/** Chords for the sidebar controls, in rail order. */
export const RAIL_TAB_CHORDS: Record<ActivityRailTabId, string> = {
  diagnostics: '⌘+2',
  flows: '⌘+3',
};

const isEditable = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null;

  if (element === null || typeof element.closest !== 'function') {
    return false;
  }

  return (
    element.tagName === 'INPUT' ||
    element.tagName === 'TEXTAREA' ||
    element.tagName === 'SELECT' ||
    element.isContentEditable === true ||
    element.closest(
      '.cm-editor, [role="dialog"], [role="alertdialog"], [role="listbox"], [role="combobox"], [role="menu"]',
    ) !== null
  );
};

/**
 * One owner for the workspace's chrome.
 *
 * Every drawer, sheet and overlay used to be its own `useState` inside
 * `EditorScreen`, so opening one panel re-rendered the whole studio and any
 * cross-panel move (open a finding, then its problems list) needed side effects
 * in two components. The state lives here instead: a single object describes
 * what is on screen, and the screen becomes a projection of it.
 */
export const useWorkspaceLayoutState = (
  toggleLedger: () => void,
  returnToCanvas?: () => void,
): WorkspaceLayoutController => {
  const [isFlowsDrawerOpen, setFlowsDrawerOpen] = useState(false);
  const [isProblemsPanelOpen, setProblemsPanelOpen] = useState(false);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);

  const openFlowsDrawer = useCallback(() => {
    returnToCanvas?.();
    setFlowsDrawerOpen(true);
  }, [returnToCanvas]);

  /** Route clicks and shortcuts to the same workspace surfaces. */
  const toggleRailTab = useCallback(
    (tab: ActivityRailTabId) => {
      if (tab === 'flows') {
        if (returnToCanvas) openFlowsDrawer();
        else setFlowsDrawerOpen((open) => !open);
        return;
      }

      setActiveIssueId(null);
      setProblemsPanelOpen((open) => !open);
    },
    [returnToCanvas, openFlowsDrawer],
  );

  const toggleProblemsPanel = useCallback(() => {
    setProblemsPanelOpen((current) => !current);
  }, []);

  const openProblemsPanel = useCallback(() => {
    setProblemsPanelOpen(true);
  }, []);

  const openProblemsWithIssue = useCallback((issueId: string) => {
    setProblemsPanelOpen(true);
    setActiveIssueId(issueId);
  }, []);

  const closeProblemsPanel = useCallback(() => {
    setProblemsPanelOpen(false);
    setActiveIssueId(null);
  }, []);

  // Sidebar shortcuts must not steal a digit a text field wants.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      if (!(event.metaKey || event.ctrlKey) || isEditable(event.target)) {
        return;
      }

      if (event.key === '1') {
        event.preventDefault();
        if (!event.repeat) toggleLedger();
        return;
      }

      const tab = ACTIVITY_RAIL_TABS.find(
        (candidate) => RAIL_TAB_CHORDS[candidate] === `⌘+${event.key}`,
      );

      if (tab === undefined) {
        return;
      }

      event.preventDefault();
      toggleRailTab(tab);
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleLedger, toggleRailTab]);

  return {
    isFlowsDrawerOpen,
    openFlowsDrawer,
    isProblemsPanelOpen,
    activeIssueId,
    toggleRailTab,
    toggleProblemsPanel,
    openProblemsPanel,
    openProblemsWithIssue,
    closeProblemsPanel,
  };
};
