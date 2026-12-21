import {
  buildKeyDataLedger,
  semanticQueryOf,
  semanticTermKey as termKey,
  semanticFieldSourceOf,
  digestOf,
  type SemanticFieldSource,
  type SemanticMatch,
  type StoryStepLocation,
  type SemanticTerm as TermRef,
  type DiagnosticIndex,
  type DomainGraph,
  type FlowScenarioTrace,
  type KeyDataEntry,
} from '@evidence/model-core';
import {
  canonicalStepRef,
  equalJsonData,
  isCapabilityRole,
  isContextEntity,
  isRoleEntity,
  type AttributeAST,
  type ContextEntityAST,
  type EntityAST,
  type ReadStoryAST,
  type RelationshipAST,
  type RoleEntityAST,
  type RuleAST,
} from '@evidence/schema';

export { termKey, type TermRef };

type FieldRef = Extract<TermRef, { kind: 'field' }>;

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
  routeId?: string;
  flowTitle?: string;
  flowLabel?: string;
  stepLabel?: string;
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

interface TermBase<Kind extends TermRef['kind']> {
  kind: Kind;
  ref: Extract<TermRef, { kind: Kind }>;
  label: string;
  name: string;
  meaning?: string;
  meaningSource?: 'model' | 'relationships';
  context?: ContextEntityAST;
  exactTerms: readonly string[];
  searchTerms: readonly string[];
}

type CapabilityOperation = NonNullable<RoleEntityAST['capabilities']>[number];

export interface GlossaryField extends TermBase<'field'> {
  entity: EntityAST;
  attribute: AttributeAST;
  fieldSource: SemanticFieldSource['kind'];
  sourceEvidence: SemanticFieldSource;
  keyData?: KeyDataEntry;
  sourceEntity?: EntityAST;
  sourceIssue?: string;
  capability?: {
    role: RoleEntityAST;
    operation: CapabilityOperation;
    output: CapabilityOperation['outputs'][number];
  };
}

export interface GlossaryRule extends TermBase<'rule'> {
  rule: RuleAST;
  reads: readonly FieldRef[];
  unknownReads: readonly SemanticMatch['unknownReads'][number][];
  readCoverage: SemanticMatch['coverage'];
  writes: readonly FieldRef[];
}

export interface GlossaryObject extends TermBase<'object'> {
  entity: EntityAST;
  roles: readonly RoleEntityAST[];
  relationships: readonly {
    relation: RelationshipAST;
    direction: 'incoming' | 'outgoing';
    entity?: EntityAST;
  }[];
  fields: readonly GlossaryField[];
  rules: readonly GlossaryRule[];
  contained: readonly EntityAST[];
  relationshipTerms: readonly string[];
}

export type GlossaryTerm = GlossaryObject | GlossaryField | GlossaryRule;

type ImpactEdge = {
  from: TermRef;
  to: TermRef;
  via: TermRef;
  kind:
    | 'derivation'
    | 'rule-read'
    | 'rule-write'
    | 'reference'
    | 'capability-output';
};

export type GlossaryImpact = ImpactEdge & { depth: number; visited: boolean };

export interface GlossaryProjection {
  terms: readonly GlossaryTerm[];
  objects: readonly GlossaryObject[];
  byKey: ReadonlyMap<string, GlossaryTerm>;
  upstream: ReadonlyMap<string, readonly ImpactEdge[]>;
  downstream: ReadonlyMap<string, readonly ImpactEdge[]>;
}

const lowerTerms = (terms: readonly (string | null | undefined)[]) =>
  terms.flatMap((term) => (term ? [term.toLowerCase()] : []));

const entityTerms = (entity?: EntityAST) =>
  entity
    ? [
        entity.label,
        entity.name,
        entity.key,
        entity.id,
        ...(entity.aliases ?? []),
      ]
    : [];

