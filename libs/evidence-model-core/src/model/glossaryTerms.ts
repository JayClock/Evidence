import {
  isCapabilityRole,
  isContextEntity,
  isRoleEntity,
  type AttributeAST,
  type ContextEntityAST,
  type EntityAST,
  type RelationshipAST,
  type RoleEntityAST,
  type RuleAST,
} from '@evidence/schema';
import {
  buildKeyDataLedger,
  type KeyDataEntry,
} from '../keyData/keyDataLedger.js';
import type { DomainGraph } from './graph.js';
import {
  semanticFieldSourceOf,
  semanticRuleFields,
  semanticTermsOf,
  semanticTermKey as termKey,
  termEntityIds,
  type SemanticFieldSource,
  type SemanticMatch,
  type SemanticTerm as TermRef,
} from './semanticResult.js';

type FieldRef = Extract<TermRef, { kind: 'field' }>;

interface TermBase<Kind extends TermRef['kind']> {
  kind: Kind;
  ref: Extract<TermRef, { kind: Kind }>;
  label: string;
  name: string;
  meaning?: string;
  meaningSource?: 'model';
  entityIds?: readonly string[];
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
  declaredRoles: readonly RoleEntityAST[];
  invariants: readonly RuleAST[];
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

export const lowerTerms = (terms: readonly (string | null | undefined)[]) =>
  terms.flatMap((term) => (term ? [term.toLowerCase()] : []));

export const entityTerms = (entity?: EntityAST) =>
  entity
    ? [
        entity.label,
        entity.name,
        entity.key,
        entity.id,
        ...(entity.aliases ?? []),
      ]
    : [];

export const objectRef = (entityId: string): GlossaryObject['ref'] => ({
  kind: 'object',
  entityId,
});
export const fieldRef = (entityId: string, attribute: string): FieldRef => ({
  kind: 'field',
  entityId,
  attribute,
});
export const ruleRef = (ruleId: string): GlossaryRule['ref'] => ({
  kind: 'rule',
  ruleId,
});

const append = <T>(map: Map<string, T[]>, key: string, value: T) => {
  const entries = map.get(key);
  if (entries) entries.push(value);
  else map.set(key, [value]);
};

function projectFields(
  graph: DomainGraph,
  terms: ReturnType<typeof semanticTermsOf>,
) {
  const ledger = buildKeyDataLedger(graph.document);
  const keyData = new Map(
    ledger.entries.map((entry) => [
      termKey(fieldRef(entry.entityRef, entry.attribute)),
      entry,
    ]),
  );
  const byEntity = new Map<string, GlossaryField[]>();
  for (const entity of graph.entities()) {
    if (terms.entity(entity.id) !== entity) continue;
    const context =
      'contextRef' in entity ? terms.entity(entity.contextRef) : undefined;
    for (const attribute of graph.attributesOf(entity.id)) {
      if (terms.attribute(entity.id, attribute.name) !== attribute) continue;
      const ref = fieldRef(entity.id, attribute.name);
      const keyEntry = keyData.get(termKey(ref));
      const source = attribute.source;
      const sourceIssue = ledger.sourceIssueOf(entity.id, attribute.name);
      const sourceEntity =
        source?.kind === 'reference'
          ? terms.entity(source.entityRef)
          : source?.kind === 'capability-output'
            ? terms.entity(source.roleRef)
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
        entityIds: [entity.id],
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

function projectRules(
  graph: DomainGraph,
  terms: ReturnType<typeof semanticTermsOf>,
) {
  const rules = new Map<string, GlossaryRule>();
  for (const rule of graph.rules()) {
    if (graph.hasDuplicateRule(rule.id)) continue;
    const { reads, writes, unknownReads, coverage } = semanticRuleFields(
      terms,
      rule,
    );
    const fields = new Map<string, FieldRef>();
    for (const input of reads) {
      const ref = fieldRef(input.entityRef, input.attribute);
      fields.set(termKey(ref), ref);
    }
    const context = graph.getEntity(rule.contextRef);
    rules.set(rule.id, {
      kind: 'rule',
      ref: ruleRef(rule.id),
      entityIds: termEntityIds(graph, terms, ruleRef(rule.id)),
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

/** Model-only index. Stories, route analysis and diagnostics can change independently. */
export function projectGlossary(graph: DomainGraph): GlossaryProjection {
  const lookup = semanticTermsOf(graph);
  const fields = projectFields(graph, lookup);
  const rules = projectRules(graph, lookup);
  const triggered = new Map<string, GlossaryRule[]>();
  for (const term of rules.values()) {
    const { trigger } = term.rule;
    if (!trigger) continue;
    append(triggered, trigger.subjectRef, term);
    if (trigger.requestRef && trigger.requestRef !== trigger.subjectRef)
      append(triggered, trigger.requestRef, term);
  }
  const objects: GlossaryObject[] = [];
  for (const entity of graph.entities()) {
    if (lookup.entity(entity.id) !== entity) continue;
    const context =
      'contextRef' in entity ? lookup.entity(entity.contextRef) : undefined;
    const declaredRoles =
      entity.category === 'evidence'
        ? (
            entity.roleRefs ??
            (entity.responsibleRoleRef ? [entity.responsibleRoleRef] : [])
          )
            .map((id) => lookup.entity(id))
            .filter(isRoleEntity)
        : [];
    const roleRefs = new Set(
      'roleRefs' in entity ? entity.roleRefs : undefined,
    );
    if (entity.category === 'evidence' && entity.responsibleRoleRef)
      roleRefs.add(entity.responsibleRoleRef);
    const relationships: GlossaryObject['relationships'] = [
      ...graph.outgoing(entity.id).map((relation) => ({
        relation,
        direction: 'outgoing' as const,
        entity: lookup.entity(relation.targetRef),
      })),
      ...graph.incoming(entity.id).map((relation) => ({
        relation,
        direction: 'incoming' as const,
        entity: lookup.entity(relation.sourceRef),
      })),
    ];
    for (const { relation, direction } of relationships) {
      if (direction === 'outgoing' && relation.kind === 'plays_role')
        roleRefs.add(relation.targetRef);
    }
    const roles = [...roleRefs]
      .map((id) => lookup.entity(id))
      .filter(isRoleEntity);
    const scopedRules =
      entity.category === 'context'
        ? graph.rulesInContext(entity.id)
        : graph.rulesAffecting(entity.id);
    const objectRules = [
      ...new Set([
        ...scopedRules.flatMap(({ id }) => {
          const term = rules.get(id);
          return term ? [term] : [];
        }),
        ...(triggered.get(entity.id) ?? []),
      ]),
    ];
    const objectFields = fields.get(entity.id) ?? [];
    const contained =
      entity.category === 'context' ? graph.entitiesInContext(entity.id) : [];
    const exactTerms = lowerTerms(entityTerms(entity));
    objects.push({
      kind: 'object',
      ref: objectRef(entity.id),
      entityIds: [entity.id],
      entity,
      label: entity.label,
      name: entity.name,
      meaning: entity.notes || undefined,
      meaningSource: entity.notes ? 'model' : undefined,
      context: isContextEntity(context) ? context : undefined,
      roles,
      declaredRoles,
      invariants: graph
        .rulesReferencing(entity.id)
        .filter(
          (rule) =>
            rule.kind === 'invariant' && !graph.hasDuplicateRule(rule.id),
        ),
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
