import {
  canonicalStepRef,
  equalJsonData,
  type AttributeAST,
  type EntityAST,
  type ReadStoryAST,
} from '@evidence/schema';
import type { DiagnosticIndex } from '../diagnostics/diagnosticIndex.js';
import {
  entityTerms,
  fieldRef,
  lowerTerms,
  objectRef,
  projectGlossary,
  ruleRef,
  type GlossaryProjection,
} from '../model/glossaryTerms.js';
import type { DomainGraph } from '../model/graph.js';
import {
  semanticFieldSourceOf,
  semanticTermKey as termKey,
  semanticTermsOf,
} from '../model/semanticResult.js';
import { digestOf } from '../validation/modelDigest.js';
import { storyEntityOccurrences, storyStepLocation } from './storyLocations.js';
import type { FlowScenarioTrace, StoryStepLocation } from './types.js';

type OccurrenceReason =
  | 'receipt'
  | 'actor'
  | 'responsible'
  | 'context'
  | 'basedOn';

export type GlossaryOccurrence = {
  flowId: string;
  stepKey: string;
  entityId: string;
  attribute?: string;
  reason?: OccurrenceReason;
  flowTitle?: string;
  ordinal?: number;
  entityLabel?: string;
  storyKind?: FlowScenarioTrace['kind'];
  journey?: boolean;
  preview?: boolean;
  read?: boolean;
  instanceLabel?: string;
  prerequisiteAlias?: string;
  actTitle?: string;
  evidenceKind?:
    | 'authored-example'
    | 'assertion'
    | 'structural-preview'
    | 'read-only';
  sample?: { value: unknown; source: 'authored' | 'assertion' | 'preview' };
} & Partial<Omit<StoryStepLocation, 'flowId' | 'stepKey'>>;

const append = <T>(map: Map<string, T[]>, key: string, value: T) => {
  const entries = map.get(key);
  if (entries) entries.push(value);
  else map.set(key, [value]);
};

export type GlossaryRoute = {
  id?: string;
  entityRef: string;
  method: string;
  path: string;
};
export type GlossaryRouteRecord = GlossaryRoute & {
  label: string;
  searchTerm: string;
};
export type GlossaryRouteIndex = ReadonlyMap<
  string,
  readonly GlossaryRouteRecord[]
>;

export function indexGlossaryRoutes(
  routes?: readonly GlossaryRoute[],
): GlossaryRouteIndex | undefined {
  if (!routes) return;
  const grouped = new Map<string, GlossaryRouteRecord[]>();
  const seen = new Set<string>();
  for (const { id, entityRef, method, path } of routes) {
    const key = JSON.stringify([entityRef, id, method, path]);
    if (seen.has(key)) continue;
    seen.add(key);
    const label = `${method} ${path}`;
    append(grouped, entityRef, {
      id,
      entityRef,
      method,
      path,
      label,
      searchTerm: label.toLowerCase(),
    });
  }
  return grouped;
}

export function indexGlossaryDiagnostics(
  diagnostics: DiagnosticIndex | null,
  entityId: string,
  complete = true,
) {
  if (diagnostics === null) return 'unchecked';
  return (
    diagnostics.get(entityId)?.severity ?? (complete ? 'clear' : 'unchecked')
  );
}

export interface GlossaryStoryIndex {
  byEntity: ReadonlyMap<string, readonly GlossaryOccurrence[]>;
  byTerm: ReadonlyMap<string, readonly GlossaryOccurrence[]>;
  searchTerms: ReadonlyMap<string, readonly string[]>;
  receiptSearchTerms: ReadonlyMap<string, ReadonlySet<string>>;
  definitionCounts: ReadonlyMap<string, number>;
}

type StoryEntityOccurrence = {
  step: FlowScenarioTrace['steps'][number];
  ordinal: number;
  related: readonly (readonly [string | undefined, OccurrenceReason])[];
};

export interface WorkspaceSearchRecords {
  readonly flows: readonly FlowScenarioTrace[];
  readonly readStories: readonly ReadStoryAST[];
  occurrencesOf(flow: FlowScenarioTrace): readonly StoryEntityOccurrence[];
  storyTitle(id: string): string | undefined;
  entity(id: string): EntityAST | undefined;
  field(entityId: string, name: string): AttributeAST | undefined;
  ruleTermsOf(entityId: string): readonly string[];
  readonly projection: GlossaryProjection;
  readonly stories: GlossaryStoryIndex;
}