const objectRef = (entityId: string): GlossaryObject['ref'] => ({
  kind: 'object',
  entityId,
});
const fieldRef = (entityId: string, attribute: string): FieldRef => ({
  kind: 'field',
  entityId,
  attribute,
});
const ruleRef = (ruleId: string): GlossaryRule['ref'] => ({
  kind: 'rule',
  ruleId,
});

const append = <T>(map: Map<string, T[]>, key: string, value: T) => {
  const entries = map.get(key);
  if (entries) entries.push(value);
  else map.set(key, [value]);
};

/** The same declaration on the attribute and derivation must identify the write. */
function derivationMatches(
  graph: DomainGraph,
  entityId: string,
  attribute: AttributeAST,
) {
  const rule =
    attribute.derivedByRuleRef && graph.getRule(attribute.derivedByRuleRef);
  return (
    !!rule &&
    rule.kind === 'derivation' &&
    rule.target?.entityRef === entityId &&
    rule.target?.attribute === attribute.name
  );
}

function projectFields(
  graph: DomainGraph,
  entities: ReadonlyMap<string, EntityAST>,
) {
  const ledger = buildKeyDataLedger(graph.document);
  const keyData = new Map(
    ledger.entries.map((entry) => [
      termKey(fieldRef(entry.entityRef, entry.attribute)),
      entry,
    ]),
  );
  const byEntity = new Map<string, GlossaryField[]>();
  for (const entity of entities.values()) {
    const context =
      'contextRef' in entity ? entities.get(entity.contextRef) : undefined;
    for (const attribute of graph.attributesOf(entity.id)) {
      const ref = fieldRef(entity.id, attribute.name);
      const keyEntry = keyData.get(termKey(ref));
      const source = attribute.source;
      const sourceIssue = ledger.sourceIssueOf(entity.id, attribute.name);
      const sourceEntity =
        source?.kind === 'reference'
          ? entities.get(source.entityRef)
          : source?.kind === 'capability-output'
            ? entities.get(source.roleRef)
            : undefined;
      let capability: GlossaryField['capability'];
      if (
        !sourceIssue &&
        source?.kind === 'capability-output' &&
        isCapabilityRole(sourceEntity)
      ) {
        const operation = sourceEntity.capabilities?.find(
          ({ name }) => name === source.operation,
        );
        const output = operation?.outputs.find(
          ({ name }) => name === source.output,
        );
        if (operation && output)
          capability = { role: sourceEntity, operation, output };
      }
      const rule = attribute.derivedByRuleRef
        ? graph.getRule(attribute.derivedByRuleRef)
        : undefined;
      const sourceEvidence = semanticFieldSourceOf(
        graph,
        entity.id,
        attribute,
        sourceIssue?.message,
        keyEntry?.decisionOwed,
      );
      append(byEntity, entity.id, {
        kind: 'field',
        ref,
        entity,
        attribute,
        label: attribute.label,
        name: attribute.name,
        meaning: attribute.meaning || attribute.notes,
        meaningSource:
          attribute.meaning || attribute.notes ? 'model' : undefined,
        context: isContextEntity(context) ? context : undefined,
        fieldSource: sourceEvidence.kind,
        sourceEvidence,
        keyData: keyEntry,
        sourceEntity,
        sourceIssue: sourceIssue?.message,
        capability,
        exactTerms: lowerTerms([attribute.label, attribute.name]),
        searchTerms: lowerTerms([
          attribute.label,
          attribute.name,
          attribute.meaning,
          attribute.notes,
          attribute.valueType,
          ...entityTerms(entity),
          ...entityTerms(context),
          ...entityTerms(sourceEntity),
          source?.kind === 'reference' ? source.attribute : undefined,
          capability?.operation.name,
          capability?.operation.label,
          capability?.output.name,
          capability?.output.label,
          rule?.id,
          rule?.label,
          rule?.expression,
        ]),
      });
    }
  }
  return byEntity;
}

