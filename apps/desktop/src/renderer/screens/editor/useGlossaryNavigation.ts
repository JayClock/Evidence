import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import type {
  ChainStepDrawer,
  DeliverySheet,
  DeliveryTab,
} from '@evidence/desktop-feature-delivery';
import type {
  GlossaryOccurrence,
  TermRef,
} from '@evidence/desktop-feature-ledger';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  indexStoryFlowSteps,
  matchesStoryLocation,
  storyStepLocation,
  uniqueMatch,
} from '@evidence/model-core';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorPlayback } from './useEditorPlayback';
import type {
  GlossaryOrigin,
  GlossaryReading,
  ToolReturn,
} from './useToolReturn';

type Location = Pick<GlossaryOccurrence, 'flowId' | 'stepKey'> &
  Partial<
    Pick<
      GlossaryOccurrence,
      'snapshot' | 'storyId' | 'authorStepRef' | 'journeyId' | 'sourceKind'
    >
  >;
type Comparison = Extract<GlossaryOrigin, { kind: 'comparison' }>;
type Capture = Exclude<GlossaryOrigin, Comparison>;

export function useGlossaryNavigation({
  state,
  surfaces,
  playback,
  blocked,
  analysis,
  tool,
  deliveryTab,
  setDeliveryTab,
  setComparisonState,
  announce,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  playback: EditorPlayback;
  blocked: boolean;
  analysis: LiveDeliveryPreview | null;
  tool: ToolReturn;
  deliveryTab: DeliveryTab;
  setDeliveryTab: (tab: DeliveryTab) => void;
  setComparisonState: (state: Comparison['state']) => void;
  announce: (text: string) => void;
}) {
  const serial = useRef(0);
  const [reading, setReading] = useState<GlossaryReading>({ requestId: 0 });
  const captured = useRef<Capture>(undefined);
  const [deliveryRestore, setDeliveryRestore] =
    useState<ComponentProps<typeof DeliverySheet>['restoreConceptState']>();
  const [chainRestore, setChainRestore] =
    useState<ComponentProps<typeof ChainStepDrawer>['restoreConceptState']>();
  const {
    closeGlossary,
    cancelHandoff,
    glossaryOpen,
    stageView,
    activeFlowStep,
    selectedFlowId,
  } = surfaces;
  const { clear } = tool;
  const workspace = useRef(state.persistenceId);
  useLayoutEffect(() => {
    const changed = workspace.current !== state.persistenceId;
    if (
      !changed &&
      tool.visit?.target.kind === 'conversation' &&
      blocked &&
      !glossaryOpen &&
      !state.session.isDocumentLocked()
    )
      return;
    workspace.current = state.persistenceId;
    if (!blocked && !changed) return;
    cancelHandoff();
    closeGlossary();
    clear();
    captured.current = undefined;
    if (changed) {
      setReading({ requestId: 0 });
      setDeliveryRestore(undefined);
      setChainRestore(undefined);
    }
  }, [
    blocked,
    state.persistenceId,
    state.session,
    clear,
    closeGlossary,
    cancelHandoff,
    tool.visit?.target.kind,
    glossaryOpen,
  ]);

  const open = (
    target?: TermRef,
    occurrence?: GlossaryOccurrence,
    origin?: GlossaryOrigin,
  ) => {
    if (blocked || state.session.isDocumentLocked()) return;
    const next = { requestId: ++serial.current, target, occurrence };
    if (!origin) {
      clear();
      setReading(next);
      surfaces.openGlossary();
      return;
    }
    const request = tool.begin(
      origin.kind === 'delivery' ? origin.tab : origin.kind,
      { kind: 'glossary', origin },
    );
    surfaces.handoffModal(() => {
      if (!tool.pending(request) || state.session.isDocumentLocked()) return;
      if (request.revision !== state.session.revision()) {
        clear();
        announce('来源已变化，请重新选择概念。');
        return;
      }
      setReading(next);
      surfaces.openGlossary();
      tool.publish(request);
    });
  };
  const view = (
    entityId?: string,
    attribute?: string,
    location?: Location,
    comparisonState?: Comparison['state'],
  ) => {
    const origin =
      stageView.kind === 'variation_compare'
        ? {
            kind: 'comparison' as const,
            stage: stageView,
            state: comparisonState,
          }
        : captured.current;
    captured.current = undefined;
    const term: TermRef | undefined = !entityId
      ? undefined
      : attribute === undefined
        ? { kind: 'object', entityId }
        : { kind: 'field', entityId, attribute };
    open(
      term,
      entityId && location ? { ...location, entityId, attribute } : undefined,
      origin,
    );
  };
  const openDefault = () => {
    const selection = state.session.getSelection();
    if (selection.kind === 'entities') {
      if (selection.nodeIds.length === 1)
        view(selection.primaryId, selection.attributeName ?? undefined);
      else view();
      return;
    }
    const step = playback.localFlows
      .find((flow) => flow.flowId === selectedFlowId)
      ?.steps.find((step) => step.sequence === activeFlowStep);
    view(
      step?.entityId,
      undefined,
      step && selectedFlowId
        ? { flowId: selectedFlowId, stepKey: step.ref }
        : undefined,
    );
  };
  const close = () => {
    if (tool.visit?.target.kind !== 'glossary') {
      closeGlossary();
      return;
    }
    const { origin } = tool.visit.target;
    tool.consume((frame) => {
      if (
        state.session.isDocumentLocked() ||
        state.session.revision() !== frame.revision
      ) {
        clear();
        announce('来源已变化，请重新选择。');
        return;
      }
      const requestId = ++serial.current;
      switch (origin.kind) {
        case 'comparison':
          setComparisonState(origin.state);
          surfaces.restoreStage(origin.stage);
          break;
        case 'delivery':
          setDeliveryRestore({ requestId, state: origin.state });
          setDeliveryTab(origin.tab);
          surfaces.restoreDelivery();
          break;
        case 'chain':
          if (!surfaces.chainDebugOpen) {
            const { flowId, stepKey, mode } = origin.state;
            if (
              flowId &&
              stepKey &&
              !playback.locate({
                flowId,
                stepKey,
                source: 'receipt',
                engineering: true,
              })
            ) {
              announce('原联调步骤已变化，请重新选择。');
              return;
            }
            surfaces.openChainDebug(mode === 'sample' ? 'sample' : 'execute');
          }
          setChainRestore({ requestId, state: origin.state });
          break;
      }
    }, surfaces.handoffModal);
  };
  const bindings = useMemo(() => {
    if (!glossaryOpen || !analysis) return;
    return indexStoryFlowSteps(analysis.storyFlows, ({ storyId }) => storyId);
  }, [glossaryOpen, analysis]);
  const binding = (location: Location) => {
    if (!analysis) return;
    const { flowId, stepKey } = location;
    const flow = uniqueMatch(bindings?.byFlow.get(flowId));
    const step = uniqueMatch(bindings?.byStep.get(flowId)?.get(stepKey));
    if (!flow || !step?.routeId || step.bindingError) return;
    const current = storyStepLocation(
      {
        modelId: state.document.manifest.id,
        modelDigest: analysis.modelDigest,
      },
      flowId,
      step,
      flow.journey,
    );
    return matchesStoryLocation(current, location) ? step : undefined;
  };
  const hasAttribute = (entityId: string, attribute: string) =>
    !!state.graph.attribute(entityId, attribute);
  const openCitation = (term: TermRef, contextId: string) => {
    if (blocked || state.session.isDocumentLocked()) return;
    const visit = tool.visit;
    if (
      visit?.target.kind !== 'conversation' ||
      visit.target.contextId !== contextId ||
      !visit.reading
    ) {
      open(term);
      return;
    }
    const snapshot = visit.reading;
    tool.consume(() => {
      setReading({ ...snapshot, followTerm: { term, id: ++serial.current } });
      surfaces.restoreGlossary();
    });
  };
  return {
    reading,
    openDefault,
    openCitation,
    view,
    close,
    binding,
    restore: (snapshot: GlossaryReading) => {
      setReading(snapshot);
      surfaces.restoreGlossary();
    },
    delivery: {
      onViewConcept: view,
      onCaptureConceptState: (snapshot) => {
        captured.current = {
          kind: 'delivery',
          tab: deliveryTab,
          state: snapshot,
        };
      },
      restoreConceptState: deliveryRestore,
    } satisfies Partial<ComponentProps<typeof DeliverySheet>>,
    chain: {
      onViewConcept: view,
      hasConceptAttribute: hasAttribute,
      onCaptureConceptState: (snapshot) => {
        captured.current = { kind: 'chain', state: snapshot };
      },
      restoreConceptState: chainRestore,
    } satisfies Partial<ComponentProps<typeof ChainStepDrawer>>,
  };
}
