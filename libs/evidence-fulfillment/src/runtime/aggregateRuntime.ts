import { evaluateCelExpression } from '@evidence/cel';
import { aggregateTree, createDomainGraph } from '@evidence/model-core';
import {
  compactCanonicalJson,
  digestBytes,
  HTTP_VALUE_SCHEMAS,
  type DomainModelDocument,
  type DomainOperation,
  type RuleAST,
} from '@evidence/schema';
import { fieldFor } from '../delivery/fieldOrigin.js';
import { pluralSegmentOf } from '../delivery/segments.js';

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
  | {
      ok: false;
      status: 403 | 404 | 409 | 412 | 422;
      code: string;
      failedRuleRef?: string;
      field?: string;
    };

// Each command works on a detached root. No write is visible until every
// affected invariant has accepted the candidate tree.
export function createAggregateRuntime(
  model: DomainModelDocument,
  generateId = (key: string, n: number) => `${key}-${n}`,
) {
  const nodes = aggregateTree(model);
  const graph = createDomainGraph(model);
  const store = new Map<string, Aggregate>();
  let serial = 0;
  const keyOf = (ref: string, id: string) => JSON.stringify([ref, id]);
  const fail = (
    status: 403 | 404 | 409 | 412 | 422,
    code: string,
    failedRuleRef?: string,
    field?: string,
  ): AggregateResult => ({ ok: false, status, code, failedRuleRef, field });
  const missing = () => fail(404, 'resource.missing');
  const forbidden = () => fail(403, 'role.forbidden');
  const tag = (root: Instance, version: number) =>
    `"${digestBytes(compactCanonicalJson({ version, root }))}"`;
  function snapshot(root: Instance) {
    const all = new Map<Instance, Values>();
    function visit(instance: Instance) {
      const value: Values = { ...instance.values };
      all.set(instance, value);
      for (const child of nodes.values())
        if (child.parentRef === instance.entityRef) {
          const name = pluralSegmentOf(child.entity.key).replaceAll('-', '_');
          value[name] = instance.children
            .filter((item) => item.entityRef === child.entity.id)
            .map(visit);
        }
      return value;
    }
    visit(root);
    return all;
  }
  function execute(command: AggregateCommand): AggregateResult {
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
      return forbidden();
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
      return forbidden();
    const tree = current && structuredClone(current.root);
    let target = tree;
    let parent: Instance | undefined;
    for (let i = 1; i < address.length; i++) {
      parent = target;
      target = parent?.children.find(
        (child) => child.id === address[i] && child.entityRef === node.path[i],
      );
      if (!target) return missing();
    }
    if (reading && target && current)
      return {
        ok: true,
        status: 200,
        id: target.id,
        values: target.values,
        version: current.version,
        etag: current.etag,
      };
    if (current && ifMatch !== current.etag)
      return fail(412, 'request.preconditionFailed');
    const id = create ? generateId(node.entity.key, serial + 1) : target!.id;
    if (
      create &&
      (node.parentRef
        ? target?.children.some(
            (item) => item.id === id && item.entityRef === entityRef,
          )
        : store.has(keyOf(entityRef, id)))
    )
      return fail(409, 'state.conflict');
    const previous = create ? null : target!.values;
    const input = structuredClone(command.values ?? {});
    const fields = new Map(
      (node.entity.attributes ?? []).map((attr) => [
        attr.name,
        { attr, field: fieldFor(attr, graph, entityRef) },
      ]),
    );
    for (const [name, value] of Object.entries(input)) {
      const spec = fields.get(name);
      if (
        operation === 'delete' ||
        name === 'id' ||
        !spec ||
        spec.attr.immutable ||
        spec.field.reason !== 'caller'
      )
        return fail(422, 'input.forbiddenField', undefined, name);
      if (
        !HTTP_VALUE_SCHEMAS[spec.attr.valueType ?? 'string'].safeParse(value)
          .success
      )
        return fail(422, 'input.invalid', undefined, name);
    }
    const values: Values = { ...previous, ...input, id };
    if (operation !== 'delete')
      for (const [name, { attr, field }] of fields) {
        if (field.reason !== 'caller' || attr.immutable) continue;
        if (operation === 'replace' && !Object.hasOwn(input, name))
          delete values[name];
        if (field.required && !Object.hasOwn(values, name))
          return fail(422, 'input.invalid', undefined, name);
      }
    const next = operation === 'delete' ? null : values;
    const applies = (
      rule: RuleAST,
      subject: Instance,
      all: Map<Instance, Values>,
    ) => {
      const activation: Values = { previous, next, operation };
      for (const [alias, binding] of Object.entries(rule.bindings)) {
        if (Object.hasOwn(activation, alias) || !('ref' in binding)) continue;
        const matches = [...all]
          .filter(([record]) => record.entityRef === binding.ref)
          .map(([, v]) => v);
        activation[alias] =
          binding.cardinality === 'many'
            ? matches
            : binding.ref === subject.entityRef
              ? all.get(subject)
              : (matches[0] ?? null);
      }
      try {
        return evaluateCelExpression(rule.expression, activation) === true;
      } catch {
        return false;
      }
    };
    const candidate: Instance = {
      id,
      entityRef,
      values,
      children: create ? [] : target!.children,
    };
    if (create) {
      parent = target;
      parent?.children.push(candidate);
    }
    const root = tree ?? candidate;
    const before = snapshot(root);
    for (const rule of model.rules)
      if (
        rule.trigger?.event === 'before_write' &&
        rule.trigger.subjectRef === entityRef &&
        !applies(rule, create ? candidate : target!, before)
      )
        return fail(409, 'guard.rejected', rule.id);
    if (operation === 'delete') {
      if (parent)
        parent.children = parent.children.filter((child) => child !== target);
    } else if (!create) target!.values = values;
    const removeRoot = operation === 'delete' && !parent;
    if (!removeRoot) {
      const all = snapshot(root);
      for (const subject of all.keys())
        for (const rule of model.rules)
          if (
            rule.trigger?.event === 'on_write' &&
            rule.trigger.subjectRef === subject.entityRef &&
            !applies(rule, subject, all)
          )
            return fail(422, 'invariant.violated', rule.id);
    }
    const version = (current?.version ?? 0) + 1;
    const etag = tag(root, version);
    const key = keyOf(node.rootRef, root.id);
    if (removeRoot) store.delete(key);
    else
      store.set(key, { root, owner: current?.owner ?? actor, version, etag });
    if (create) serial++;
    return {
      ok: true,
      status: create ? 201 : removeRoot || operation === 'delete' ? 204 : 200,
      id,
      values: structuredClone(next ?? {}),
      etag,
      version,
    };
  }
  return { execute };
}
