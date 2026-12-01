import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  buildDevOverlay,
  type ArchitectureRouteBinding,
  type ArchitectureTopology,
  type DevOverlaySnapshot,
} from '@evidence-poc/evidence-canvas-interaction';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';

export interface DevOverlayValue {
  readonly enabled: boolean;
  readonly suspended: boolean;
  readonly stale: boolean;
  readonly snapshot: DevOverlaySnapshot | null;
}

const DevOverlayContext = createContext<DevOverlayValue>({
  enabled: false,
  suspended: false,
  stale: false,
  snapshot: null,
});

const EMPTY_ROUTES: readonly ArchitectureRouteBinding[] = [];

export const DevOverlayProvider = ({
  enabled,
  suspended = false,
  stale = false,
  graph,
  topology = null,
  routes = EMPTY_ROUTES,
  children,
}: {
  enabled: boolean;
  suspended?: boolean;
  stale?: boolean;
  graph: DomainGraph;
  topology?: ArchitectureTopology | null;
  routes?: readonly ArchitectureRouteBinding[];
  children: ReactNode;
}) => {
  const snapshot = useMemo(
    () =>
      enabled && !suspended ? buildDevOverlay(graph, topology, routes) : null,
    [enabled, suspended, graph, topology, routes],
  );
  const value = useMemo(
    () => ({ enabled, suspended, stale, snapshot }),
    [enabled, suspended, stale, snapshot],
  );
  return (
    <DevOverlayContext.Provider value={value}>
      {children}
    </DevOverlayContext.Provider>
  );
};

export const useDevOverlay = () => useContext(DevOverlayContext);
