import { useMemo } from 'react';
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
  return { findings, findingsByStep, blockers, routeLabels };
}
