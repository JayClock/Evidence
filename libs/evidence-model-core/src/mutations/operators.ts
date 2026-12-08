import {
  isFulfillmentConfirmation,
  type DomainModelDocument,
  type RoleifyConfirmationIntent,
} from '@evidence-poc/evidence-schema';

import {
  allocateEntityIdentities,
  createContractMutator,
  createEntityMutator,
  modelEntityKeys,
  uniqueEntityKey,
} from './entityMutations.js';
import { createRelationshipMutator } from './relationshipMutations.js';
import {
  assertEntityPlacement,
  assertId,
  assertUniqueId,
  modelIds,
  requireContractContext,
  requireEntity,
} from './guards.js';

export interface OperatorResult {
  createdIds: readonly string[];
}

/** Give an unresolved context role a contract while preserving its existing socket bindings. */
export function expandContextRoleOperator(
  document: DomainModelDocument,
  {
    contextRoleId,
    newContextKey: requestedContextKey,
    contractName,
    contractLabel,
  }: {
    contextRoleId: string;
    newContextKey?: string;
    contractName?: string;
    contractLabel?: string;
  },
): OperatorResult & { contextId: string } {
  const role = requireEntity(document, contextRoleId);
  if (role.category !== 'role' || role.kind !== 'context')
    throw new Error('只能从上下文角色创建合约上下文。');
  assertEntityPlacement(document, role);
  if (
    document.relationships.some(
      (edge) => edge.kind === 'plays_role' && edge.targetRef === role.id,
    )
  )
    throw new Error('该上下文角色已绑定合约。');
  const name = (contractName ?? role.name).trim();
  if (!name) throw new Error('请填写合约英文业务名。');
  const label = (contractLabel ?? role.label).trim();
  if (!label) throw new Error('请填写合约名称。');

  const keysFor = (key: string) => [
    key,
    `${key}.party-a`,
    `${key}.party-b`,
    `${key}.agreement`,
  ];
  const bindingIdFor = (contextKey: string) =>
    `${contextKey}.plays-${role.key}`;
  const allocateContextKey = () => {
    const taken = modelEntityKeys(document);
    const ids = modelIds(document);
    let key = uniqueEntityKey('context', role.key, taken);
    while (
      ids.has(bindingIdFor(key)) ||
      keysFor(key)
        .slice(1)
        .some((value) => taken.has(value))
    )
      key = uniqueEntityKey('context', role.key, taken);
    return key;
  };
  const contextKey = requestedContextKey ?? allocateContextKey();
  const [context, partyA, partyB, contract] = allocateEntityIdentities(
    document,
    keysFor(contextKey),
  );
  const newContextId = context!.id;
  const roleRefs = [partyA!.id, partyB!.id];
  const bindingId = bindingIdFor(contextKey);
  assertId(bindingId);
  assertUniqueId(document, bindingId);
  createEntityMutator(document, {
    type: 'entity',
    category: 'context',
    kind: 'contract',
    ...context!,
    name,
    label,
  });
  for (const [index, identity] of [partyA!, partyB!].entries())
    createEntityMutator(document, {
      type: 'entity',
      category: 'role',
      kind: 'party',
      contextRef: newContextId,
      ...identity,
      name: index === 0 ? 'Party A' : 'Party B',
      label: index === 0 ? '甲方' : '乙方',
    });
  createContractMutator(document, {
    type: 'entity',
    category: 'evidence',
    kind: 'contract',
    ...contract!,
    name,
    label,
    contextRef: newContextId,
    roleRefs,
    attributes: [
      {
        name: 'signed_at',
        label: '签约时间',
        meaning: '双方签署合约的时间。',
        valueType: 'timestamp',
        required: true,
        keyData: true,
        timeRole: 'occurrence',
      },
    ],
  });
  createRelationshipMutator(document, {
    type: 'relationship',
    kind: 'plays_role',
    id: bindingId,
    sourceRef: newContextId,
    targetRef: role.id,
    label: `${label}扮演${role.label}`,
  });
  return {
    createdIds: [newContextId, ...roleRefs, contract!.id, bindingId],
    contextId: newContextId,
  };
}

