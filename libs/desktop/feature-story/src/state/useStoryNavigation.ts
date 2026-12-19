import { useMemo } from 'react';
import { isContextEntity, type DomainModelDocument } from '@evidence/schema';
import type { FlowScenarioTrace } from '@evidence/model-core';
import { buildTriage, nextTriageItem } from '../model/triageItems';

export function useStoryNavigation(
  document: DomainModelDocument,
  flows: readonly FlowScenarioTrace[],
  selectedFlowId: string | null,
  reviewJump?: { assumptionId?: string; disputeId?: string },
) {
  const terminalWorkObjectRefs = useMemo(
    () =>
      new Set(
        document.relationships.flatMap((edge) =>
          edge.kind === 'references' &&
          edge.flowKind === 'escalation' &&
          edge.terminalRemedyKind
            ? [edge.sourceRef]
            : [],
        ),
      ),
    [document.relationships],
  );
  const { contextKinds, contextLabels } = useMemo(() => {
    const contexts = document.entities.filter(isContextEntity);
    return {
      contextKinds: new Map(contexts.map(({ id, kind }) => [id, kind])),
      contextLabels: new Map(contexts.map(({ id, label }) => [id, label])),
    };
  }, [document.entities]);
  const triage = useMemo(() => buildTriage(document, flows), [document, flows]);
  const storyTriage = selectedFlowId
    ? triage.byFlow.get(selectedFlowId)
    : undefined;
  const nextInStory = storyTriage && nextTriageItem(storyTriage, reviewJump);
  const nextInInbox = nextTriageItem(triage.inbox, reviewJump);
  const pendingAssumptions = triage.inbox.filter(
    ({ kind }) => kind === 'assumption',
  );
  const nextAssumption = nextTriageItem(pendingAssumptions, reviewJump);
  const { journeys, structuralFlows } = useMemo(
    () => ({
      journeys: flows.filter(({ journey }) => journey),
      structuralFlows: flows.filter(({ source }) => source === 'structural'),
    }),
    [flows],
  );

  return {
    contextKinds,
    contextLabels,
    terminalWorkObjectRefs,
    inbox: triage.inbox,
    storyTriage,
    nextInStory,
    nextInInbox,
    nextAssumption,
    pendingAssumptionCount: pendingAssumptions.length,
    journeys,
    structuralFlows,
  };
}
