import {
  DomainStoryASTSchema,
  type DomainStoryAST,
} from '@evidence-poc/evidence-schema';
import type { DomainGraph } from '../model/graph.js';
import type {
  DispatchCommand,
  DispatchResult,
  DomainFactInstance,
} from './types.js';

export interface DispatchRecord {
  command: DispatchCommand;
  result: DispatchResult;
  asOf: string;
}

export function storyDraft(
  graph: DomainGraph,
  seeds: readonly DomainFactInstance[],
  history: readonly DispatchRecord[],
  title: string,
): DomainStoryAST {
  let number = 1;
  while (
    graph.document.stories.some((story) => story.id === `session-${number}`)
  )
    number++;
  const story: DomainStoryAST = {
    type: 'story',
    id: `session-${number}`,
    title,
    kind: 'primary',
    fixtures: [],
    steps: [],
  };
  const refs = new Map<string, string>();
  for (const [index, seed] of seeds.entries()) {
    const id = `seed-${index + 1}`;
    story.fixtures!.push({
      id,
      workObjectRef: seed.entityRef,
      dependsOn: seed.parentRefs.map((parent) => refs.get(parent)!),
      values: structuredClone(seed.values),
    });
    refs.set(seed.instanceId, id);
  }
  for (const [index, { command, result, asOf }] of history.entries()) {
    const entity = graph.getEntity(command.entityRef);
    if (entity?.category !== 'evidence') continue;
    const id = `fact-${index + 1}`;
    const dependencies = command.parentInstanceIds
      .map((parent) => refs.get(parent))
      .filter((ref): ref is string => !!ref);
    const actorRef = command.actingRoleRef;
    const common = {
      id,
      workObjectRef: entity.id,
      asOf,
      actorRef,
      values: structuredClone(result.ok ? result.instance.values : {}),
    };
    if (!actorRef)
      throw new Error(
        'An evidence step needs an acting role to export a story.',
      );
    const rejected =
      !result.ok &&
      result.code === 'capability.rejected' &&
      result.capabilityRef;
    const roleKey = rejected && graph.getEntity(rejected.roleRef)?.key;
    story.steps.push({
      ...common,
      actorRef,
      activity: '提交',
      sequence: story.steps.length + 1,
      basedOn: dependencies,
      expectedStatus: result.status,
      ...(!result.ok &&
        result.code !== 'capability.rejected' && {
          expect: { '$.code': result.code },
        }),
      ...(rejected &&
        roleKey &&
        rejected.errorCode && {
          expect: {
            capabilityError: {
              roleKey,
              operation: rejected.operation,
              errorCode: rejected.errorCode,
            },
          },
        }),
      ...(!result.ok && { inputs: structuredClone(command.callerInputs) }),
    });
    if (result.ok) refs.set(result.instance.instanceId, id);
  }
  if ((story.steps.at(-1)?.expectedStatus ?? 0) >= 400) story.kind = 'negative';
  return DomainStoryASTSchema.parse(story);
}
