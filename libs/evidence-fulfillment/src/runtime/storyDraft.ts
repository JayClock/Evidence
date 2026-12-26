import {
  DomainStoryASTSchema,
  isContractContext,
  type DomainStoryAST,
} from '@evidence/schema';
import {
  deriveStoryStepInputs,
  storyStepObservations,
  type DomainGraph,
} from '@evidence/model-core';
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
  const contexts = history.flatMap(({ command, result }) => {
    const entity = graph.getEntity(command.entityRef);
    return result.ok &&
      entity?.category === 'evidence' &&
      entity.contextRef &&
      isContractContext(graph.getEntity(entity.contextRef))
      ? [entity.contextRef]
      : [];
  });
  const primaryContextRef = contexts[0];
  if (!primaryContextRef)
    throw new Error('故事需要至少一条合同上下文中的已履约事实。');
  const story: DomainStoryAST = {
    type: 'story',
    id: `session-${number}`,
    title,
    kind: 'primary',
    primaryContextRef,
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
    if (!result.ok || entity?.category !== 'evidence') continue;
    const id = `fact-${index + 1}`;
    const dependencies = command.parentInstanceIds
      .map((parent) => refs.get(parent))
      .filter((ref): ref is string => !!ref);
    const actorRef = command.actingRoleRef;
    const fields = new Set(
      [
        ...deriveStoryStepInputs(
          entity,
          graph.rules(),
          graph.outgoing(entity.id),
          { get: graph.getEntity },
        ),
        ...storyStepObservations(entity, graph.rules(), graph),
      ].map(({ name }) => name),
    );
    const common = {
      id,
      workObjectRef: entity.id,
      asOf,
      actorRef,
      values: structuredClone(
        Object.fromEntries(
          Object.entries(result.instance.values).filter(([name]) =>
            fields.has(name),
          ),
        ),
      ),
    };
    if (!actorRef)
      throw new Error(
        'An evidence step needs an acting role to export a story.',
      );
    story.steps.push({
      ...common,
      actorRef,
      activity: '提交',
      sequence: story.steps.length + 1,
      basedOn: dependencies,
    });
    refs.set(result.instance.instanceId, id);
  }
  return DomainStoryASTSchema.parse(story);
}
