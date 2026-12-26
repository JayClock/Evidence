import { StoryStepRefSchema } from '@evidence/schema';
import type { StoryCallFrame } from '../queries/storyLineage.js';
import type { DomainGraph } from '../model/graph.js';
import {
  matchesRuleBinding,
  type RuleExecutionOutcome,
} from './ruleEvaluation.js';
import {
  storyReferenceOrigin,
  type ResolvedStoryFixture,
  type ResolvedStoryStep,
} from './storyResolver.js';

type Source = ResolvedStoryStep | ResolvedStoryFixture;
interface StoryBindingRoute {
  readonly id: string;
  readonly path: string;
  readonly parameterEntityRefs: Readonly<Record<string, string>>;
}

export interface StoryEvidenceLocation {
  readonly storyId: string;
  readonly stepId: string;
  readonly stepRef: string;
  readonly entityRef: string;
  readonly prerequisiteAlias?: string;
  readonly callStack?: readonly StoryCallFrame[];
}

export type StoryEvidenceEdge = {
  readonly fromStepRef: string;
  readonly toStepRef: string;
  readonly reference: string;
} & (
  | { readonly field: 'basedOn' | 'dependsOn' }
  | {
      readonly field: 'pathParameters';
      readonly parameter: string;
      readonly jsonpath: string;
    }
);

export type StoryReferenceIssue = {
  readonly message: string;
  readonly field: 'basedOn' | 'pathParameters';
  readonly reference: string;
  readonly parameter?: string;
  readonly code:
    | 'unknown_path_parameter'
    | 'invalid_reference'
    | 'unavailable_reference'
    | 'wrong_path_source'
    | 'invalid_path_capture';
};

type RuleBindingFailure = NonNullable<RuleExecutionOutcome['bindingError']>;
export interface StoryBindingDiagnostic {
  readonly flowId: string;
  readonly journeyId?: string;
  readonly location: StoryEvidenceLocation;
  readonly routeId?: string;
  readonly issues: readonly StoryReferenceIssue[];
  readonly binding?: Omit<RuleBindingFailure, 'candidates'> & {
    readonly matchedCount: number;
  };
  readonly unboundPathParameter?: string;
  readonly allowedBasedOn: readonly string[];
  readonly allowedPathParameters: readonly {
    name: string;
    entityRef: string;
    sources: readonly { stepRef: string; jsonpath: string }[];
  }[];
  readonly candidates: readonly {
    entityRef: string;
    instanceId?: string;
    occurrences: readonly StoryEvidenceLocation[];
    /** Authored spellings in the consumer's scope, not expanded call namespaces. */
    references: readonly string[];
    /** A compact graph of all causal paths from the consumer to this candidate. */
    paths: readonly StoryEvidenceEdge[];
  }[];
}

export function storyEvidenceLocation(source: Source): StoryEvidenceLocation {
  return {
    storyId: source.storyId,
    stepId: source.id,
    stepRef: source.ref,
    entityRef: source.workObjectRef,
    ...(source.prerequisiteAlias && {
      prerequisiteAlias: source.prerequisiteAlias,
    }),
    ...(source.callStack && { callStack: source.callStack }),
  };
}

export function storyEvidenceEdges(source: Source): StoryEvidenceEdge[] {
  const authored = storyReferenceOrigin(source)?.authored;
  const field = 'basedOn' in source ? 'basedOn' : 'dependsOn';
  const originals =
    authored && ('basedOn' in authored ? authored.basedOn : authored.dependsOn);
  return [
    ...('basedOn' in source ? source.basedOn : source.dependsOn).map(
      (toStepRef, index): StoryEvidenceEdge => ({
        fromStepRef: source.ref,
        field,
        reference: originals?.[index] ?? toStepRef,
        toStepRef,
      }),
    ),
    ...Object.entries(source.pathParameters ?? {}).map(
      ([parameter, value]) => ({
        fromStepRef: source.ref,
        field: 'pathParameters' as const,
        parameter,
        reference:
          authored?.pathParameters?.[parameter]?.stepRef ?? value.stepRef,
        toStepRef: value.stepRef,
        jsonpath: value.jsonpath,
      }),
    ),
  ];
}

