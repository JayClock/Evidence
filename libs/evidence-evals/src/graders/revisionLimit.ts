import { createDomainGraph, resolveStory } from '@evidence/model-core';
import {
  isFulfillmentRequest,
  isTimestampText,
  type DomainModelDocument,
} from '@evidence/schema';
import { replayPrefix } from './replayPrefix.js';

// Labels only locate candidate operations. Dispatch decisions supply the evidence.
export function revisionLimitFinding(document: DomainModelDocument) {
  const graph = createDomainGraph(document);
  const requests = new Set(
    document.entities
      .filter(
        (entity) =>
          isFulfillmentRequest(entity) &&
          /大改|major.?revision|revision.?request|revision.?one|revision.?two/iu.test(
            `${entity.key} ${entity.label}`,
          ),
      )
      .map(({ id }) => id),
  );
  if (!requests.size || requests.size > 2)
    throw new Error('Cannot identify the two free revision slots');
  const flows = document.stories
    .map(({ id }) => resolveStory(document, id))
    .filter(
      (flow) =>
        flow.steps.filter(({ workObjectRef }) => requests.has(workObjectRef))
          .length > 0,
    );
  const main = flows[0];
  if (!main || flows.length !== 1)
    throw new Error(
      'Need one rehearsal with an identifiable free revision request',
    );
  const revisions = main.steps.filter(({ workObjectRef }) =>
    requests.has(workObjectRef),
  );
  const [first, second] = revisions;
  if (!first) throw new Error('Missing free revision request');
  const round = Object.keys(first.values).find((field) =>
    /^(?:revision_)?round(?:_number)?$/u.test(field),
  );
  const run = replayPrefix(graph, main, first);
  let unresolved: string | undefined;
  const last = revisions.at(-1)!;
  for (const step of main.steps.slice(run.at, main.steps.indexOf(last) + 1)) {
    run.emit(run.prefix, step);
    if (!requests.has(step.workObjectRef) || !isTimestampText(step.asOf))
      continue;
    const probe = (values: typeof step.values) => {
      const command = run.command(step, step.asOf!, values);
      return run.prefix
        .fork()
        .dispatch({ ...command, injectedInstanceId: undefined });
    };
    const accepted = run.ids.get(step.ref);
    for (const [label, values] of [
      ['duplicate round', step.values],
      ...(step === second && round
        ? ([['third round', { ...step.values, [round]: 3 }]] as const)
        : []),
    ] as const) {
      const attempt = probe(values);
      if (attempt.ok && attempt.instance.instanceId !== accepted)
        return `${step.ref}: ${label} created another request`;
      if (
        !attempt.ok &&
        !attempt.failedRuleRef &&
        attempt.code !== 'state.conflict'
      )
        unresolved = `${step.ref}: ${label} was rejected without an identifiable business constraint`;
    }
  }
  if (unresolved) throw new Error(unresolved);
  if (
    revisions.length !== 2 ||
    !second ||
    (requests.size === 1
      ? !round || first.values[round] !== 1 || second.values[round] !== 2
      : first.workObjectRef === second.workObjectRef)
  )
    throw new Error(
      'Cannot verify that the rehearsal exercises two distinct free revision slots',
    );
  return undefined;
}