export const roleifyConfirmationMutator = (
  document: DomainModelDocument,
  intent: RoleifyConfirmationIntent,
): OperatorResult => {
  const { targetConfirmationRef, providerConfirmationRef } = intent;
  const target = requireEntity(document, targetConfirmationRef);
  const provider = requireEntity(document, providerConfirmationRef);
  if (
    !isFulfillmentConfirmation(target) ||
    !isFulfillmentConfirmation(provider)
  )
    throw new Error('能力角色需要两张真实的履约确认。');
  if (
    target.contextRef === undefined ||
    provider.contextRef === undefined ||
    target.contextRef === provider.contextRef
  )
    throw new Error('核心确认和提供方确认必须属于不同的合同上下文。');
  requireContractContext(document, target.contextRef);
  requireContractContext(document, provider.contextRef);

  const autoSocket = (): Exclude<
    RoleifyConfirmationIntent['socket'],
    { mode: 'auto' }
  > => {
    const role = document.relationships
      .filter(
        (edge) => edge.kind === 'plays_role' && edge.sourceRef === provider.id,
      )
      .map((edge) =>
        document.entities.find((entity) => entity.id === edge.targetRef),
      )
      .find(
        (entity) =>
          entity?.category === 'role' &&
          entity.kind === 'evidence' &&
          entity.contextRef === target.contextRef,
      );
    if (role) return { mode: 'reuse', ref: role.id };
    return {
      mode: 'create',
      key: uniqueEntityKey('role', provider.key, modelEntityKeys(document)),
      name: provider.name,
      label: provider.label,
    };
  };
  const socket = intent.socket.mode === 'auto' ? autoSocket() : intent.socket;
  const identity =
    socket.mode === 'create'
      ? allocateEntityIdentities(document, [socket.key])[0]!
      : undefined;
  const socketId = socket.mode === 'reuse' ? socket.ref : identity!.id;
  const createdIds: string[] = [];
  if (socket.mode === 'create') {
    createEntityMutator(document, {
      type: 'entity',
      category: 'role',
      kind: 'evidence',
      ...identity!,
      name: socket.name,
      label: socket.label,
      contextRef: target.contextRef,
    });
    createdIds.push(socketId);
  } else {
    const role = requireEntity(document, socketId);
    if (
      role.category !== 'role' ||
      role.kind !== 'evidence' ||
      role.contextRef !== target.contextRef
    )
      throw new Error('只能复用核心合同内的凭证角色。');
  }

  const ensureLink = (
    kind: 'references' | 'plays_role',
    sourceRef: string,
    label: string,
  ) => {
    if (
      document.relationships.some(
        (edge) =>
          edge.kind === kind &&
          (edge.flowKind === undefined || edge.flowKind === 'primary') &&
          edge.sourceRef === sourceRef &&
          edge.targetRef === socketId,
      )
    )
      return;
    const edge = createRelationshipMutator(document, {
      type: 'relationship',
      id: `relation.${requireEntity(document, sourceRef).key}-${kind === 'references' ? 'uses' : 'plays'}-${requireEntity(document, socketId).key}`,
      kind,
      sourceRef,
      targetRef: socketId,
      label,
    });
    createdIds.push(edge.id);
  };
  ensureLink('references', target.id, '确认引用履约能力角色');
  ensureLink('plays_role', provider.id, '外部履约确认扮演能力角色');
  const relationships = document.relationships.filter(
    (edge) =>
      !(
        edge.kind === 'references' &&
        (edge.flowKind === undefined || edge.flowKind === 'primary') &&
        edge.sourceRef === target.id &&
        edge.targetRef === provider.id
      ),
  );
  if (relationships.length !== document.relationships.length)
    document.relationships = relationships;
  return { createdIds };
};
