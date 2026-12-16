import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export const DEFAULT_NAVIGATOR_WIDTH = 264;
export const DEFAULT_COMPANION_WIDTH = 460;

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

// The workspace container, not the animated grid track, constrains layout.
// Freeze the expanded inner box while closed, including across window resizes.
function usePaneWidth(open: boolean, target: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const pane = ref.current;
    if (!pane) return;
    if (open || !pane.style.width) pane.style.width = target;
    if (!open) pane.style.width = `${pane.getBoundingClientRect().width}px`;
  }, [open, target]);
  return { ref, track: open ? target : '0px' };
}

export const useWorkspaceLayoutState = (chainDebugOpen = false) => {
  const narrow = useViewportMatch(NARROW_WORKSPACE);
  const narrowWithChain =
    useViewportMatch(NARROW_CHAIN_WORKSPACE) && chainDebugOpen;
  const [companionGraphOpen, setCompanionGraphOpen] = useState(true);
  const [navigatorWidth, setNavigatorWidth] = useState(DEFAULT_NAVIGATOR_WIDTH);
  const [companionWidth, setCompanionWidth] = useState(DEFAULT_COMPANION_WIDTH);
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
  const navigatorPane = usePaneWidth(
    sidebarOpen,
    `clamp(190px, ${navigatorWidth}px, calc(100cqw - ${companionGraphOpen ? 620 : 360}px))`,
  );
  const companionPane = usePaneWidth(
    companionGraphOpen,
    `clamp(260px, ${companionWidth}px, min(56cqw, calc(100cqw - 360px - ${navigatorPane.track})))`,
  );
  return {
    navigatorPane,
    companionPane,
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
