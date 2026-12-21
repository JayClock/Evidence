import { useLayoutEffect, useMemo, useState } from 'react';
import type { FlowScenarioTrace } from '@evidence/model-core';
import { chainPlanOf, navigatorFlowProgress } from './chainPlan';
import {
  useChainSession,
  type ChainRunReport,
  type ChainSession,
} from './useChainSession';

type DeliveryChainOptions = Parameters<typeof chainPlanOf>[0] &
  Pick<
    Parameters<typeof useChainSession>[0],
    | 'api'
    | 'workspaceId'
    | 'enabled'
    | 'navigationVersion'
    | 'focusEntity'
    | 'visible'
    | 'mode'
  > & {
    flows: readonly FlowScenarioTrace[];
    stale: boolean;
  };

export function useDeliveryChain({
  api,
  workspaceId,
  enabled,
  navigationVersion,
  visible,
  mode,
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
    workspaceId,
    enabled: enabled && !stale,
    navigationVersion,
    visible,
    mode,
    focusEntity,
    request: plan.request,
    activeTarget: plan.target,
  });
  const flowOwner = selection.domain?.story?.id ?? selection.story?.flowId;
  const [archive, setArchive] = useState<{
    rootPath: string;
    workspaceId?: string;
    environment: ChainSession['target'];
    resetVersion: number;
    report: ChainRunReport;
  }>();
  const currentArchive =
    archive?.rootPath === selection.rootPath &&
    archive.workspaceId === workspaceId &&
    archive.environment === chain.target &&
    archive.resetVersion === chain.resetVersion &&
    archive.report.flowId === flowOwner
      ? archive
      : undefined;
  useLayoutEffect(() => {
    if (
      chain.report?.stop &&
      chain.report.stop.kind !== 'error' &&
      chain.report !== currentArchive?.report
    ) {
      setArchive({
        rootPath: selection.rootPath,
        workspaceId,
        environment: chain.target,
        resetVersion: chain.resetVersion,
        report: chain.report,
      });
    } else if (
      archive &&
      (!currentArchive ||
        (chain.report &&
          (!chain.report.stop || chain.report.stop.kind === 'error')))
    ) {
      setArchive(undefined);
    }
  }, [
    archive,
    chain.report,
    chain.resetVersion,
    chain.target,
    currentArchive,
    selection.rootPath,
    workspaceId,
  ]);
  const reports = current?.storyReadiness;
  const flowProgress = useMemo(
    () => navigatorFlowProgress(flows, reports, stale),
    [flows, reports, stale],
  );
  const focused = chain.snapshot?.steps.find(
    ({ ref }) => ref === chain.focusedStep,
  );
  const chainTarget =
    focused &&
    plan.target &&
    !plan.targets.some(({ ref }) => ref === focused.ref)
      ? {
          ref: focused.ref,
          entityId: focused.entityId,
          sequence: plan.target.sequence,
        }
      : plan.targetOfRef(chain.focusedStep);
  return {
    chain,
    chainReport: chain.report ?? currentArchive?.report,
    chainTarget,
    chainTargets: plan.targets,
    activeWork: plan.activeWork,
    domainStepRef: plan.domainTarget?.ref,
    flowId: plan.flowId,
    flowProgress,
  };
}