/** One immutable model snapshot, shared by the workbench's search surfaces. */
export function createWorkspaceSearchRecords(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  readStories: readonly ReadStoryAST[] = graph.document.readStories,
): WorkspaceSearchRecords {
  const terms = semanticTermsOf(graph);
  const occurrences = new Map<
    FlowScenarioTrace,
    readonly StoryEntityOccurrence[]
  >();
  const occurrencesOf = (flow: FlowScenarioTrace) => {
    let steps = occurrences.get(flow);
    if (!steps) {
      steps = [...storyEntityOccurrences(flow)];
      occurrences.set(flow, steps);
    }
    return steps;
  };
  const ruleTerms = new Map<string, readonly string[]>();
  let titles: Map<string, string> | undefined;
  const storyTitle = (id: string) =>
    (titles ??= new Map(
      graph.document.stories.map(({ id, title }) => [id, title]),
    )).get(id);
  let projection: GlossaryProjection | undefined;
  let stories: GlossaryStoryIndex | undefined;
  return {
    flows,
    readStories,
    occurrencesOf,
    storyTitle,
    entity: terms.entity,
    field: terms.attribute,
    ruleTermsOf(entityId: string) {
      let captions = ruleTerms.get(entityId);
      if (!captions) {
        captions = graph
          .rulesAffecting(entityId)
          .flatMap(({ id, label, expression }) =>
            graph.hasDuplicateRule(id) ? [] : [id, label, expression],
          );
        ruleTerms.set(entityId, captions);
      }
      return captions;
    },
    get projection() {
      return (projection ??= projectGlossary(graph, terms));
    },
    get stories() {
      return (stories ??= buildGlossaryOccurrences(
        graph,
        flows,
        readStories,
        terms,
        occurrencesOf,
        storyTitle,
      ));
    },
  };
}

export function indexGlossaryOccurrences(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  readStories: readonly ReadStoryAST[] = [],
): GlossaryStoryIndex {
  return createWorkspaceSearchRecords(graph, flows, readStories).stories;
}

