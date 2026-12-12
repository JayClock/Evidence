import {
  createAggregateRuntime,
  type AggregateCommand,
} from '@evidence/fulfillment';
import type { DomainModelDocument } from '@evidence/schema';
import type { AcceptanceFlow, AcceptanceStep, DerivedRule } from './types.js';
import type { CompiledDomainStory } from './domainStoryCompiler.js';

/** Replay only successful prefixes. Moving a proven write earlier can break an
 * invariant, repeating it later can violate a state transition. Only emit
 * counterexamples that the actual domain rules reject. */
export function deriveDomainNegativeFlows(
  model: DomainModelDocument,
  compiled: CompiledDomainStory[],
  auth: boolean,
) {
  const seen = new Set<string>();
  const cases: AcceptanceFlow[] = [];
  for (const { flow, story, trace } of compiled) {
    for (const [i, entry] of trace.entries()) {
      const source = flow.steps[i]!;
      if (!source.route.domainWrite) continue;
      const { ownerRoleRefs } = source.route.domainWrite;
      const { command, step } = entry;
      function probe(
        rule: DerivedRule,
        length: number,
        change: Partial<AggregateCommand>,
        wire: Partial<AcceptanceStep> = {},
      ) {
        const key = `${source.route.id}.${rule}`;
        if (seen.has(key)) return;
        const runtime = createAggregateRuntime(model);
        const previous = trace.slice(0, length);
        for (const event of previous)
          if (!runtime.execute(event.command).ok) return;
        const latest = previous.findLast((event) => event.root === entry.root);
        const ifMatch = source.ifMatchFrom ? latest?.result.etag : undefined;
        const rejection = runtime.execute({ ...command, ifMatch, ...change });
        if (rejection.ok) return;
        const codes: Partial<Record<DerivedRule, string>> = {
          'domain.before_write': 'guard.rejected',
          'domain.on_write': 'invariant.violated',
          'request.preconditionFailed': 'request.preconditionFailed',
          'auth.forbidden_role': 'role.forbidden',
          'auth.foreign_instance': 'role.forbidden',
          'input.forbidden_field': 'input.forbiddenField',
        };
        if (rejection.code !== codes[rule]) return;
        seen.add(key);
        const id = `${story.id}__domain__${step.id}__${rule.replace(/[._]/g, '-')}`;
        const ifMatchFrom =
          ifMatch && latest ? `${story.id}#${latest.step.id}` : undefined;
        const dependencies = source.dependencies.filter(
          (ref) => ref !== source.ifMatchFrom,
        );
        if (ifMatchFrom) dependencies.push(ifMatchFrom);
        cases.push({
          ...flow,
          id,
          origin: 'derived',
          tier: 'derived_negative',
          parentFlowId: story.id,
          derivation: {
            rule,
            sourceFlowId: story.id,
            sourceStepRef: source.ref,
            distinguishingKey: rejection.failedRuleRef ?? source.route.id,
          },
          steps: [
            ...structuredClone(flow.steps.slice(0, length)),
            {
              ...structuredClone(source),
              ref: `${id}#reject`,
              status: rejection.status,
              dependencies,
              ifMatchFrom,
              generatedId: undefined,
              requiresLocation: undefined,
              singletonLocation: undefined,
              responseSchemaRef: undefined,
              captures: {},
              requiredLinkRels: [],
              assertions: {
                '$.status': rejection.status,
                '$.code': rejection.code,
                ...(rejection.failedRuleRef && {
                  '$.failedRuleRef': rejection.failedRuleRef,
                }),
              },
              ...wire,
            },
          ],
        });
      }
      if (step.operation !== 'delete') {
        const inputs = { ...source.inputs, id: 'forbidden' };
        probe('input.forbidden_field', i, { values: inputs }, { inputs });
      }
      if (source.ifMatchFrom)
        probe(
          'request.preconditionFailed',
          i,
          { ifMatch: '"stale"' },
          { staleIfMatch: true },
        );
      if (auth) {
        const other = model.entities.find(
          (entity) =>
            entity.category === 'role' &&
            entity.kind === 'party' &&
            entity.contextRef === story.contextRef &&
            !source.route.allowedPartyRoleRefs.includes(entity.id),
        );
        if (other)
          probe(
            'auth.forbidden_role',
            i,
            { actingRoleRef: other.id },
            { actingRoleRef: other.id },
          );
        if (
          ownerRoleRefs.includes(step.actingRoleRef) &&
          command.address.length
        )
          probe(
            'auth.foreign_instance',
            i,
            { actor: 'foreign' },
            { actorSlot: 'foreign' },
          );
      }
      const inputs = model.rules.flatMap((rule) =>
        (rule.counterexamples ?? [])
          .filter(
            (example) =>
              example.storyId === story.id &&
              example.atStepId === step.id &&
              example.inputs,
          )
          .map((example) => ({ ...source.inputs, ...example.inputs })),
      );
      const earliest =
        trace.findIndex(
          (event) =>
            event.step.id === (step.parentStepRef ?? step.targetStepRef),
        ) + 1;
      for (const rule of ['domain.before_write', 'domain.on_write'] as const) {
        for (const values of inputs)
          probe(rule, i, { values }, { inputs: values });
        for (let n = earliest; n <= trace.length; n++)
          if (n !== i) probe(rule, n, {});
      }
    }
  }
  return cases;
}
