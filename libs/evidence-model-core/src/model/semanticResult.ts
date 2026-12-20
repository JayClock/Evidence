import {
  AttributeSourceSchema,
  compareText,
  contractSourceSchema,
  encodeUriJsonPointerSegment,
  generateContractSchema,
  readVersionedContract,
  type AttributeAST,
  type ContractSource,
} from '@evidence/schema';
import { z } from 'zod';
import { modelSourcePaths } from '../adapters/modelSourceFiles.js';
import {
  buildKeyDataLedger,
  type KeyDataLedger,
} from '../keyData/keyDataLedger.js';
import { digestOf } from '../validation/modelDigest.js';
import { resolveRuleFieldReads } from '../validation/traceability.js';
import type { DomainGraph } from './graph.js';

const id = z.string().min(1);
const object = z.strictObject({ kind: z.literal('object'), entityId: id });
const field = z.strictObject({
  kind: z.literal('field'),
  entityId: id,
  attribute: id,
});
const rule = z.strictObject({ kind: z.literal('rule'), ruleId: id });
export const semanticTermSchema = z.discriminatedUnion('kind', [
  object,
  field,
  rule,
]);
export type SemanticTerm = z.infer<typeof semanticTermSchema>;

export function semanticTermKey(term: SemanticTerm): string {
  switch (term.kind) {
    case 'object':
      return JSON.stringify([term.kind, term.entityId]);
    case 'field':
      return JSON.stringify([term.kind, term.entityId, term.attribute]);
    case 'rule':
      return JSON.stringify([term.kind, term.ruleId]);
  }
}

/** The comparison key is also the canonical serialized term reference. */
export function readSemanticTermKey(key: string): SemanticTerm {
  let value: unknown;
  try {
    value = JSON.parse(key);
  } catch {
    throw new Error('SEMANTIC_TERM_KEY: expected a JSON term key');
  }
  if (Array.isArray(value)) {
    const [kind, entityId, attribute] = value;
    const parsed = semanticTermSchema.safeParse(
      kind === 'rule'
        ? { kind, ruleId: entityId }
        : kind === 'field'
          ? { kind, entityId, attribute }
          : { kind, entityId },
    );
    if (parsed.success && semanticTermKey(parsed.data) === key)
      return parsed.data;
  }
  throw new Error('SEMANTIC_TERM_KEY: expected a canonical term identity');
}

const locator = z.strictObject({
  file: z.string().regex(/^(?:(?!\.{1,2}\/)[^/:\\]+\/)*[^/:\\]+\.json$/),
  pointer: z.string().regex(/^#(?:\/(?:[^~%\s]|~[01]|%[0-9a-fA-F]{2})*)?$/),
});
const read = z.strictObject({
  entityRef: id,
  attribute: id,
  binding: id,
  evidence: locator,
});
const write = field.extend({ evidence: locator });
const unknownRead = z.strictObject({ alias: id, entityId: id.optional() });
const [, reference, capability] = AttributeSourceSchema.options;
const fieldSource = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('fact') }),
  z.strictObject({
    kind: z.literal('reference'),
    direction: z.literal('reference'),
    declaration: reference,
  }),
  z.strictObject({
    kind: z.literal('derived'),
    direction: z.literal('write'),
    ruleId: id,
  }),
  z.strictObject({
    kind: z.literal('capability_output'),
    direction: z.literal('capability-output'),
    declaration: capability,
  }),
  z.strictObject({
    kind: z.literal('unresolved'),
    reason: id,
    declaration: AttributeSourceSchema.optional(),
    ruleId: id.optional(),
  }),
  z.strictObject({ kind: z.literal('undeclared') }),
]);
export type SemanticFieldSource = z.infer<typeof fieldSource>;

export function semanticFieldSourceOf(
  graph: DomainGraph,
  entityId: string,
  attribute: AttributeAST,
  issue?: string,
  decisionOwed?: boolean,
): SemanticFieldSource {
  const { source: declaration, derivedByRuleRef: ruleId } = attribute;
  const reason =
    ruleId && graph.hasDuplicateRule(ruleId)
      ? 'Derivation rule identity is ambiguous'
      : issue;
  if (reason)
    return {
      kind: 'unresolved',
      reason,
      ...(declaration && { declaration }),
      ...(ruleId && { ruleId }),
    };
  if (ruleId) {
    const definition = graph.getRule(ruleId);
    return !declaration &&
      definition?.kind === 'derivation' &&
      definition.target?.entityRef === entityId &&
      definition.target.attribute === attribute.name
      ? { kind: 'derived', direction: 'write', ruleId }
      : {
          kind: 'unresolved',
          reason: 'Derivation target is unverified',
          ruleId,
        };
  }
  switch (declaration?.kind) {
    case 'reference':
      return { kind: 'reference', direction: 'reference', declaration };
    case 'capability-output':
      return {
        kind: 'capability_output',
        direction: 'capability-output',
        declaration,
      };
    case 'fact':
      return { kind: 'fact' };
    default:
      return decisionOwed
        ? { kind: 'unresolved', reason: 'Key data source requires a decision' }
        : { kind: 'undeclared' };
  }
}
const relation = z.strictObject({
  relationshipId: id,
  kind: id,
  from: object,
  to: object,
  location: locator,
});

