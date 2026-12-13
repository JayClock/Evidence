import { useCallback, useState } from 'react';

export const DEFAULT_NAVIGATOR_WIDTH = 264;
export const DEFAULT_COMPANION_WIDTH = 460;

export const useWorkspaceLayoutState = () => {
  const [companionGraphOpen, setCompanionGraphOpen] = useState(true);
  const [navigatorWidth, setNavigatorWidth] = useState(DEFAULT_NAVIGATOR_WIDTH);
  const [companionWidth, setCompanionWidth] = useState(DEFAULT_COMPANION_WIDTH);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isProblemsPanelOpen, setProblemsPanelOpen] = useState(false);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);

  const toggleCompanionGraph = useCallback(() => {
    setCompanionGraphOpen((open) => !open);
  }, []);
  const openCompanionGraph = useCallback(() => setCompanionGraphOpen(true), []);

  const toggleSidebar = useCallback(() => setSidebarOpen((open) => !open), []);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);
  const toggleProblemsPanel = useCallback(() => {
    setActiveIssueId(null);
    setProblemsPanelOpen((open) => !open);
  }, []);
  const openProblemsPanel = useCallback(() => setProblemsPanelOpen(true), []);
  const openProblemsWithIssue = useCallback((issueId: string) => {
    setProblemsPanelOpen(true);
    setActiveIssueId(issueId);
  }, []);
  const closeProblemsPanel = useCallback(() => {
    setProblemsPanelOpen(false);
    setActiveIssueId(null);
  }, []);

  return {
    companionGraphOpen,
    toggleCompanionGraph,
    openCompanionGraph,
    navigatorWidth,
    setNavigatorWidth,
    companionWidth,
    setCompanionWidth,
    sidebarOpen,
    openSidebar,
    toggleSidebar,
    isProblemsPanelOpen,
    activeIssueId,
    toggleProblemsPanel,
    openProblemsPanel,
    openProblemsWithIssue,
    closeProblemsPanel,
  };
};
