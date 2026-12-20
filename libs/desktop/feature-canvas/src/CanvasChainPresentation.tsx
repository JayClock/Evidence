import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  projectLiveChainOverlay,
  type ApiNetworkProjection,
  type LiveChainOverlaySnapshot,
} from '@evidence/canvas-interaction';
import type { DomainGraph } from '@evidence/model-core';
import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';

type ChainStep = Readonly<ChainSnapshot['steps'][number]>;

export interface CanvasChainPresentation {
  enabled: boolean;
  busy: boolean;
  snapshot?: {
    readonly steps: readonly ChainStep[];
    readonly caseReceipts: Readonly<ChainSnapshot['caseReceipts']>;
  };
  network?: ApiNetworkProjection;
  focusedStep: string | null;
  activeTarget?: { ref: string; entityId: string };
  focusStep: (ref: string, entityId: string) => void;
  openStep?: (step: ChainStep) => void;
  runTo?: (ref: string) => void;
  runLabel?: (step: ChainStep) => string;
}

interface CanvasChainView extends CanvasChainPresentation {
  overlay?: LiveChainOverlaySnapshot;
  stepOf: (entityId: string) => ChainStep | undefined;
}

const noop = () => undefined;
const inactive: CanvasChainView = {
  enabled: false,
  busy: false,
  focusedStep: null,
  focusStep: noop,
  runTo: noop,
  runLabel: () => '',
  stepOf: noop,
};
const CanvasChainContext = createContext(inactive);

export function CanvasChainPresentationProvider({
  graph,
  chain,
  children,
}: {
  graph: DomainGraph;
  chain?: CanvasChainPresentation;
  children: ReactNode;
}) {
  const { snapshot, network } = chain ?? inactive;
  const overlay = useMemo(
    () => snapshot && projectLiveChainOverlay(graph, network, snapshot),
    [graph, network, snapshot],
  );
  const value = useMemo((): CanvasChainView => {
    if (!chain) return inactive;
    return {
      ...chain,
      overlay,
      stepOf: (entityId) => {
        const steps = snapshot?.steps.filter(
          (step) => step.entityId === entityId,
        );
        if (chain.activeTarget?.entityId === entityId)
          return steps?.find((step) => step.ref === chain.activeTarget?.ref);
        return (
          steps?.find((step) => step.url && !step.receipt?.passed) ?? steps?.[0]
        );
      },
    };
  }, [chain, overlay, snapshot]);
  return (
    <CanvasChainContext.Provider value={value}>
      {children}
    </CanvasChainContext.Provider>
  );
}

export const useCanvasChainPresentation = () => useContext(CanvasChainContext);
