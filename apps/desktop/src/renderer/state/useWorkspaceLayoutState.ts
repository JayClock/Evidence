import { WORKSPACE_PANES } from '@evidence/desktop-ui-kit';
import { useCallback, useLayoutEffect, useState } from 'react';

const NARROW_WORKSPACE = '(width < 1180px)';
const NARROW_CHAIN_WORKSPACE = '(width < 1360px)';

function useViewportMatch(query: string) {
  const [matches, setMatches] = useState(
    () => window.matchMedia?.(query).matches ?? false,
  );
  useLayoutEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setMatches(media.matches);
    media.addEventListener?.('change', update);
    update();
    return () => media.removeEventListener?.('change', update);
  }, [query]);
  return matches;
}

export const useWorkspaceLayoutState = (chainDebugOpen = false) => {
  const narrow = useViewportMatch(NARROW_WORKSPACE);
  const narrowWithChain =
    useViewportMatch(NARROW_CHAIN_WORKSPACE) && chainDebugOpen;
  const [companionGraphOpen, setCompanionGraphOpen] = useState(true);
  const [navigatorWidth, setNavigatorWidth] = useState<number>(
    WORKSPACE_PANES.navigator,
  );
  const [companionWidth, setCompanionWidth] = useState<number>(
    WORKSPACE_PANES.companion,
  );
  const [sidebarOpen, setSidebarOpen] = useState(
    () => !narrow && !narrowWithChain,
  );
  // Collapse once on entering each constrained layout, not on every render.
  useLayoutEffect(() => {
    if (narrow) setSidebarOpen(false);
  }, [narrow]);
  useLayoutEffect(() => {
    if (narrowWithChain) setSidebarOpen(false);
  }, [narrowWithChain]);
  const toggleCompanionGraph = useCallback(() => {
    setCompanionGraphOpen((open) => !open);
  }, []);
  const openCompanionGraph = useCallback(() => setCompanionGraphOpen(true), []);

  const toggleSidebar = useCallback(() => setSidebarOpen((open) => !open), []);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);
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
  };
};
