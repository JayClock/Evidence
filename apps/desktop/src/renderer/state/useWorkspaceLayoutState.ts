import { useCallback, useState } from 'react';

export const useWorkspaceLayoutState = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isProblemsPanelOpen, setProblemsPanelOpen] = useState(false);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);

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
