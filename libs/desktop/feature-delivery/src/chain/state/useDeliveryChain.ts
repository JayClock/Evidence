import { useMemo } from 'react';
import type { FlowScenarioTrace } from '@evidence/model-core';
import { chainPlanOf, navigatorFlowProgress } from './chainPlan';
import { useChainSession } from './useChainSession';

type DeliveryChainOptions = Parameters<typeof chainPlanOf>[0] &
  Pick<
    Parameters<typeof useChainSession>[0],
    'api' | 'enabled' | 'navigationVersion' | 'focusEntity'
  > & {
    flows: readonly FlowScenarioTrace[];
    stale: boolean;
  };

export function useDeliveryChain({
  api,
  enabled,
  navigationVersion,
  focusEntity,
  flows,
  stale,
  analysis,
  ...selection
}: DeliveryChainOptions) {
  const current = stale ? null : analysis;
  const plan = chainPlanOf({ ...selection, analysis: current });
  const chain = useChainSession({
    api,
    enabled: enabled && !stale,
    navigationVersion,
    focusEntity,
    request: plan.request,
    activeTarget: plan.target,
  });
  const reports = current?.storyReadiness;
  const flowProgress = useMemo(
    () => navigatorFlowProgress(flows, reports, stale),
    [flows, reports, stale],
  );
  return {
    chain,
    chainTarget: plan.targetOfRef(chain.focusedStep),
    activeWork: plan.activeWork,
    domainStepRef: plan.domainTarget?.ref,
    flowId: plan.flowId,
    flowProgress,
  };
}
