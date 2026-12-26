import {
  copyObservedCapabilityAliases,
  storyStepObservations,
} from '../queries/storyLineage.js';
import type { DomainGraph } from '../model/graph.js';
import { deriveValues, type RuleFact } from './ruleEvaluation.js';
import { traceReceiptDerivation } from '../story/storyReceiptRuleTrace.js';
import type { StoryReceiptFieldTrace } from './types.js';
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
  includeReceiptEvidence = false,
) {
  type RehearsalFact = RuleFact & {
    stepRef: string;
    parents: readonly string[];
    receiptFields?: Record<string, StoryReceiptFieldTrace>;
  };
  const facts = new Map<string, RehearsalFact>(
    fixtures.map((fixture) => [
      fixture.ref,
      {
        entityRef: fixture.workObjectRef,
        stepRef: fixture.ref,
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
    const current: RehearsalFact = {
      entityRef,
      stepRef: step.ref,
      values,
      parents,
    };
    const record = (name: string, provenance: StoryReceiptFieldTrace) => {
      (current.receiptFields ??= Object.create(null))[name] = provenance;
    };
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
          const source = upstream.find((fact) => fact.entityRef === sourceRef);
          const value = source?.values[attribute];
          if (value !== undefined && source) {
            values[attr.name] = value;
            if (includeReceiptEvidence)
              record(attr.name, {
                kind: 'reference',
                source: {
                  ref: source.stepRef,
                  entityRef: sourceRef,
                  attribute,
                },
              });
          }
        } else if (
          attr.source?.kind !== 'capability-output' &&
          (attr.timeRole === 'start' || attr.timeRole === 'occurrence')
        ) {
          values[attr.name] = step.asOf;
        }
      }
      const inputs = [...upstream, current];
      deriveValues(
        graph,
        { entityRef, emittedAt: step.asOf },
        inputs,
        values,
        [],
        includeReceiptEvidence
          ? (rule, input) =>
              record(
                rule.target!.attribute,
                traceReceiptDerivation(graph, rule, input, inputs),
              )
          : undefined,
      );
    }
    facts.set(step.ref, current);
  }
  return facts;
}
