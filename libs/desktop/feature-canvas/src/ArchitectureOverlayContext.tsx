import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  buildElasticityOverlay,
  buildEvolutionOverlay,
  type ArchitectureRouteBinding,
  type ArchitectureTopology,
  type CanvasArchitectureOverlayMode,
  type ElasticityOverlaySnapshot,
  type EvolutionOverlaySnapshot,
} from '@evidence-poc/evidence-canvas-interaction';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';

export interface ArchitectureOverlayValue {
  readonly mode: CanvasArchitectureOverlayMode;
  readonly suspended: boolean;
  readonly stale: boolean;
  readonly elasticity: ElasticityOverlaySnapshot | null;
  readonly evolution: EvolutionOverlaySnapshot | null;
}

const ArchitectureOverlayContext = createContext<ArchitectureOverlayValue>({
  mode: 'none',
  suspended: false,
  stale: false,
  elasticity: null,
  evolution: null,
});

const EMPTY_ROUTES: readonly ArchitectureRouteBinding[] = [];

export const ArchitectureOverlayProvider = ({
  mode,
  suspended = false,
  stale = false,
  graph,
  topology = null,
  routes = EMPTY_ROUTES,
  children,
}: {
  mode: CanvasArchitectureOverlayMode;
  suspended?: boolean;
  stale?: boolean;
  graph: DomainGraph;
  topology?: ArchitectureTopology | null;
  routes?: readonly ArchitectureRouteBinding[];
  children: ReactNode;
}) => {
  const effectiveMode = suspended ? 'none' : mode;
  const elasticity = useMemo(
    () =>
      effectiveMode === 'elasticity'
        ? buildElasticityOverlay(graph, topology, routes)
        : null,
    [effectiveMode, graph, topology, routes],
  );
  const services = topology?.services;
  const evolution = useMemo(
    () =>
      effectiveMode === 'evolution'
        ? buildEvolutionOverlay(graph, services ?? [])
        : null,
    [effectiveMode, graph, services],
  );
  const value = useMemo(
    () => ({ mode, suspended, stale, elasticity, evolution }),
    [mode, suspended, stale, elasticity, evolution],
  );
  return (
    <ArchitectureOverlayContext.Provider value={value}>
      {children}
    </ArchitectureOverlayContext.Provider>
  );
};

export const useArchitectureOverlay = () =>
  useContext(ArchitectureOverlayContext);