export function storyReferenceIssues(
  step: ResolvedStoryStep,
  preceding: ReadonlyMap<string, string>,
  route?: StoryBindingRoute,
  emitted?: ReadonlyMap<string, string>,
): StoryReferenceIssue[] {
  const issues: StoryReferenceIssue[] = [];
  for (const edge of storyEvidenceEdges(step)) {
    const { reference } = edge;
    const entityRef = preceding.get(edge.toStepRef);
    if (edge.field === 'pathParameters') {
      const { parameter } = edge;
      const expected = route?.parameterEntityRefs[parameter];
      if (route && !route.path.includes(`{${parameter}}`)) {
        issues.push({
          code: 'unknown_path_parameter',
          field: edge.field,
          parameter,
          reference,
          message: `unknown path parameter '${parameter}'`,
        });
        continue;
      }
      if (entityRef && expected && entityRef !== expected) {
        issues.push({
          code: 'wrong_path_source',
          field: edge.field,
          parameter,
          reference,
          message: `path parameter '${parameter}' needs a preceding '${expected}'`,
        });
        continue;
      }
    }
    if (!entityRef || (emitted && !emitted.has(edge.toStepRef)))
      issues.push({
        code: entityRef ? 'unavailable_reference' : 'invalid_reference',
        field: edge.field === 'pathParameters' ? 'pathParameters' : 'basedOn',
        ...(edge.field === 'pathParameters' && { parameter: edge.parameter }),
        reference,
        message: entityRef
          ? `缺少前置用例 ${edge.toStepRef}。`
          : `requires preceding step '${edge.toStepRef}'`,
      });
  }
  return issues;
}