function projectRules(graph: DomainGraph) {
  const rules = new Map<string, GlossaryRule>();
  const query = semanticQueryOf(graph);
  for (const rule of graph.rules()) {
    const { data } = query(ruleRef(rule.id));
    if (data.status !== 'found') continue;
    const { reads, writes, unknownReads, coverage } = data;
    const fields = new Map<string, FieldRef>();
    for (const input of reads) {
      const ref = fieldRef(input.entityRef, input.attribute);
      fields.set(termKey(ref), ref);
    }
    const context = graph.getEntity(rule.contextRef);
    rules.set(rule.id, {
      kind: 'rule',
      ref: ruleRef(rule.id),
      rule,
      label: rule.label,
      name: rule.id,
      meaning: rule.description || rule.notes,
      meaningSource: rule.description || rule.notes ? 'model' : undefined,
      context: isContextEntity(context) ? context : undefined,
      reads: [...fields.values()],
      unknownReads,
      readCoverage: coverage,
      writes: writes.map(({ entityId, attribute }) =>
        fieldRef(entityId, attribute),
      ),
      exactTerms: lowerTerms([rule.label, rule.id]),
      searchTerms: lowerTerms([
        rule.label,
        rule.id,
        rule.description,
        rule.notes,
        rule.expression,
        rule.kind,
        rule.trigger?.event,
        ...entityTerms(context),
        ...entityTerms(
          rule.trigger && graph.getEntity(rule.trigger.subjectRef),
        ),
        ...Object.values(rule.bindings).flatMap((binding) =>
          'ref' in binding ? entityTerms(graph.getEntity(binding.ref)) : [],
        ),
        ...writes.flatMap(({ entityId, attribute }) => [
          attribute,
          ...entityTerms(graph.getEntity(entityId)),
        ]),
      ]),
    });
  }
  return rules;
}

function describeRelationship(
  entity: EntityAST,
  relationships: GlossaryObject['relationships'],
) {
  const example =
    relationships.find(
      ({ relation, entity }) => entity && relation.kind === 'plays_role',
    ) ?? relationships.find(({ entity }) => entity);
  if (!example?.entity) return;
  const { relation, direction, entity: related } = example;
  if (relation.kind === 'plays_role') {
    return direction === 'outgoing'
      ? `「${entity.label}」可在业务中扮演「${related.label}」角色。`
      : `「${entity.label}」是由「${related.label}」扮演的业务角色。`;
  }
  const [source, target] =
    direction === 'outgoing' ? [entity, related] : [related, entity];
  return `「${source.label}」${relation.kind === 'signs' ? '签约创建' : '引用'}「${target.label}」（${relation.label}）。`;
}

