import { useCallback, useState } from 'react';

export type InspectorSize = 'collapsed' | 'default' | 'wide';

export const useWorkspaceLayoutState = () => {
  const [inspectorSize, setInspectorSize] = useState<InspectorSize>('default');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isProblemsPanelOpen, setProblemsPanelOpen] = useState(false);
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);

  const openInspector = useCallback(() => {
    setInspectorSize((size) => (size === 'collapsed' ? 'default' : size));
  }, []);
  const toggleInspector = useCallback(() => {
    setInspectorSize((size) =>
      size === 'collapsed' ? 'default' : 'collapsed',
    );
  }, []);
  const toggleInspectorWidth = useCallback(() => {
    setInspectorSize((size) => (size === 'wide' ? 'default' : 'wide'));
  }, []);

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
    inspectorSize,
    openInspector,
    toggleInspector,
    toggleInspectorWidth,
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