function buildGlossaryOccurrences(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  readStories: readonly ReadStoryAST[],
  terms: ReturnType<typeof semanticTermsOf>,
  occurrencesOf: WorkspaceSearchRecords['occurrencesOf'],
  storyTitle: WorkspaceSearchRecords['storyTitle'],
): GlossaryStoryIndex {
  const byEntity = new Map<string, GlossaryOccurrence[]>();
  const byTerm = new Map<string, GlossaryOccurrence[]>();
  const searchable = new Map<string, Set<string>>();
  const receiptSearchTerms = new Map<string, Set<string>>();
  const definitions = new Map<string, Set<string>>();
  const snapshot = {
    modelId: graph.document.manifest.id,
    modelDigest: digestOf(graph.document),
  };
  const declared = new Map(
    graph.document.stories.map((story) => [
      story.id,
      new Map(story.steps.map((step) => [step.id, step.values])),
    ]),
  );
  const counterexampleRules = new Map<string, string[]>();
  for (const rule of graph.rules()) {
    if (graph.hasDuplicateRule(rule.id)) continue;
    for (const { storyId, atStepId } of rule.counterexamples ?? []) {
      append(counterexampleRules, canonicalStepRef(storyId, atStepId), rule.id);
    }
  }
  const add = (
    key: string,
    occurrence: GlossaryOccurrence,
    captions: readonly string[],
    original?: string,
  ) => {
    append(byTerm, key, occurrence);
    const terms = searchable.get(key) ?? new Set<string>();
    for (const caption of captions) terms.add(caption);
    searchable.set(key, terms);
    if (original !== undefined) {
      const instances = definitions.get(key) ?? new Set<string>();
      instances.add(original);
      definitions.set(key, instances);
    }
  };
  for (const flow of flows) {
    for (const { step, ordinal, related } of occurrencesOf(flow)) {
      const entity = terms.entity(step.entityId);
      if (!entity) continue;
      const preview = flow.source === 'structural';
      const original =
        !flow.journey && !preview
          ? JSON.stringify([step.storyId, step.stepId])
          : undefined;
      const story = {
        ...storyStepLocation(snapshot, flow.flowId, step, flow.journey),
        sourceKind: preview ? ('structural' as const) : step.origin,
        storyKind: flow.kind,
        flowTitle: flow.flowTitle,
        preview,
        journey: !!flow.journey,
        evidenceKind: preview
          ? ('structural-preview' as const)
          : ('authored-example' as const),
        ordinal,
        entityLabel: step.entityLabel,
        instanceLabel: step.instanceLabel ?? step.prerequisiteAlias,
        prerequisiteAlias: step.prerequisiteAlias,
        actTitle: flow.journey ? storyTitle(step.storyId) : undefined,
      };
      const receiptCaptions = lowerTerms([
        flow.flowId,
        flow.flowTitle,
        step.storyId,
        step.ref,
        step.stepId,
        step.activity,
        step.narration,
        step.entityLabel,
        story.instanceLabel,
        story.actTitle,
        step.prerequisiteAlias,
        `第 ${ordinal} 步 ${step.entityLabel}`,
        `第 ${step.sequence} 步`,
        `${flow.flowTitle} · 第 ${step.sequence} 步 · ${step.entityLabel}`,
        ...related.flatMap(([id, reason]) =>
          id && reason !== 'basedOn' && reason !== 'receipt'
            ? [id, ...entityTerms(terms.entity(id))]
            : [],
        ),
      ]);
      const receiptTerms =
        receiptSearchTerms.get(entity.id) ?? new Set<string>();
      for (const caption of receiptCaptions) receiptTerms.add(caption);
      receiptSearchTerms.set(entity.id, receiptTerms);
      const captions = [
        ...receiptCaptions,
        ...lowerTerms(
          related.flatMap(([id, reason]) =>
            reason === 'basedOn' && id ? entityTerms(terms.entity(id)) : [],
          ),
        ),
      ];
      const seen = new Set<string>();
      for (const [entityId, reason] of related) {
        if (!entityId || seen.has(entityId) || !terms.entity(entityId))
          continue;
        seen.add(entityId);
        const occurrence = { ...story, entityId: step.entityId, reason };
        append(byEntity, entityId, occurrence);
        add(termKey(objectRef(entityId)), occurrence, captions, original);
      }
      const actual = declared.get(step.storyId)?.get(step.stepId);
      const rulesSeen = new Set<string>();
      for (const attribute of entity.attributes ?? []) {
        const name = attribute.name;
        if (terms.attribute(entity.id, name) !== attribute) continue;
        const asserted =
          step.derivedAssertions && Object.hasOwn(step.derivedAssertions, name);
        if (!asserted && !Object.hasOwn(step.values, name)) continue;
        const source =
          !preview &&
          actual &&
          Object.hasOwn(actual, name) &&
          equalJsonData(actual[name], step.values[name])
            ? 'authored'
            : 'preview';
        const sample: NonNullable<GlossaryOccurrence['sample']> =
          asserted && !preview
            ? { value: step.derivedAssertions?.[name], source: 'assertion' }
            : { value: step.values[name], source };
        const occurrence = {
          ...story,
          entityId: step.entityId,
          reason: 'receipt' as const,
          attribute: name,
          evidenceKind:
            sample.source === 'assertion'
              ? ('assertion' as const)
              : sample.source === 'authored'
                ? ('authored-example' as const)
                : ('structural-preview' as const),
          sample,
        };
        add(
          termKey(fieldRef(step.entityId, name)),
          occurrence,
          captions,
          original,
        );
        const ruleId = attribute.derivedByRuleRef;
        if (
          ruleId &&
          !rulesSeen.has(ruleId) &&
          semanticFieldSourceOf(graph, step.entityId, attribute).kind ===
            'derived'
        ) {
          rulesSeen.add(ruleId);
          add(termKey(ruleRef(ruleId)), occurrence, captions, original);
        }
      }
      for (const id of counterexampleRules.get(
        canonicalStepRef(step.storyId, step.stepId),
      ) ?? []) {
        if (rulesSeen.has(id)) continue;
        rulesSeen.add(id);
        add(
          termKey(ruleRef(id)),
          { ...story, entityId: step.entityId, reason: 'receipt' },
          captions,
          original,
        );
      }
    }
  }
  for (const readStory of readStories) {
    for (const step of readStory.steps) {
      const entity = terms.entity(step.targetEntityRef);
      if (!entity) continue;
      const occurrence: GlossaryOccurrence = {
        ...storyStepLocation(snapshot, readStory.id, {
          storyId: readStory.id,
          stepId: step.id,
          ref: canonicalStepRef(readStory.id, step.id),
          origin: 'read',
        }),
        entityId: entity.id,
        read: true,
        evidenceKind: 'read-only',
        flowTitle: readStory.title,
        ordinal: step.sequence,
        entityLabel: entity.label,
      };
      const captions = lowerTerms([
        occurrence.stepKey,
        `第 ${step.sequence} 步 ${entity.label}`,
        readStory.id,
        readStory.title,
        readStory.description,
        step.halRel,
        step.sourceStepRef,
        ...entityTerms(terms.entity(step.actorRef)),
      ]);
      append(byEntity, entity.id, occurrence);
      add(termKey(objectRef(entity.id)), occurrence, captions);
      const receiptTerms =
        receiptSearchTerms.get(entity.id) ?? new Set<string>();
      for (const caption of captions) receiptTerms.add(caption);
      receiptSearchTerms.set(entity.id, receiptTerms);
    }
  }
  return {
    byEntity,
    byTerm,
    searchTerms: new Map(
      [...searchable].map(([key, values]) => [key, [...values]]),
    ),
    receiptSearchTerms,
    definitionCounts: new Map(
      [...definitions].map(([key, values]) => [key, values.size]),
    ),
  };
}