/** Model-only index. Stories, route analysis and diagnostics can change independently. */
export function projectGlossary(graph: DomainGraph): GlossaryProjection {
  const entities = new Map(
    graph.entities().map((entity) => [entity.id, entity]),
  );
  const fields = projectFields(graph, entities);
  const rules = projectRules(graph);
  const triggered = new Map<string, GlossaryRule[]>();
  for (const term of rules.values()) {
    const { trigger } = term.rule;
    if (!trigger) continue;
    append(triggered, trigger.subjectRef, term);
    if (trigger.requestRef && trigger.requestRef !== trigger.subjectRef)
      append(triggered, trigger.requestRef, term);
  }
  const objects: GlossaryObject[] = [];
  for (const entity of entities.values()) {
    const context =
      'contextRef' in entity ? entities.get(entity.contextRef) : undefined;
    const roleRefs = new Set(
      'roleRefs' in entity ? entity.roleRefs : undefined,
    );
    if (entity.category === 'evidence' && entity.responsibleRoleRef)
      roleRefs.add(entity.responsibleRoleRef);
    const relationships: GlossaryObject['relationships'] = [
      ...graph.outgoing(entity.id).map((relation) => ({
        relation,
        direction: 'outgoing' as const,
        entity: entities.get(relation.targetRef),
      })),
      ...graph.incoming(entity.id).map((relation) => ({
        relation,
        direction: 'incoming' as const,
        entity: entities.get(relation.sourceRef),
      })),
    ];
    for (const { relation, direction } of relationships) {
      if (direction === 'outgoing' && relation.kind === 'plays_role')
        roleRefs.add(relation.targetRef);
    }
    const roles = [...roleRefs]
      .map((id) => entities.get(id))
      .filter(isRoleEntity);
    const scopedRules =
      entity.category === 'context'
        ? graph.rulesInContext(entity.id)
        : graph.rulesAffecting(entity.id);
    const objectRules = [
      ...new Set([
        ...scopedRules.map(({ id }) => rules.get(id)!),
        ...(triggered.get(entity.id) ?? []),
      ]),
    ];
    const objectFields = fields.get(entity.id) ?? [];
    const contained =
      entity.category === 'context' ? graph.entitiesInContext(entity.id) : [];
    const meaningFromRelationships = entity.notes
      ? undefined
      : describeRelationship(entity, relationships);
    const exactTerms = lowerTerms(entityTerms(entity));
    objects.push({
      kind: 'object',
      ref: objectRef(entity.id),
      entity,
      label: entity.label,
      name: entity.name,
      meaning: entity.notes || meaningFromRelationships || undefined,
      meaningSource: entity.notes
        ? 'model'
        : meaningFromRelationships
          ? 'relationships'
          : undefined,
      context: isContextEntity(context) ? context : undefined,
      roles,
      relationships,
      fields: objectFields,
      rules: objectRules,
      contained,
      exactTerms,
      relationshipTerms: lowerTerms(
        relationships.flatMap(({ relation, entity: related }) => [
          relation.label,
          relation.kind,
          ...entityTerms(related),
        ]),
      ),
      searchTerms: [
        ...exactTerms,
        ...lowerTerms([
          entity.notes,
          entity.category,
          entity.kind,
          ...entityTerms(context),
          ...roleRefs,
          ...roles.flatMap(entityTerms),
          ...objectFields.flatMap(({ attribute }) => [
            attribute.name,
            attribute.label,
            attribute.meaning,
          ]),
          ...objectRules.flatMap(({ rule }) => [
            rule.id,
            rule.label,
            rule.expression,
          ]),
        ]),
      ],
    });
  }
  const terms = [...objects, ...[...fields.values()].flat(), ...rules.values()];
  const byKey = new Map(terms.map((term) => [termKey(term.ref), term]));
  const upstream = new Map<string, ImpactEdge[]>();
  const downstream = new Map<string, ImpactEdge[]>();
  const connect = (edge: ImpactEdge) => {
    append(upstream, termKey(edge.to), edge);
    append(downstream, termKey(edge.from), edge);
  };
  for (const fieldsOfEntity of fields.values()) {
    for (const field of fieldsOfEntity) {
      const source = field.attribute.source;
      if (source?.kind === 'reference' && field.fieldSource === 'reference') {
        const provider = fieldRef(source.entityRef, source.attribute);
        connect({
          from: provider,
          to: field.ref,
          via: provider,
          kind: 'reference',
        });
      } else if (field.capability) {
        const provider = objectRef(field.capability.role.id);
        connect({
          from: provider,
          to: field.ref,
          via: provider,
          kind: 'capability-output',
        });
      }
    }
  }
  for (const { ref, reads, writes } of rules.values()) {
    for (const from of reads) {
      const read: ImpactEdge = { from, to: ref, via: ref, kind: 'rule-read' };
      if (writes.length) append(upstream, termKey(ref), read);
      else connect(read);
      for (const to of writes)
        connect({ from, to, via: ref, kind: 'derivation' });
    }
    for (const to of writes) {
      const write: ImpactEdge = { from: ref, to, via: ref, kind: 'rule-write' };
      append(downstream, termKey(ref), write);
      if (!reads.length) append(upstream, termKey(to), write);
    }
  }
  return { terms, objects, byKey, upstream, downstream };
}