const found = z.strictObject({
  status: z.literal('found'),
  target: semanticTermSchema,
  explanation: z.string(),
  location: locator,
  coverage: z.enum(['complete', 'partial', 'not-analyzed']),
  fieldSource: fieldSource.optional(),
  reads: z.array(read),
  unknownReads: z.array(unknownRead),
  writes: z.array(write),
  relationships: z.array(relation),
  omittedRelationships: z.int().nonnegative(),
});
const missing = z.strictObject({
  status: z.literal('missing'),
  target: semanticTermSchema,
  code: z.literal('SEMANTIC_TARGET_MISSING'),
});
const ambiguous = z.strictObject({
  status: z.literal('ambiguous'),
  target: semanticTermSchema,
  code: z.literal('SEMANTIC_TARGET_AMBIGUOUS'),
});

export const semanticResultSchema = z.strictObject({
  kind: z.literal('SemanticResult'),
  schemaVersion: z.literal(2),
  source: contractSourceSchema,
  data: z.discriminatedUnion('status', [found, missing, ambiguous]),
});
export type SemanticResult = z.infer<typeof semanticResultSchema>;
export type SemanticMatch = z.infer<typeof found>;

export function readSemanticResult(input: unknown): SemanticResult {
  const result = readVersionedContract(
    semanticResultSchema,
    input,
    'SEMANTIC_RESULT_SHAPE',
  );
  const { data } = result;
  if (data.status !== 'found') return result;
  const isRule = data.target.kind === 'rule';
  if (
    Boolean(data.fieldSource) !== (data.target.kind === 'field') ||
    (isRule &&
      ((data.coverage === 'not-analyzed'
        ? data.reads.length > 0
        : data.coverage !==
          (data.unknownReads.length ? 'partial' : 'complete')) ||
        data.relationships.length ||
        data.omittedRelationships)) ||
    (!isRule &&
      (data.coverage !== 'not-analyzed' ||
        data.reads.length ||
        data.unknownReads.length ||
        data.writes.length))
  )
    throw new Error(
      'SEMANTIC_RESULT_COVERAGE: evidence disagrees with the query',
    );
  const target = data.target;
  if (
    new Set(data.unknownReads.map(({ alias }) => alias)).size !==
      data.unknownReads.length ||
    new Set(
      data.reads.map(({ entityRef, attribute, binding }) =>
        JSON.stringify([entityRef, attribute, binding]),
      ),
    ).size !== data.reads.length ||
    new Set(data.writes.map(semanticTermKey)).size !== data.writes.length ||
    data.writes.length > 1 ||
    data.reads.some(
      ({ evidence }) =>
        evidence.file !== data.location.file ||
        evidence.pointer !== '#/expression',
    ) ||
    data.writes.some(
      ({ evidence }) =>
        evidence.file !== data.location.file || evidence.pointer !== '#/target',
    )
  )
    throw new Error(
      'SEMANTIC_RESULT_FIELD_EVIDENCE: duplicate or conflicting field associations',
    );
  const edges = new Set<string>();
  for (const edge of data.relationships) {
    if (
      target.kind !== 'object' ||
      (edge.from.entityId !== target.entityId &&
        edge.to.entityId !== target.entityId) ||
      edges.has(edge.relationshipId)
    )
      throw new Error(
        'SEMANTIC_RESULT_RELATIONSHIP: duplicate or unrelated relationship',
      );
    edges.add(edge.relationshipId);
  }
  return result;
}

