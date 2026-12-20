import {
  isAttributeSourceReference,
  isRuleClockBinding,
  type AttributeAST,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';

import {
  ParseError,
  type ASTNode,
  CEL_COLLECTION_MACROS,
  resolveCelReference,
  walkCelAst,
} from '@evidence/cel/ast';

import { compileCelExpression } from '@evidence/cel';
import { inspectAttributeSources } from '../keyData/attributeSources.js';
import type { DomainGraph } from '../model/graph.js';
import { aggregateTree } from '../model/aggregateTree.js';
import { aggregateCollectionName } from '../model/domainSegments.js';
import type { ModelAdvisory } from './lintRules.js';

/**
 * Attribute-level lineage for the CEL rules.
 *
 * Every read a rule performs is traced to the modeled Entity attribute it comes
 * from, so a derived value can be explained by the values it was computed from.
 * The checks that make lineage meaningful are part of the walk: a collection
 * binding must be iterated by a macro, an access must name a real attribute, and
 * a derivation cycle is an error rather than a curiosity.
 */

/** One CEL read of a modeled attribute, through one rule binding. */
export interface AttributeAccess {
  entityRef: string;
  attribute: string;
  binding: string;
}

export interface TraceabilityNode {
  path: string;
  entityRef: string;
  attribute: string;
  valueType: unknown;
  keyData: boolean;
  origin: 'derived' | 'asserted';
  derivedByRuleRef?: string;
}

export type TraceabilityEdge = { source: string; target: string } & (
  | { ruleRef: string; sourceKind?: never }
  | {
      ruleRef?: never;
      sourceKind: 'reference';
    }
);

export interface TraceabilityConstraint {
  ruleRef: string;
  kind: string;
  attributeRefs: readonly string[];
}

export interface TraceabilityDocument {
  modelId: unknown;
  nodes: readonly TraceabilityNode[];
  edges: readonly TraceabilityEdge[];
  constraints: readonly TraceabilityConstraint[];
}

/** `entity.attribute` in the `entity#attribute` form the reports use. */
export const attributePath = (entityRef: string, attribute: string): string =>
  `${entityRef}#${attribute}`;

const dedupe = (messages: readonly string[]): string[] => [
  ...new Set(messages),
];

/** Binding name resolved through the current macro scope, else the rule's own. */
type Source = {
  binding: string;
  entityRef: string;
  cardinality: 'one' | 'many';
};

const bindingSources = (bindings: RuleAST['bindings']): Map<string, Source> => {
  const sources = new Map<string, Source>();

  for (const [name, binding] of Object.entries(bindings)) {
    if ('ref' in binding) {
      sources.set(name, {
        binding: name,
        entityRef: binding.ref,
        cardinality: binding.cardinality === 'many' ? 'many' : 'one',
      });
    }
  }

  return sources;
};

type RuleExpression = Pick<RuleAST, 'id' | 'expression' | 'bindings'>;

const inspectRuleReads = (rule: RuleExpression, includeUnresolved = false) => {
  let compiled;
  try {
    compiled = compileCelExpression(rule.expression);
  } catch (error) {
    // Syntax diagnostics belong to the static checks, not to lineage.
    if (error instanceof ParseError) return null;
    throw error;
  }

  const sources = bindingSources(rule.bindings);
  const accesses = new Map<string, AttributeAccess>();
  const verified = new Map<string, AttributeAccess>();
  const unresolved = new Set<string>();
  const consumed = new Set<ASTNode>();
  const free = includeUnresolved ? new Set(compiled.identifiers()) : undefined;
  const errors: string[] = [];
  walkCelAst(compiled.expr.ast, (node, scope) => {
    if (node.op === 'rcall') {
      const [method, receiver, args] = node.args;
      if (CEL_COLLECTION_MACROS.has(method)) consumed.add(receiver);
      if (
        method === 'bind' &&
        receiver.op === 'id' &&
        receiver.args === 'cel' &&
        !scope.has('cel') &&
        args[0]?.op === 'id' &&
        args[1] !== undefined
      ) {
        consumed.add(receiver);
        consumed.add(args[1]);
      }
    }
    if (node.op === 'rcall' && CEL_COLLECTION_MACROS.has(node.args[0])) {
      const reference = resolveCelReference(node.args[1], scope);
      const source =
        reference === null ? undefined : sources.get(reference.root);
      if (
        source !== undefined &&
        reference?.members.length === 0 &&
        (source.cardinality !== 'many' || reference.iterated)
      ) {
        unresolved.add(source.binding);
        errors.push(
          `${rule.id}: CEL macro '${node.args[0]}' iterates binding '${source.binding}', which must declare cardinality: many`,
        );
      }
    }
    if (node.op === 'id' && !consumed.has(node)) {
      const reference = resolveCelReference(node, scope);
      if (!reference) return;
      const alias = reference.root;
      if (
        reference.members.length === 0 &&
        (sources.has(alias) ||
          (!Object.hasOwn(rule.bindings, alias) && free?.has(alias)))
      )
        unresolved.add(alias);
    }
    if (
      node.op !== '.' &&
      node.op !== '.?' &&
      node.op !== '[]' &&
      node.op !== '[?]'
    )
      return;
    consumed.add(node.args[0]);
    const reference = resolveCelReference(node, scope);
    if (reference === null && (node.op === '[]' || node.op === '[?]')) {
      const base = resolveCelReference(node.args[0], scope);
      const source = base === null ? undefined : sources.get(base.root);
      if (source !== undefined && base?.members.length === 0) {
        unresolved.add(source.binding);
        errors.push(
          source.cardinality === 'many' && !base.iterated
            ? `${rule.id}: many binding '${source.binding}' must be accessed through a CEL collection macro`
            : `${rule.id}: Entity binding '${source.binding}' must use a static string attribute index for traceability`,
        );
      }
      return;
    }
    if (reference === null) return;
    const source = sources.get(reference.root);
    const attribute = reference.members[0]?.name;
    if (source === undefined) {
      if (
        !Object.hasOwn(rule.bindings, reference.root) &&
        free?.has(reference.root)
      )
        unresolved.add(reference.root);
      return;
    }
    if (attribute === undefined) return;
    if (source.cardinality === 'many' && !reference.iterated) {
      errors.push(
        `${rule.id}: many binding '${source.binding}' must be accessed through a CEL collection macro`,
      );
    }
    const access = {
      entityRef: source.entityRef,
      attribute,
      binding: source.binding,
    };
    const key = JSON.stringify([source.binding, attribute]);
    accesses.set(key, access);
    if ((source.cardinality === 'many') === reference.iterated) {
      verified.set(key, access);
    } else {
      unresolved.add(source.binding);
    }
  });

  return {
    accesses: [...accesses.values()].sort(
      (left, right) =>
        left.entityRef.localeCompare(right.entityRef) ||
        left.attribute.localeCompare(right.attribute) ||
        left.binding.localeCompare(right.binding),
    ),
    errors: dedupe(errors),
    verified,
    unresolved,
  };
};

/** Extract reads from a source or projected rule, including lexical macro aliases. */
export const extractRuleAttributeAccesses = (
  rule: RuleExpression,
): { accesses: readonly AttributeAccess[]; errors: readonly string[] } => {
  const result = inspectRuleReads(rule);
  return result
    ? { accesses: result.accesses, errors: result.errors }
    : { accesses: [], errors: [] };
};

/** Modeled fields and remaining object associations for a draft-friendly reader. */
export function resolveRuleFieldReads(
  graph: Pick<DomainGraph, 'attribute'>,
  rule: RuleExpression,
) {
  const result = inspectRuleReads(rule, true);
  const unresolved = result?.unresolved ?? new Set<string>();
  const knownAliases = new Set<string>();
  const reads: AttributeAccess[] = [];
  for (const access of result?.verified.values() ?? []) {
    if (graph.attribute(access.entityRef, access.attribute)) {
      reads.push(access);
      knownAliases.add(access.binding);
    } else {
      unresolved.add(access.binding);
    }
  }
  for (const [alias, binding] of Object.entries(rule.bindings)) {
    if ('ref' in binding && !knownAliases.has(alias)) unresolved.add(alias);
  }
  return {
    status: result ? ('analyzed' as const) : ('not-analyzed' as const),
    reads,
    unknownReads: [...unresolved].map((alias) => {
      const binding = Object.hasOwn(rule.bindings, alias)
        ? rule.bindings[alias]
        : undefined;
      return binding && 'ref' in binding
        ? { alias, entityId: binding.ref }
        : { alias };
    }),
  };
}

/** Free identifiers exclude local variables introduced by CEL macros. */
const freeIdentifiers = (rule: RuleAST): readonly string[] => {
  try {
    return compileCelExpression(rule.expression).identifiers();
  } catch (error) {
    if (error instanceof ParseError) return [];
    throw error;
  }
};

export function ruleReadsClock(rule: RuleAST): boolean {
  return freeIdentifiers(rule).some((name) => {
    const binding = rule.bindings[name];
    return binding !== undefined && isRuleClockBinding(name, binding);
  });
}

/** Cycles in the lineage graph, printed as the path that closes them. */
const lineageCycleErrors = (edges: readonly TraceabilityEdge[]): string[] => {
  const adjacency = new Map<string, Set<string>>();

  for (const edge of edges) {
    const targets = adjacency.get(edge.source) ?? new Set<string>();
    targets.add(edge.target);
    adjacency.set(edge.source, targets);
  }

  const active = new Map<string, number>();
  const complete = new Set<string>();
  const cycles = new Set<string>();
  const frame = (node: string) => ({
    node,
    targets: [...(adjacency.get(node) ?? [])].sort().values(),
  });
  for (const node of [...adjacency.keys()].sort()) {
    if (complete.has(node)) continue;
    const stack = [frame(node)];
    active.set(node, 0);
    while (stack.length) {
      const top = stack.at(-1)!;
      const { value: target, done } = top.targets.next();
      if (done) {
        complete.add(top.node);
        active.delete(top.node);
        stack.pop();
      } else if (!complete.has(target)) {
        const start = active.get(target);
        if (start === undefined) {
          active.set(target, stack.length);
          stack.push(frame(target));
        } else {
          cycles.add(
            [...stack.slice(start).map(({ node }) => node), target].join(
              ' -> ',
            ),
          );
        }
      }
    }
  }

  return [...cycles].sort().map((cycle) => `attribute lineage cycle: ${cycle}`);
};

/**
 * Builds the lineage document and the problems that make it inconsistent.
 *
 * The document is deterministic — nodes by path, edges by target then source —
 * because it is generated output that a review compares across runs.
 */
export const analyzeTraceability = (
  model: DomainModelDocument,
): {
  document: TraceabilityDocument;
  errors: readonly string[];
  advisories: readonly ModelAdvisory[];
} => {
  const { warnings: sourceWarnings } = inspectAttributeSources(model);
  const rules = new Map(model.rules.map((rule) => [rule.id, rule] as const));
  const aggregateCollections = new Map<string, Set<string>>();
  for (const { entity, parentRef } of aggregateTree(model).values()) {
    if (parentRef === undefined) continue;
    const names = aggregateCollections.get(parentRef) ?? new Set<string>();
    names.add(aggregateCollectionName(entity.key));
    aggregateCollections.set(parentRef, names);
  }
  const attributes = new Map<string, Map<string, AttributeAST>>();
  const accessesByRule = new Map<string, readonly AttributeAccess[]>();
  const errors: string[] = [];

  for (const entity of model.entities) {
    const names = new Map<string, AttributeAST>();
    for (const attribute of entity.attributes ?? []) {
      if (names.has(attribute.name)) {
        errors.push(
          `${entity.id}: duplicate attribute name '${attribute.name}'`,
        );
      }
      names.set(attribute.name, attribute);
    }
    attributes.set(entity.id, names);
  }

  for (const rule of model.rules) {
    const { accesses, errors: accessErrors } =
      extractRuleAttributeAccesses(rule);
    accessesByRule.set(rule.id, accesses);
    errors.push(...accessErrors);

    for (const access of accesses) {
      const path = attributePath(access.entityRef, access.attribute);
      const collection =
        (rule.trigger?.event === 'before_write' ||
          rule.trigger?.event === 'on_write') &&
        aggregateCollections.get(access.entityRef)?.has(access.attribute);
      if (
        !attributes.get(access.entityRef)?.has(access.attribute) &&
        !collection
      ) {
        errors.push(
          `${rule.id}: CEL binding '${access.binding}' reads unknown attribute '${path}'`,
        );
      }

      const binding = rule.bindings[access.binding];

      if (
        binding !== undefined &&
        'ref' in binding &&
        binding.ref !== access.entityRef
      ) {
        errors.push(
          `${rule.id}: attribute access '${path}' does not match binding '${access.binding}'`,
        );
      }
    }
  }

  const edges: TraceabilityEdge[] = [];
  const constraints: TraceabilityConstraint[] = [];
  const ruleByTarget = new Map<string, string>();
  const accessedPaths = new Set(
    [...accessesByRule.values()].flatMap((accesses) =>
      accesses.map((access) =>
        attributePath(access.entityRef, access.attribute),
      ),
    ),
  );

  for (const rule of model.rules) {
    const accesses = accessesByRule.get(rule.id) ?? [];

    if (rule.kind === 'derivation' && rule.target !== undefined) {
      const target = attributePath(
        rule.target.entityRef,
        rule.target.attribute,
      );
      const previous = ruleByTarget.get(target);

      if (previous !== undefined && previous !== rule.id) {
        errors.push(
          `${target}: multiple derivation Rules target this attribute: '${previous}', '${rule.id}'`,
        );
      } else {
        ruleByTarget.set(target, rule.id);
      }

      for (const access of accesses) {
        edges.push({
          source: attributePath(access.entityRef, access.attribute),
          target,
          ruleRef: rule.id,
        });
      }

      continue;
    }

    constraints.push({
      ruleRef: rule.id,
      kind: rule.kind,
      attributeRefs: [
        ...new Set(
          accesses.map((access) =>
            attributePath(access.entityRef, access.attribute),
          ),
        ),
      ].sort(),
    });
  }

  for (const entity of model.entities) {
    for (const attribute of entity.attributes ?? []) {
      const source = attribute.source;
      if (!isAttributeSourceReference(source)) continue;
      const target = attributePath(entity.id, attribute.name);
      if (sourceWarnings.has(target)) continue;
      const sourcePath = attributePath(source.entityRef, source.attribute);
      accessedPaths.add(sourcePath);
      accessedPaths.add(target);
      edges.push({ source: sourcePath, target, sourceKind: 'reference' });
    }
  }

  const nodes: TraceabilityNode[] = [];

  for (const entity of [...model.entities].sort((left, right) =>
    left.id.localeCompare(right.id),
  )) {
    for (const attribute of [...(entity.attributes ?? [])].sort((left, right) =>
      left.name.localeCompare(right.name),
    )) {
      const path = attributePath(entity.id, attribute.name);
      const derivedBy = attribute.derivedByRuleRef;

      if (
        attribute.keyData !== true &&
        derivedBy === undefined &&
        !accessedPaths.has(path)
      ) {
        continue;
      }

      nodes.push({
        path,
        entityRef: entity.id,
        attribute: attribute.name,
        valueType: attribute.valueType,
        keyData: attribute.keyData === true,
        origin: derivedBy === undefined ? 'asserted' : 'derived',
        ...(derivedBy === undefined ? {} : { derivedByRuleRef: derivedBy }),
      });

      if (derivedBy === undefined) {
        continue;
      }

      if (ruleByTarget.get(path) !== derivedBy) {
        errors.push(
          `${path}: derivedByRuleRef '${derivedBy}' has no matching derivation target`,
        );
      }

      const derivation = rules.get(derivedBy);
      const derivationAccesses = accessesByRule.get(derivedBy) ?? [];

      if (attribute.keyData === true && derivationAccesses.length === 0) {
        errors.push(
          `${path}: key derived attribute must trace to at least one modeled Entity attribute`,
        );
      }

      if (attribute.keyData === true && derivation !== undefined) {
        const used = new Set(freeIdentifiers(derivation));
        const scalarInputs = Object.entries(derivation.bindings)
          .filter(
            ([variable, binding]) => used.has(variable) && 'type' in binding,
          )
          .map(([variable]) => variable)
          .sort();

        if (scalarInputs.length > 0) {
          errors.push(
            `${path}: key derivation scalar inputs ${JSON.stringify(scalarInputs)} must be modeled as Entity attributes`,
          );
        }
      }
    }
  }

  for (const [target, ruleRef] of ruleByTarget) {
    const separator = target.indexOf('#');
    const entityRef = target.slice(0, separator);
    const attribute = target.slice(separator + 1);
    const declared = attributes.get(entityRef)?.get(attribute);

    if (declared !== undefined && declared.derivedByRuleRef !== ruleRef) {
      errors.push(
        `${target}: derivation Rule '${ruleRef}' must be declared by derivedByRuleRef`,
      );
    }
  }

  errors.push(...lineageCycleErrors(edges));

  return {
    advisories: [...sourceWarnings.values()],
    document: {
      modelId: model.manifest.id,
      nodes: [...nodes].sort((left, right) =>
        left.path.localeCompare(right.path),
      ),
      edges: [...edges].sort(
        (left, right) =>
          left.target.localeCompare(right.target) ||
          left.source.localeCompare(right.source) ||
          (left.ruleRef ?? left.sourceKind).localeCompare(
            right.ruleRef ?? right.sourceKind,
          ),
      ),
      constraints: [...constraints].sort((left, right) =>
        left.ruleRef.localeCompare(right.ruleRef),
      ),
    },
    errors: dedupe(errors),
  };
};