/** Breadth-first, following only verified links in the requested direction. */
export function traceGlossaryImpact(
  projection: GlossaryProjection,
  term: TermRef,
  direction: 'upstream' | 'downstream',
  maxDepth = Infinity,
): GlossaryImpact[] {
  if (maxDepth < 1) return [];
  const edges = projection[direction];
  const root = termKey(term);
  const visited = new Set([root]);
  const queue = [{ key: root, depth: 1 }];
  const result: GlossaryImpact[] = [];
  for (const { key, depth } of queue) {
    const links = new Set<string>();
    for (const edge of edges.get(key) ?? []) {
      const next = termKey(direction === 'upstream' ? edge.from : edge.to);
      const edgeKey = JSON.stringify([edge.kind, next, termKey(edge.via)]);
      if (links.has(edgeKey)) continue;
      links.add(edgeKey);
      result.push({ ...edge, depth, visited: visited.has(next) });
      if (visited.has(next)) continue;
      visited.add(next);
      if (depth < maxDepth) queue.push({ key: next, depth: depth + 1 });
    }
  }
  return result;
}

export type GlossaryRoute = {
  id?: string;
  entityRef: string;
  method: string;
  path: string;
};
export type GlossaryRouteIndex = ReadonlyMap<string, readonly GlossaryRoute[]>;

