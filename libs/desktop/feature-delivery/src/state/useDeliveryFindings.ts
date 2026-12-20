import { useMemo } from 'react';
import type { PreflightStoryProgress } from '../components/delivery/DeliveryPreflightBar';
import type { FlowScenarioTrace, SensorIssue } from '@evidence/model-core';
import {
  indexFindingsByStep,
  modelHealthFindings,
} from '../model/modelHealthFindings';

type FindingInputs = Omit<
  Parameters<typeof modelHealthFindings>[0],
  'sensorIssues'
> & {
  sensorIssues?: readonly SensorIssue[];
  flows: readonly FlowScenarioTrace[];
};

export function useDeliveryFindings({
  graph,
  validation,
  analysis,
  sensorIssues,
  sync,
  acceptance,
  flows,
}: FindingInputs) {
  const routes = analysis?.reviewRoutes;
  const routeLabels = useMemo(() => {
    const labels = new Map<string, string>();
    for (const { entityRef, method, path } of routes ?? [])
      if (!labels.has(entityRef))
        labels.set(entityRef, method.toUpperCase() + ' ' + path);
    return labels;
  }, [routes]);
  const findings = useMemo(
    () =>
      modelHealthFindings({
        graph,
        validation,
        analysis,
        sensorIssues: sensorIssues ?? [],
        sync,
        acceptance,
      }),
    [graph, validation, analysis, sensorIssues, sync, acceptance],
  );
  const findingsByStep = useMemo(
    () => indexFindingsByStep(findings, flows),
    [findings, flows],
  );
  const blockers = useMemo(
    () => findings.filter(({ blocking }) => blocking),
    [findings],
  );
  const storyProgress = useMemo(() => {
    const progress = new Map<string, PreflightStoryProgress>();
    const readiness = new Map(
      analysis?.storyReadiness?.map((report) => [report.storyId, report]),
    );
    for (const flow of analysis?.storyFlows ?? []) {
      const report = readiness.get(flow.storyId);
      if (report?.template) continue;
      const own = findingsByStep.get(flow.storyId);
      progress.set(flow.storyId, {
        id: flow.storyId,
        title: flow.title,
        total: report?.totalSteps ?? flow.steps.length,
        exampleReady:
          report?.steps.length === report?.totalSteps && report
            ? report.totalSteps -
              new Set(
                report.steps
                  .filter(({ ownGaps }) =>
                    ownGaps.some(({ category }) => category === 'example'),
                  )
                  .map(({ stepSequence }) => stepSequence),
              ).size
            : undefined,
        routeCount: flow.steps.filter(({ routeId }) => routeId !== null).length,
        compiled: report?.compiledPrefixLength,
        blocked:
          !!own &&
          [...own.values()].some((items) =>
            items.some(({ blocking }) => blocking),
          ),
      });
    }
    return progress;
  }, [analysis, findingsByStep]);
  return { findings, findingsByStep, blockers, routeLabels, storyProgress };
}
