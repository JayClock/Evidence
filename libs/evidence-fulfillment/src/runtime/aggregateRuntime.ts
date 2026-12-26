import { evaluateCelExpression } from '@evidence/cel';
import {
  aggregateCollectionName,
  aggregateTree,
  createDomainGraph,
} from '@evidence/model-core';
import {
  compactCanonicalJson,
  digestBytes,
  ruleRejectionContract,
  type DomainModelDocument,
  type DomainOperation,
  type RuleAST,
} from '@evidence/schema';
import {
  fixedProblem,
  HTTP_VALUE_SCHEMAS,
  ownershipRejectionContract,
  type OwnershipRejectionStatus,
  type ProblemResponse,
} from '@evidence/delivery-contracts';
import { childShape } from '../delivery/routeAddressing.js';
import { fieldFor } from '../delivery/fieldOrigin.js';

type Values = Record<string, unknown>;
export interface AggregateCommand {
  operation: DomainOperation;
  entityRef: string;
  /** IDs from root to parent for creation, or root to target otherwise. */
  address: readonly string[];
  actingRoleRef: string;
  actor: string;
  values?: Values;
  ifMatch?: string;
}
interface Instance {
  id: string;
  entityRef: string;
  values: Values;
  children: Instance[];
}
interface Aggregate {
  root: Instance;
  owner: string;
  version: number;
  etag: string;
}
export type AggregateResult =
  | {
      ok: true;
      status: 200 | 201 | 204;
      id: string;
      values: Values;
      etag: string;
      version: number;
    }
  | (ProblemResponse & {
      ok: false;
      failedRuleRef?: string;
      field?: string;
    });

export function createAggregateRuntime(
  model: DomainModelDocument,
  generateId?: (key: string, n: number) => string,
) {
  return prepareAggregateRuntime(model)(generateId);
}

/** Share the model indexes between sessions with independent roots and IDs. */
export function prepareAggregateRuntime(
  model: DomainModelDocument,
  {
    ownershipRejectionStatus = fixedProblem('role.forbidden').status,
  }: {
    ownershipRejectionStatus?: OwnershipRejectionStatus;
  } = {},
) {
  const index = indexAggregateModel(model);
  const ownershipRejection = ownershipRejectionContract(
    ownershipRejectionStatus,
  );
  return (generateId = (key: string, n: number) => `${key}-${n}`) =>
    bindAggregateRuntime(index, generateId, ownershipRejection);
}

function indexAggregateModel(model: DomainModelDocument) {
  const graph = createDomainGraph(model);
  const nodes = aggregateTree(model, undefined, graph.domainHierarchyOf);
  const childrenByParent = Map.groupBy(
    nodes.values(),
    ({ parentRef }) => parentRef,
  );
  const beforeWrite = new Map<string, RuleAST[]>();
  const onWrite = new Map<string, RuleAST[]>();
  const invariantRoots = new Set<string>();
  for (const rule of model.rules) {
    const trigger = rule.trigger;
    if (trigger?.event !== 'before_write' && trigger?.event !== 'on_write')
      continue;
    const index = trigger.event === 'before_write' ? beforeWrite : onWrite;
    const rules = index.get(trigger.subjectRef) ?? [];
    rules.push(rule);
    index.set(trigger.subjectRef, rules);
    const root = nodes.get(trigger.subjectRef)?.rootRef;
    if (root && trigger.event === 'on_write') invariantRoots.add(root);
  }
  const singleton = new Set(
    [...nodes.values()].flatMap(({ entity, parentRef }) =>
      parentRef && childShape(graph, parentRef, entity.id) === 'singleton'
        ? [entity.id]
        : [],
    ),
  );
  return {
    graph,
    nodes,
    childrenByParent,
    beforeWrite,
    onWrite,
    invariantRoots,
    singleton,
  };
}

function findInstance(
  instance: Instance | undefined,
  path: readonly string[],
  address: readonly string[],
  positions?: number[],
) {
  for (let i = 1; instance && i < address.length; i++) {
    const index = instance.children.findIndex(
      (child) => child.id === address[i] && child.entityRef === path[i],
    );
    if (index < 0) return undefined;
    positions?.push(index);
    instance = instance.children[index];
  }
  return instance;
}