export function indexStoryBindings(
  graph: DomainGraph,
  flow: {
    flowId: string;
    journey?: true;
    steps: readonly ResolvedStoryStep[];
    fixtures: readonly ResolvedStoryFixture[];
    inputEntities?: ReadonlyMap<string, string>;
  },
) {
  const sources = new Map<string, Source>(
    [...flow.fixtures, ...flow.steps].map((source) => [source.ref, source]),
  );
  const edges = new Map<string, readonly StoryEvidenceEdge[]>();
  const edgesOf = (source: Source) => {
    let value = edges.get(source.ref);
    if (!value) edges.set(source.ref, (value = storyEvidenceEdges(source)));
    return value;
  };
  const causalRefs = (step: ResolvedStoryStep) => {
    const refs = new Set(edgesOf(step).map(({ toStepRef }) => toStepRef));
    for (const ref of refs) {
      const source = sources.get(ref);
      if (source)
        for (const { toStepRef } of edgesOf(source)) refs.add(toStepRef);
    }
    return refs;
  };
  const entityOf = (ref: string) =>
    sources.get(ref)?.workObjectRef ?? flow.inputEntities?.get(ref);
  const positions = new Map(flow.steps.map(({ ref }, index) => [ref, index]));
  const isPreceding = (ref: string, step: ResolvedStoryStep) => {
    const pos = positions.get(ref);
    if (pos === undefined) return entityOf(ref) !== undefined;
    const time = flow.steps[pos]!.asOf;
    return (
      pos < positions.get(step.ref)! &&
      (!time || !step.asOf || Date.parse(time) <= Date.parse(step.asOf))
    );
  };
  let names: Set<string> | undefined;
  const authoredNames = () => {
    if (names) return names;
    names = new Set();
    for (const source of sources.values()) {
      const authored = storyReferenceOrigin(source)?.authored;
      const scope = source.ref
        .slice(0, source.ref.indexOf('#'))
        .split('/')
        .at(-1);
      names.add(source.id);
      names.add(`${scope}#${source.id}`);
      if (authored)
        for (const edge of edgesOf(source)) names.add(edge.reference);
    }
    // Slots, bound inputs and shared seeds may disappear from expanded occurrences.
    // Try their authored names too, but only keep names accepted by the scoped resolver.
    const stories = new Map(
      graph.document.stories.map((story) => [story.id, story]),
    );
    for (const story of stories.values()) {
      for (const { id } of [
        ...story.steps,
        ...(story.inputs ?? []),
        ...(story.fixtures ?? []),
      ]) {
        names.add(id);
        names.add(`${story.id}#${id}`);
      }
      for (const { storyId, alias, stepId } of story.prerequisites ?? []) {
        if (stepId) names.add(`${alias ?? storyId}#${stepId}`);
        if (alias)
          for (const { id } of stories.get(storyId)?.fixtures ?? [])
            names.add(`${alias}#${id}`);
      }
    }
    return names;
  };

  return {
    causalRefs,
    entityOf,
    diagnose(
      step: ResolvedStoryStep,
      options: {
        route?: StoryBindingRoute;
        issues?: readonly StoryReferenceIssue[];
        binding?: RuleBindingFailure;
        instances?: ReadonlyMap<string, string>;
        currentInstanceId?: string;
        unboundPathParameter?: string;
      },
    ): StoryBindingDiagnostic {
      const {
        route,
        issues = [],
        binding,
        instances,
        currentInstanceId,
        unboundPathParameter,
      } = options;
      const resolve = storyReferenceOrigin(step)?.resolve;
      const references = new Map<string, string[]>();
      for (const name of authoredNames()) {
        if (!StoryStepRefSchema.safeParse(name).success) continue;
        const ref = resolve?.(name) ?? name;
        if (!isPreceding(ref, step) || (instances && !instances.has(ref)))
          continue;
        const refs = references.get(ref);
        if (refs) refs.push(name);
        else references.set(ref, [name]);
      }
      const upstream = causalRefs(step);
      const reverse = new Map<string, StoryEvidenceEdge[]>();
      for (const ref of [step.ref, ...upstream]) {
        const source = sources.get(ref);
        if (!source || (ref !== step.ref && !isPreceding(ref, step))) continue;
        for (const edge of edgesOf(source)) {
          const group = reverse.get(edge.toStepRef);
          if (group) group.push(edge);
          else reverse.set(edge.toStepRef, [edge]);
        }
      }
      const exact = binding?.candidates;
      const pathEntity =
        unboundPathParameter &&
        route?.parameterEntityRefs[unboundPathParameter];
      const refsByInstance = new Map<string, string[]>();
      if (instances) {
        for (const [ref, instanceId] of instances) {
          const refs = refsByInstance.get(instanceId);
          if (refs) refs.push(ref);
          else refsByInstance.set(instanceId, [ref]);
        }
      }
      const candidates = exact?.length
        ? exact.map(({ entityRef, instanceId, stepRef }) => ({
            entityRef,
            instanceId,
            refs: stepRef
              ? [stepRef]
              : instanceId === undefined
                ? []
                : instanceId === currentInstanceId
                  ? [step.ref]
                  : (refsByInstance.get(instanceId) ?? []),
          }))
        : [...references.keys()].flatMap((ref) => {
            const entityRef = entityOf(ref)!;
            if (
              (binding &&
                !matchesRuleBinding(graph, entityRef, binding.entityRef)) ||
              (pathEntity && entityRef !== pathEntity)
            )
              return [];
            const instanceId = instances?.get(ref);
            const aliases =
              instanceId === undefined
                ? [ref]
                : refsByInstance.get(instanceId)!;
            const refs = aliases.filter((alias) => references.has(alias));
            return refs[0] === ref ? [{ entityRef, instanceId, refs }] : [];
          });
      return {
        flowId: flow.flowId,
        ...(flow.journey && { journeyId: flow.flowId }),
        location: storyEvidenceLocation(step),
        ...(route && { routeId: route.id }),
        issues,
        ...(binding && {
          binding: {
            ruleRef: binding.ruleRef,
            alias: binding.alias,
            entityRef: binding.entityRef,
            matchedCount: binding.candidates.length,
          },
        }),
        ...(unboundPathParameter && { unboundPathParameter }),
        allowedBasedOn: [...references.values()].flat(),
        allowedPathParameters: Object.entries(route?.parameterEntityRefs ?? {})
          .filter(([name]) => route!.path.includes(`{${name}}`))
          .map(([name, entityRef]) => ({
            name,
            entityRef,
            sources: [...references].flatMap(([ref, names]) =>
              entityOf(ref) === entityRef &&
              graph.attributesOf(entityRef).some(({ name }) => name === 'id')
                ? names.map((stepRef) => ({ stepRef, jsonpath: '$.id' }))
                : [],
            ),
          })),
        candidates: candidates.map(({ entityRef, instanceId, refs }) => {
          const nodes = new Set(refs);
          const paths: StoryEvidenceEdge[] = [];
          for (const ref of nodes)
            for (const edge of reverse.get(ref) ?? []) {
              paths.push(edge);
              nodes.add(edge.fromStepRef);
            }
          return {
            entityRef,
            ...(instanceId !== undefined && { instanceId }),
            occurrences: refs.flatMap((ref) => {
              const source = sources.get(ref);
              return source ? [storyEvidenceLocation(source)] : [];
            }),
            references: refs.flatMap((ref) => references.get(ref) ?? []),
            paths,
          };
        }),
      };
    },
  };
}
