import { toFlowPrefixProgress } from '@evidence/acceptance-compiler';
import type { ChainStartInput } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type {
  FlowPrefixProgress,
  FlowScenarioTrace,
} from '@evidence/model-core';
import type { AggregateStory } from '@evidence/schema';

export interface ActiveChainTarget {
  sequence: number;
  ref: string;
  entityId: string;
}

type ChainRequest = Omit<ChainStartInput, 'id' | 'target'>;

export function chainPlanOf({
  analysis,
  rootPath,
  revision,
  story,
  sequence,
  domain,
}: {
  analysis: LiveDeliveryPreview | null;
  rootPath: string;
  revision: number;
  story?: Pick<FlowScenarioTrace, 'flowId' | 'steps' | 'journey'>;
  sequence: number | null;
  domain?: {
    story?: Pick<AggregateStory, 'id' | 'steps'>;
    stepRef?: string;
  };
}) {
  const storyFlow = analysis?.storyFlows.find(
    ({ storyId }) => storyId === story?.flowId,
  );
  const flowId = domain ? domain.story?.id : storyFlow?.storyId;
  const activeWork =
    story?.steps.find((step) => step.sequence === sequence) ??
    story?.steps.find(({ origin }) => story.journey || origin === 'local');
  const domainStory = domain?.story;
  const domainTargets = domainStory?.steps.map(
    (step, index): ActiveChainTarget => ({
      ref: domainStory.id + '#' + step.id,
      entityId: step.entityRef,
      sequence: index + 1,
    }),
  );
  const domainTarget =
    domainTargets?.find(({ ref }) => ref === domain?.stepRef) ??
    domainTargets?.[0];
  const target = domain ? domainTarget : activeWork;
  const targets =
    (domain
      ? domainTargets
      : story?.steps.filter(
          ({ origin }) => story.journey || origin === 'local',
        )) ?? [];
  const reports = analysis?.storyReadiness;
  const readiness = reports?.find(({ storyId }) => storyId === flowId);
  // Legacy previews omit readiness. An explicit report set must confirm a prefix.
  const executable =
    !!domain?.story ||
    reports === undefined ||
    (readiness?.compiledPrefixLength ?? 0) > 0;
  const request: ChainRequest | undefined =
    analysis?.revision === revision && flowId && executable
      ? { rootPath, revision, flowId }
      : undefined;

  return {
    request,
    flowId,
    activeWork,
    domainTarget,
    target,
    targets,
    targetOfRef: (ref: string | null): ActiveChainTarget | undefined =>
      targets.find((step) => step.ref === ref) ?? target,
  };
}

export function navigatorFlowProgress(
  flows: readonly Pick<FlowScenarioTrace, 'flowId' | 'prefixProgress'>[],
  reports: LiveDeliveryPreview['storyReadiness'],
  stale: boolean,
) {
  const progress = new Map<string, FlowPrefixProgress>();
  for (const { flowId, prefixProgress } of flows) {
    if (prefixProgress) progress.set(flowId, prefixProgress);
  }
  if (!stale) {
    for (const report of reports ?? []) {
      progress.set(report.storyId, toFlowPrefixProgress(report));
    }
  }
  return progress;
}
