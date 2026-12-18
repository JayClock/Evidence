import {
  copyObservedCapabilityAliases,
  storyStepObservations,
} from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import { deriveValues, type RuleFact } from './ruleEvaluation.js';
import type {
  ResolvedStoryFixture,
  ResolvedStoryStep,
} from './storyResolver.js';

/** Display and evidence review use computed facts without writing them back into caller samples. */
export function projectRehearsalFacts(
  graph: DomainGraph,
  {
    fixtures,
    steps,
  }: {
    fixtures: readonly ResolvedStoryFixture[];
    steps: readonly ResolvedStoryStep[];
  },
) {
  type RehearsalFact = RuleFact & { parents: readonly string[] };
  const facts = new Map<string, RehearsalFact>(
    fixtures.map((fixture) => [
      fixture.ref,
      {
        entityRef: fixture.workObjectRef,
        values: fixture.values,
        parents: fixture.dependsOn,
      },
    ]),
  );
  for (const step of steps) {
    const entityRef = step.workObjectRef;
    const parents = [
      ...step.basedOn,
      ...Object.values(step.pathParameters ?? {}).map(({ stepRef }) => stepRef),
    ];
    const entity = graph.getEntity(entityRef);
    const values = entity
      ? copyObservedCapabilityAliases(
          storyStepObservations(entity, graph.rules(), graph),
          step.values,
        )
      : { ...step.values };
    if (step.asOf) {
      const seen = new Set(parents);
      const upstream: RehearsalFact[] = [];
      for (const ref of seen) {
        const fact = facts.get(ref);
        if (!fact) continue;
        if (fact.entityRef !== entityRef) upstream.push(fact);
        for (const parent of fact.parents) seen.add(parent);
      }
      for (const attr of graph.attributesOf(entityRef)) {
        if (attr.derivedByRuleRef || graph.derivationRule(entityRef, attr.name))
          continue;
        if (attr.source?.kind === 'reference') {
          const { entityRef: sourceRef, attribute } = attr.source;
          const value = upstream.find((fact) => fact.entityRef === sourceRef)
            ?.values[attribute];
          if (value !== undefined) values[attr.name] = value;
        } else if (
          attr.source?.kind !== 'capability-output' &&
          (attr.timeRole === 'start' || attr.timeRole === 'occurrence')
        ) {
          values[attr.name] = step.asOf;
        }
      }
      deriveValues(
        graph,
        { entityRef, emittedAt: step.asOf },
        [...upstream, { entityRef, values }],
        values,
        [],
      );
    }
    facts.set(step.ref, { entityRef, values, parents });
  }
  return facts;
}