export function indexGlossaryRoutes(
  routes?: readonly GlossaryRoute[],
): GlossaryRouteIndex | undefined {
  if (!routes) return;
  const grouped = new Map<string, GlossaryRoute[]>();
  const seen = new Set<string>();
  for (const route of routes) {
    const key = JSON.stringify([
      route.entityRef,
      route.id,
      route.method,
      route.path,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    append(grouped, route.entityRef, route);
  }
  return grouped;
}

export function indexGlossaryDiagnostics(
  diagnostics: DiagnosticIndex | null,
  entityId: string,
  diagnosticsComplete = true,
) {
  return (
    diagnostics?.get(entityId)?.severity ??
    (diagnostics && diagnosticsComplete ? 'clear' : 'unchecked')
  );
}

export interface GlossaryStoryIndex {
  byEntity: ReadonlyMap<string, readonly GlossaryOccurrence[]>;
  byTerm: ReadonlyMap<string, readonly GlossaryOccurrence[]>;
  searchTerms: ReadonlyMap<string, readonly string[]>;
  receiptSearchTerms: ReadonlyMap<string, ReadonlySet<string>>;
  definitionCounts: ReadonlyMap<string, number>;
}

export function indexGlossaryOccurrences(
  graph: DomainGraph,
  flows: readonly FlowScenarioTrace[],
  readStories: readonly ReadStoryAST[] = [],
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
  const titles = new Map(
    graph.document.stories.map((story) => [story.id, story.title]),
  );
  const declared = new Map(
    graph.document.stories.map((story) => [
      story.id,
      new Map(story.steps.map((step) => [step.id, step.values])),
    ]),
  );
  const counterexampleRules = new Map<string, string[]>();
  for (const rule of graph.rules()) {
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
    const facts = new Map(
      [...flow.steps, ...flow.fixtures].map(({ ref, entityId }) => [
        ref,
        entityId,
      ]),
    );
    const visible = flow.steps.filter(
      (step) => flow.journey || step.origin === 'local',
    );
    for (const [index, step] of visible.entries()) {
      const entity = graph.getEntity(step.entityId);
      if (!entity) continue;
      const preview = flow.source === 'structural';
      const original =
        !flow.journey && !preview
          ? JSON.stringify([step.storyId, step.stepId])
          : undefined;
      const story = {
        flowId: flow.flowId,
        stepKey: step.ref,
        authorStepRef: canonicalStepRef(step.storyId, step.stepId),
        ...(flow.journey && { journeyId: flow.flowId }),
        snapshot,
        sourceKind: preview ? ('structural' as const) : step.origin,
        storyId: step.storyId,
        storyKind: flow.kind,
        flowTitle: flow.flowTitle,
        flowLabel: flow.flowTitle,
        preview,
        journey: !!flow.journey,
        evidenceKind: preview
          ? ('structural-preview' as const)
          : ('authored-example' as const),
        stepLabel: `第 ${index + 1} 步 ${step.entityLabel}`,
        instanceLabel: step.instanceLabel ?? step.prerequisiteAlias,
        prerequisiteAlias: step.prerequisiteAlias,
        actTitle: flow.journey ? titles.get(step.storyId) : undefined,
      };
      const related: readonly (readonly [
        string | undefined,
        OccurrenceReason,
      ])[] = [
        [step.entityId, 'receipt'],
        [step.actorRef, 'actor'],
        [step.targetActorRef, 'actor'],
        [step.responsibleRoleRef, 'responsible'],
        [step.contextRef, 'context'],
        ...step.basedOn.map((ref) => [facts.get(ref), 'basedOn'] as const),
      ];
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
        story.stepLabel,
        `第 ${step.sequence} 步`,
        `${flow.flowTitle} · 第 ${step.sequence} 步 · ${step.entityLabel}`,
        ...related.flatMap(([id, reason]) =>
          id && reason !== 'basedOn' && reason !== 'receipt'
            ? [id, ...entityTerms(graph.getEntity(id))]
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
            reason === 'basedOn' && id ? entityTerms(graph.getEntity(id)) : [],
          ),
        ),
      ];
      const seen = new Set<string>();
      for (const [entityId, reason] of related) {
        if (!entityId || seen.has(entityId) || !graph.getEntity(entityId))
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
          derivationMatches(graph, step.entityId, attribute)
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
      const entity = graph.getEntity(step.targetEntityRef);
      if (!entity) continue;
      const occurrence: GlossaryOccurrence = {
        flowId: readStory.id,
        stepKey: canonicalStepRef(readStory.id, step.id),
        authorStepRef: canonicalStepRef(readStory.id, step.id),
        storyId: readStory.id,
        snapshot,
        sourceKind: 'read',
        entityId: entity.id,
        read: true,
        evidenceKind: 'read-only',
        flowTitle: readStory.title,
        flowLabel: readStory.title,
        stepLabel: `第 ${step.sequence} 步 ${entity.label}`,
      };
      const captions = lowerTerms([
        occurrence.stepKey,
        occurrence.stepLabel,
        readStory.id,
        readStory.title,
        readStory.description,
        step.halRel,
        step.sourceStepRef,
        ...entityTerms(graph.getEntity(step.actorRef)),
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

export function searchGlossary(
  projection: GlossaryProjection,
  query: string,
  stories?: GlossaryStoryIndex,
  routes?: GlossaryRouteIndex,
): readonly GlossaryTerm[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return projection.terms;
  const exact: GlossaryTerm[] = [];
  const related: GlossaryTerm[] = [];
  for (const term of projection.terms) {
    const hostId = term.kind === 'rule' ? undefined : term.entity.id;
    if (term.exactTerms.includes(needle)) exact.push(term);
    else if (
      term.searchTerms.some((candidate) => candidate.includes(needle)) ||
      (term.kind === 'object' &&
        term.relationshipTerms.some((candidate) =>
          candidate.includes(needle),
        )) ||
      stories?.searchTerms
        .get(termKey(term.ref))
        ?.some((candidate) => candidate.includes(needle)) ||
      (hostId &&
        routes
          ?.get(hostId)
          ?.some(({ method, path }) =>
            `${method} ${path}`.toLowerCase().includes(needle),
          ))
    )
      related.push(term);
  }
  return [...exact, ...related];
}
