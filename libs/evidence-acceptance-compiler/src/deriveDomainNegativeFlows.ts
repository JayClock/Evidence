import {
  prepareAggregateRuntime,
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
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  let createRuntime: ReturnType<typeof prepareAggregateRuntime> | undefined;
  for (const { flow, story, trace } of compiled) {
    function replay() {
      const runtime = (createRuntime ??= prepareAggregateRuntime(model))();
      const latest = new Map<string, (typeof trace)[number]>();
      let length = 0;
      return {
        runtime,
        advance(target: number) {
          while (length < target) {
            const entry = trace[length]!;
            if (!runtime.execute(entry.command).ok) return false;
            latest.set(entry.root, entry);
            length++;
          }
          return true;
        },
        latest,
      };
    }
    const original = replay();
    let moved: ReturnType<typeof replay> | undefined;
    let movedLength = 0;
    const stepPositions = new Map<string, number>();
    for (const [i, { step }] of trace.entries())
      if (!stepPositions.has(step.id)) stepPositions.set(step.id, i);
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
        variant = '',
      ) {
        const key = `${source.route.id}.${rule}${variant}`;
        if (seen.has(key)) return;
        let replayed = original;
        if (length !== i) {
          if (!moved || movedLength > length) moved = replay();
          movedLength = length;
          replayed = moved;
        }
        if (!replayed.advance(length)) return;
        const latest = replayed.latest.get(entry.root);
        const ifMatch = source.ifMatchFrom ? latest?.result.etag : undefined;
        const rejection = replayed.runtime.preview({
          ...command,
          ifMatch,
          ...change,
        });
        if (rejection.ok) return;
        const codes: Partial<Record<DerivedRule, string>> = {
          'domain.before_write': 'guard.rejected',
          'domain.on_write': 'invariant.violated',
          'request.preconditionFailed': 'request.preconditionFailed',
          'auth.forbidden_role': 'role.forbidden',
          'auth.foreign_instance': 'role.forbidden',
          'input.forbidden_field': 'input.forbiddenField',
          'state.duplicate_singleton': 'state.conflict',
        };
        if (rejection.code !== codes[rule]) return;
        seen.add(key);
        const id = `${story.id}__domain__${step.id}__${rule.replace(/[._]/g, '-')}${variant}`;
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
            distinguishingKey:
              rejection.failedRuleRef ??
              (rejection.field !== 'id' ? rejection.field : undefined) ??
              source.route.id,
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
        const immutable = entities
          .get(command.entityRef)
          ?.attributes?.find(
            (attr) =>
              attr.immutable &&
              attr.name !== 'id' &&
              !source.route.fields.some(({ name }) => name === attr.name),
          );
        const inputs = {
          ...source.inputs,
          [immutable?.name ?? 'id']: 'forbidden',
        };
        probe('input.forbidden_field', i, { values: inputs }, { inputs });
      }
      if (step.operation === 'create' && source.route.shape === 'singleton')
        probe('state.duplicate_singleton', i + 1, {});
      if (source.ifMatchFrom) {
        probe(
          'request.preconditionFailed',
          i,
          { ifMatch: '"stale"' },
          { staleIfMatch: true },
        );
        probe(
          'request.preconditionFailed',
          i,
          { ifMatch: undefined },
          { ifMatchFrom: undefined },
          '-missing',
        );
      }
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
      const events = (['before_write', 'on_write'] as const).filter(
        (event) =>
          original.runtime.hasWriteRules(command.entityRef, event) &&
          !seen.has(`${source.route.id}.domain.${event}`),
      );
      if (!events.length) continue;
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
        (stepPositions.get(step.parentStepRef ?? step.targetStepRef ?? '') ??
          -1) + 1;
      for (const event of events) {
        const rule = `domain.${event}` as const;
        const key = `${source.route.id}.${rule}`;
        for (const values of inputs)
          probe(rule, i, { values }, { inputs: values });
        for (let n = earliest; n <= trace.length && !seen.has(key); n++)
          if (n !== i) probe(rule, n, {});
      }
    }
  }
  return cases;
}