function bindAggregateRuntime(
  {
    graph,
    nodes,
    childrenByParent,
    beforeWrite,
    onWrite,
    invariantRoots,
    singleton,
  }: ReturnType<typeof indexAggregateModel>,
  generateId: (key: string, n: number) => string,
  ownershipRejection: ReturnType<typeof ownershipRejectionContract>,
) {
  const store = new Map<string, Aggregate>();
  let serial = 0;
  const keyOf = (ref: string, id: string) => JSON.stringify([ref, id]);
  const fail = (
    problem: ProblemResponse,
    failedRuleRef?: string,
    field?: string,
  ): AggregateResult => ({ ok: false, ...problem, failedRuleRef, field });
  const rejectRule = (rule: RuleAST) =>
    fail(ruleRejectionContract(rule.kind)!, rule.id);
  const missing = () => fail(fixedProblem('resource.missing'));
  const tag = (root: Instance, version: number) =>
    `"${digestBytes(compactCanonicalJson({ version, root }))}"`;
  function snapshot(root: Instance) {
    const all = new Map<Instance, Values>();
    const parents = new Map<Instance, Instance>();
    function visit(instance: Instance) {
      const value: Values = { ...instance.values };
      all.set(instance, value);
      const definitions = childrenByParent.get(instance.entityRef);
      if (definitions) {
        const childrenByType = Map.groupBy(
          instance.children,
          ({ entityRef }) => entityRef,
        );
        for (const { entity } of definitions)
          value[aggregateCollectionName(entity.key)] = (
            childrenByType.get(entity.id) ?? []
          ).map((child) => {
            parents.set(child, instance);
            return visit(child);
          });
      }
      return value;
    }
    visit(root);
    return { all, parents };
  }
  function apply(command: AggregateCommand, commit: boolean): AggregateResult {
    const { operation, entityRef, address, actingRoleRef, actor, ifMatch } =
      command;
    const node = nodes.get(entityRef);
    const create = operation === 'create';
    const reading = operation === 'read';
    if (!node || address.length !== node.path.length - Number(create))
      return missing();
    if (
      !reading &&
      (!actor ||
        !node.entity.roleRefs?.includes(actingRoleRef) ||
        (!node.globalRoleRefs.includes(actingRoleRef) &&
          !node.ownerRoleRefs.includes(actingRoleRef)))
    )
      return fail(fixedProblem('role.forbidden'));
    const current = address.length
      ? store.get(keyOf(node.rootRef, address[0]!))
      : undefined;
    if (address.length && !current) return missing();
    if (
      !reading &&
      current &&
      node.ownerRoleRefs.includes(actingRoleRef) &&
      current.owner !== actor
    )
      return fail(ownershipRejection);
    const positions: number[] = [];
    const stored = findInstance(current?.root, node.path, address, positions);
    if (address.length && !stored) return missing();
    if (reading && stored && current)
      return {
        ok: true,
        status: 200,
        id: stored.id,
        values: structuredClone(stored.values),
        version: current.version,
        etag: current.etag,
      };
    if (current && ifMatch !== current.etag)
      return fail(fixedProblem('request.preconditionFailed'));
    const id = create ? generateId(node.entity.key, serial + 1) : stored!.id;
    if (
      create &&
      (node.parentRef
        ? stored?.children.some(
            (item) =>
              item.entityRef === entityRef &&
              (singleton.has(entityRef) || item.id === id),
          )
        : store.has(keyOf(entityRef, id)))
    )
      return fail(fixedProblem('state.conflict'));
    const previous = create ? null : stored!.values;
    const input = structuredClone(command.values ?? {});
    const fields = new Map(
      (node.entity.attributes ?? []).map((attr) => [
        attr.name,
        {
          attr,
          field: fieldFor(attr, graph, entityRef, { purpose: operation }),
        },
      ]),
    );
    for (const [name, value] of Object.entries(input)) {
      const spec = fields.get(name);
      if (
        operation === 'delete' ||
        name === 'id' ||
        !spec ||
        spec.field.reason !== 'caller'
      )
        return fail(fixedProblem('input.forbiddenField'), undefined, name);
      if (
        !HTTP_VALUE_SCHEMAS[spec.attr.valueType ?? 'string'].safeParse(value)
          .success
      )
        return fail(fixedProblem('input.invalid'), undefined, name);
    }
    const values: Values = { ...previous, ...input, id };
    if (operation !== 'delete')
      for (const [name, { field }] of fields) {
        if (field.reason !== 'caller') continue;
        if (operation === 'replace' && !Object.hasOwn(input, name))
          delete values[name];
        if (field.required && !Object.hasOwn(values, name))
          return fail(fixedProblem('input.invalid'), undefined, name);
      }
    const next = operation === 'delete' ? null : values;
    const applies = (
      rule: RuleAST,
      subject: Instance,
      { all, parents }: ReturnType<typeof snapshot>,
    ) => {
      const activation: Values = { previous, next, operation };
      for (const [alias, binding] of Object.entries(rule.bindings)) {
        if (Object.hasOwn(activation, alias) || !('ref' in binding)) continue;
        const matches = [...all]
          .filter(([record]) => record.entityRef === binding.ref)
          .map(([, v]) => v);
        // Resolve an ancestor on this branch before considering sibling instances.
        let ancestor: Instance | undefined = subject;
        while (ancestor && ancestor.entityRef !== binding.ref)
          ancestor = parents.get(ancestor);
        activation[alias] =
          binding.cardinality === 'many'
            ? matches
            : ancestor
              ? all.get(ancestor)
              : (matches[0] ?? null);
      }
      try {
        return evaluateCelExpression(rule.expression, activation) === true;
      } catch {
        return false;
      }
    };
    // Copy the path to the write. The store only sees a new root once all rules pass.
    const tree = current && { ...current.root };
    let target = tree;
    let parent: Instance | undefined;
    for (const position of positions) {
      parent = target!;
      parent.children = parent.children.slice();
      target = { ...parent.children[position]! };
      parent.children[position] = target;
    }
    const candidate: Instance = {
      id,
      entityRef,
      values,
      children: create ? [] : target!.children,
    };
    if (create) {
      parent = target;
      if (parent) parent.children = [...parent.children, candidate];
    }
    const root = tree ?? candidate;
    const guards = beforeWrite.get(entityRef);
    if (guards) {
      const before = snapshot(root);
      for (const rule of guards)
        if (!applies(rule, create ? candidate : target!, before))
          return rejectRule(rule);
    }
    if (operation === 'delete') {
      if (parent)
        parent.children = parent.children.filter((child) => child !== target);
    } else if (!create) target!.values = values;
    const removeRoot = operation === 'delete' && !parent;
    if (!removeRoot && invariantRoots.has(node.rootRef)) {
      const all = snapshot(root);
      for (const subject of all.all.keys())
        for (const rule of onWrite.get(subject.entityRef) ?? [])
          if (!applies(rule, subject, all)) return rejectRule(rule);
    }
    const version = (current?.version ?? 0) + 1;
    const etag = tag(root, version);
    if (commit) {
      const key = keyOf(node.rootRef, root.id);
      if (removeRoot) store.delete(key);
      else
        store.set(key, { root, owner: current?.owner ?? actor, version, etag });
      if (create) serial++;
    }
    return {
      ok: true,
      status: create ? 201 : removeRoot || operation === 'delete' ? 204 : 200,
      id,
      values: structuredClone(next ?? {}),
      etag,
      version,
    };
  }
  function list(entityRef: string, address: readonly string[]) {
    const node = nodes.get(entityRef);
    if (!node || address.length !== node.path.length - 1) return undefined;
    const copy = (item: Instance) => ({
      instanceId: item.id,
      values: structuredClone(item.values),
    });
    if (!address.length)
      return [...store.values()].flatMap(({ root }) =>
        root.entityRef === entityRef ? [copy(root)] : [],
      );
    const parent = findInstance(
      store.get(keyOf(node.rootRef, address[0]!))?.root,
      node.path,
      address,
    );
    return parent?.children
      .filter((child) => child.entityRef === entityRef)
      .map(copy);
  }
  // A singleton's URI names its slot. Commands still address the concrete
  // instance, including implicit parents of deeper collection resources.
  function resolveAddress(
    entityRef: string,
    ids: ReadonlyMap<string, string>,
    parentOnly: boolean,
  ) {
    const path = nodes.get(entityRef)?.path;
    if (!path) return [];
    const address: string[] = [];
    for (const ref of parentOnly ? path.slice(0, -1) : path) {
      const id =
        ids.get(ref) ??
        (singleton.has(ref) ? list(ref, address)?.[0]?.instanceId : undefined);
      if (!id) return [];
      address.push(id);
    }
    return address;
  }
  return {
    execute: (command: AggregateCommand) => apply(command, true),
    preview: (command: AggregateCommand) => apply(command, false),
    hasWriteRules(entityRef: string, event: 'before_write' | 'on_write') {
      return event === 'before_write'
        ? beforeWrite.has(entityRef)
        : invariantRoots.has(nodes.get(entityRef)?.rootRef ?? '');
    },
    list,
    resolveAddress,
  };
}