/** Indexed against a single model snapshot. Targets are structured identities, not labels. */
export function semanticQueryOf(graph: DomainGraph, source?: ContractSource) {
  const { document } = graph;
  const modelId = document.manifest.id;
  const modelDigest = digestOf(document);
  if (
    source &&
    (source.modelId !== modelId || source.modelDigest !== modelDigest)
  )
    throw new Error(
      'SEMANTIC_RESULT_SOURCE: source does not describe the model',
    );
  let ledger: KeyDataLedger | undefined;
  let keyDataByTerm: Map<string, boolean> | undefined;
  const paths = modelSourcePaths([
    ...document.entities,
    ...document.rules,
    ...document.relationships,
  ]);
  const duplicated = (values: Iterable<string>) => {
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const value of values) {
      if (seen.has(value)) repeated.add(value);
      seen.add(value);
    }
    return repeated;
  };
  const duplicateEntities = duplicated(document.entities.map(({ id }) => id));
  const locate = (id: string, pointer = '#') => ({
    file: paths.get(id)!,
    pointer,
  });
  return (target: SemanticTerm, limit = 100): SemanticResult => {
    if (!Number.isSafeInteger(limit) || limit < 0)
      throw new Error('SEMANTIC_QUERY_LIMIT: expected a nonnegative integer');
    const querySource = {
      ...(source ?? { kind: 'workspace' as const, modelId, modelDigest }),
      policyDigest: digestOf({ policy: source?.policyDigest ?? null, limit }),
    };
    const finish = (data: SemanticResult['data']) =>
      readSemanticResult({
        kind: 'SemanticResult',
        schemaVersion: 2,
        source: querySource,
        data,
      });
    const absent = () =>
      finish({ status: 'missing', target, code: 'SEMANTIC_TARGET_MISSING' });
    const ambiguous = () =>
      finish({
        status: 'ambiguous',
        target,
        code: 'SEMANTIC_TARGET_AMBIGUOUS',
      });
    if (
      target.kind === 'rule'
        ? graph.hasDuplicateRule(target.ruleId)
        : duplicateEntities.has(target.entityId)
    )
      return ambiguous();
    const base = {
      status: 'found' as const,
      target,
      coverage: 'not-analyzed' as const,
      reads: [],
      unknownReads: [],
      writes: [],
      relationships: [],
      omittedRelationships: 0,
    };
    if (target.kind === 'rule') {
      const definition = graph.getRule(target.ruleId);
      if (!definition) return absent();
      const uniqueAttribute = (entityId: string, attribute: string) => {
        if (duplicateEntities.has(entityId)) return undefined;
        const attributes = graph
          .attributesOf(entityId)
          .filter(({ name }) => name === attribute);
        return attributes.length === 1 ? attributes[0] : undefined;
      };
      const analysis = resolveRuleFieldReads(
        { attribute: uniqueAttribute },
        definition,
      );
      const output =
        definition.target &&
        uniqueAttribute(
          definition.target.entityRef,
          definition.target.attribute,
        );
      const readEvidence = locate(definition.id, '#/expression');
      const writes =
        definition.kind === 'derivation' &&
        definition.target &&
        output?.derivedByRuleRef === definition.id &&
        !output.source
          ? [
              {
                kind: 'field' as const,
                entityId: definition.target.entityRef,
                attribute: definition.target.attribute,
                evidence: locate(definition.id, '#/target'),
              },
            ]
          : [];
      return finish({
        ...base,
        reads: analysis.reads.map((input) => ({
          ...input,
          evidence: readEvidence,
        })),
        unknownReads: analysis.unknownReads,
        writes,
        coverage:
          analysis.status === 'not-analyzed'
            ? 'not-analyzed'
            : analysis.unknownReads.length
              ? 'partial'
              : 'complete',
        explanation:
          definition.description ?? definition.notes ?? definition.expression,
        location: locate(definition.id),
      });
    }
    const entity = graph.getEntity(target.entityId);
    if (!entity) return absent();
    if (target.kind === 'field') {
      const attributes = graph.attributesOf(entity.id);
      const index = attributes.findIndex(
        ({ name }) => name === target.attribute,
      );
      if (index < 0) return absent();
      if (
        attributes.some(
          ({ name }, position) => position > index && name === target.attribute,
        )
      )
        return ambiguous();
      const attribute = attributes[index]!;
      ledger ??= buildKeyDataLedger(document);
      keyDataByTerm ??= new Map(
        ledger.entries.map((entry) => [
          semanticTermKey({
            kind: 'field',
            entityId: entry.entityRef,
            attribute: entry.attribute,
          }),
          entry.decisionOwed,
        ]),
      );
      return finish({
        ...base,
        fieldSource: semanticFieldSourceOf(
          graph,
          entity.id,
          attribute,
          ledger.sourceIssueOf(entity.id, attribute.name)?.message,
          keyDataByTerm.get(semanticTermKey(target)),
        ),
        explanation: attribute.meaning ?? attribute.label,
        location: locate(
          entity.id,
          `#/attributes/${encodeUriJsonPointerSegment(String(index))}`,
        ),
      });
    }
    const edges = [
      ...new Map(
        [...graph.incoming(entity.id), ...graph.outgoing(entity.id)].map(
          (edge) => [edge.id, edge],
        ),
      ).values(),
    ];
    edges.sort((left, right) => compareText(left.id, right.id));
    return finish({
      ...base,
      explanation: entity.label,
      location: locate(entity.id),
      relationships: edges.slice(0, limit).map((edge) => ({
        relationshipId: edge.id,
        kind: edge.kind,
        from: { kind: 'object', entityId: edge.sourceRef },
        to: { kind: 'object', entityId: edge.targetRef },
        location: locate(edge.id),
      })),
      omittedRelationships: Math.max(0, edges.length - limit),
    });
  };
}

export const generateSemanticResultSchema = () =>
  generateContractSchema('semantic-result', semanticResultSchema);
