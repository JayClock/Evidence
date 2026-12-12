import type { AggregateStory, DomainModelDocument } from '@evidence/schema';
import {
  createAggregateRuntime,
  type AggregateCommand,
} from '../runtime/aggregateRuntime.js';

/** Resolve references once for OpenAPI examples, HTTP compilation and negative replay. */
export function rehearseAggregate(
  model: DomainModelDocument,
  story: AggregateStory,
) {
  const runtime = createAggregateRuntime(model);
  const prior = new Map<
    string,
    { address: string[]; root: string; ids: string[] }
  >();
  const latest = new Map<string, { etag: string; stepId: string }>();
  return story.steps.map((step) => {
    const ref = step.parentStepRef ?? step.targetStepRef;
    const from = ref ? prior.get(ref) : undefined;
    const root = from?.root ?? step.id;
    const version = latest.get(root);
    const command: AggregateCommand = {
      operation: step.operation,
      entityRef: step.entityRef,
      actingRoleRef: step.actingRoleRef,
      actor: step.actorSlot ?? 'primary',
      address: from?.address ?? [],
      values: step.values ?? {},
      ...(step.operation !== 'read' && version && { ifMatch: version.etag }),
    };
    const result = runtime.execute(command);
    if (!result.ok)
      throw new Error(
        `${story.id}#${step.id}: ${result.status} ${result.code} ${result.failedRuleRef ?? result.field ?? ''}`,
      );
    const created = step.operation === 'create';
    prior.set(step.id, {
      root,
      address: [...command.address, ...(created ? [result.id] : [])],
      ids: [...(from?.ids ?? []), ...(created ? [step.id] : [])],
    });
    latest.set(root, { etag: result.etag, stepId: step.id });
    return {
      step,
      command,
      result,
      root,
      ancestors: from?.ids ?? [],
      previousStepId: version?.stepId,
      ifMatchStepId: command.ifMatch ? version?.stepId : undefined,
    };
  });
}
