import { describe, expect, it } from 'vitest';

import {
  isContractEntity,
  isFulfillmentRequest,
  isFulfillmentConfirmation,
} from '@evidence/schema';
import { strictValidateDomainModel } from '@evidence/model-core';

import {
  expandContextRoleOperator,
  roleifyConfirmationMutator,
} from './operators.js';
import { runMutation } from '../testing/runMutation.js';
import { createProcurementModel } from '@evidence/model-core/testing';

describe('expandContextRoleOperator', () => {
  const input = {
    contextRoleId: 'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
    newContextKey: 'context.wallet',
    contractName: 'Wallet Payment Agreement',
    contractLabel: '钱包支付协议',
  };
  const setup = (owner: 'contract' | 'pre_contract' = 'contract') => {
    const model = createProcurementModel();
    const channel = {
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      key: 'context.sourcing',
      name: 'Sourcing',
      label: '询报价',
    } as const;
    if (owner === 'pre_contract') model.entities.push(channel);
    const contextRef =
      owner === 'pre_contract'
        ? channel.id
        : 'e0d0675e-06b3-5915-af89-0107287723fe';
    model.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: 'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
        key: 'wallet',
        name: 'Wallet',
        label: '钱包',
        contextRef,
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'evidence',
        id: '221b4c0c-95bd-5223-ae30-916c53e2b7ec',
        key: 'voucher',
        name: 'Payment Voucher',
        label: '付款凭证',
        contextRef,
      },
    );
    model.relationships.push({
      type: 'relationship',
      kind: 'plays_role',
      id: 'relation.provides-voucher',
      sourceRef: 'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
      targetRef: '221b4c0c-95bd-5223-ae30-916c53e2b7ec',
      label: '提供付款凭证',
    });
    return model;
  };
  it.each(['contract', 'pre_contract'] as const)(
    'expands a role in %s into a separate bilateral contract and retains the socket binding',
    (owner) => {
      const model = setup(owner);
      const { document, undo } = runMutation(model, (draft) =>
        expandContextRoleOperator(draft, input),
      );
      const context = document.entities.find(
        (entity) => entity.key === input.newContextKey,
      );
      expect(context).toMatchObject({
        kind: 'contract',
        name: input.contractName,
        label: input.contractLabel,
        rootRefs: [
          document.entities.find(
            ({ key }) => key === 'context.wallet.agreement',
          )!.id,
        ],
      });
      expect(
        document.entities.find(
          (entity) => entity.key === 'context.wallet.agreement',
        ),
      ).toMatchObject({
        name: input.contractName,
        roleRefs: document.entities
          .filter(({ key }) => key.startsWith('context.wallet.party-'))
          .map(({ id }) => id),
      });
      expect(
        document.entities.filter(({ key }) =>
          key.startsWith('context.wallet.party-'),
        ),
      ).toMatchObject([
        { name: 'Party A', label: '甲方' },
        { name: 'Party B', label: '乙方' },
      ]);
      expect(document.relationships).toEqual(
        expect.arrayContaining([
          model.relationships.at(-1),
          expect.objectContaining({
            kind: 'plays_role',
            sourceRef: context!.id,
            targetRef: 'b85bb6c6-d335-525b-a02c-d6a55a2a595d',
          }),
        ]),
      );
      expect(strictValidateDomainModel(document).issues).toEqual([]);
      expect(() => expandContextRoleOperator(document, input)).toThrow(
        '已绑定',
      );
      expect(undo()).toEqual(model);
    },
  );
  it('rejects wrong roles and collisions before inserting any part of the contract', () => {
    const model = setup();
    model.entities.push({
      type: 'entity',
      category: 'participant',
      kind: 'party',
      id: 'b1a389a4-7ee9-55e5-a173-a9d69ec7ba68',
      key: 'context.wallet.party-b',
      contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
      name: 'Existing',
      label: '既有经办人',
    });
    const before = structuredClone(model);
    expect(() =>
      expandContextRoleOperator(model, {
        ...input,
        contextRoleId: '221b4c0c-95bd-5223-ae30-916c53e2b7ec',
      }),
    ).toThrow('上下文角色');
    expect(() => expandContextRoleOperator(model, input)).toThrow(
      'already used',
    );
    expect(model).toEqual(before);
  });
});

describe('roleifyConfirmation', () => {
  const setup = () => {
    const model = createProcurementModel();
    const contract = model.entities.find(isContractEntity)!;
    const request = model.entities.find(isFulfillmentRequest)!;
    const confirmation = model.entities.find(isFulfillmentConfirmation)!;
    for (const [name, contextRef, confirmationRef] of [
      [
        'wallet',
        'e1e846e6-0f12-57c9-aa74-c616b8dddf1e',
        'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
      ],
      [
        'credit',
        '4713fa01-a011-5afa-abf7-35b867158524',
        '580e4062-c2df-53c9-acaa-b0ff97d0ecf6',
      ],
    ]) {
      const root = crypto.randomUUID();
      const requested = crypto.randomUUID();
      const parties = [crypto.randomUUID(), crypto.randomUUID()];
      model.entities.push(
        {
          type: 'entity',
          category: 'context',
          kind: 'contract',
          id: contextRef,
          key: `context.${name}`,
          name,
          label: name === 'wallet' ? '钱包支付' : '信用支付',
          rootRefs: [root],
        },
        {
          ...contract,
          id: root,
          key: `contract.${name}`,
          contextRef,
          roleRefs: parties,
          attributes: contract.attributes?.filter(({ timeRole }) => timeRole),
        },
        {
          ...request,
          id: requested,
          key: `request.${name}`,
          contextRef,
          responsibleRoleRef: parties[0],
          attributes: request.attributes?.filter(({ timeRole }) => timeRole),
        },
        {
          ...confirmation,
          id: confirmationRef,
          key: `confirmation.${name}`,
          name,
          label: name === 'wallet' ? '钱包支付' : '信用支付',
          contextRef,
          responsibleRoleRef: parties[1],
          attributes: confirmation.attributes?.filter(
            ({ timeRole }) => timeRole,
          ),
        },
      );
      for (const [i, id] of parties.entries())
        model.entities.push({
          type: 'entity',
          category: 'role',
          kind: 'party',
          id,
          contextRef,
          key: `role.${name}-${i}`,
          name: 'Party',
          label: '当事方',
        });
      for (const [suffix, sourceRef, targetRef] of [
        ['basis', requested, root],
        ['proof', confirmationRef, requested],
      ] as const)
        model.relationships.push({
          type: 'relationship',
          kind: 'references',
          id: `relation.${name}-${suffix}`,
          sourceRef,
          targetRef,
          label: '履约关联',
        });
      model.relationships.push({
        type: 'relationship',
        kind: 'references',
        id: `relation.payment-uses-${name}`,
        sourceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        targetRef: confirmationRef,
        label: name,
      });
    }
    return model;
  };
  const targetConfirmationRef = '462c8452-5d3d-53b2-a9a6-e4450c3c83f1';
  const createSocket = {
    mode: 'create',
    key: 'role.payment-capability',
    name: 'Payment Processing',
    label: '付款能力',
  } as const;

  it('replaces only the chosen direct reference and reuses the provider confirmation', () => {
    const model = setup();
    const patch = runMutation(model, (draft) =>
      roleifyConfirmationMutator(draft, {
        targetConfirmationRef,
        providerConfirmationRef: 'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
        socket: createSocket,
      }),
    );
    const roleId = patch.document.entities.find(
      ({ key }) => key === createSocket.key,
    )!.id;
    expect(patch.document.entities).toHaveLength(model.entities.length + 1);
    expect(
      patch.document.entities.find(({ id }) => id === roleId),
    ).toMatchObject({
      category: 'role',
      kind: 'evidence',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    });
    expect(patch.document.relationships).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'references',
          sourceRef: targetConfirmationRef,
          targetRef: roleId,
        }),
        expect.objectContaining({
          kind: 'plays_role',
          sourceRef: 'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
          targetRef: roleId,
        }),
        expect.objectContaining({ id: 'relation.payment-uses-credit' }),
      ]),
    );
    expect(
      patch.document.relationships.some(
        ({ id }) => id === 'relation.payment-uses-wallet',
      ),
    ).toBe(false);
    expect(strictValidateDomainModel(patch.document).issues).toEqual([]);
    expect(patch.undo()).toStrictEqual(model);
  });

  it('adds a second confirmed provider to the same socket without duplicating the consumer link', () => {
    const patch = runMutation(setup(), (draft) => {
      roleifyConfirmationMutator(draft, {
        targetConfirmationRef,
        providerConfirmationRef: 'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
        socket: createSocket,
      });
      return roleifyConfirmationMutator(draft, {
        targetConfirmationRef,
        providerConfirmationRef: '580e4062-c2df-53c9-acaa-b0ff97d0ecf6',
        socket: {
          mode: 'reuse',
          ref: draft.entities.find(({ key }) => key === createSocket.key)!.id,
        },
      });
    });
    const roleId = patch.document.entities.find(
      ({ key }) => key === createSocket.key,
    )!.id;
    const links = patch.document.relationships.filter(
      ({ targetRef }) => targetRef === roleId,
    );
    expect(links.filter(({ kind }) => kind === 'references')).toHaveLength(1);
    expect(
      links
        .filter(({ kind }) => kind === 'plays_role')
        .map(({ sourceRef }) => sourceRef),
    ).toEqual([
      'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
      '580e4062-c2df-53c9-acaa-b0ff97d0ecf6',
    ]);
  });

  it('is a no-op when the same confirmed provider already plays the socket', () => {
    const intent = {
      targetConfirmationRef,
      providerConfirmationRef: 'b81ef2d8-0abd-54a7-a0d8-71f63d05e09a',
    };
    const first = runMutation(setup(), (draft) =>
      roleifyConfirmationMutator(draft, { ...intent, socket: createSocket }),
    );
    const second = runMutation(first.document, (draft) =>
      roleifyConfirmationMutator(draft, {
        ...intent,
        socket: {
          mode: 'reuse',
          ref: first.document.entities.find(
            ({ key }) => key === createSocket.key,
          )!.id,
        },
      }),
    );
    expect(second.result.createdIds).toEqual([]);
    expect(second.affectedIds).toEqual([]);
    expect(second.document).toEqual(first.document);
  });

  it.each([
    ['186b3e07-8be8-5cea-ad93-f899c416d066', '需要两张真实的履约确认'],
    ['462c8452-5d3d-53b2-a9a6-e4450c3c83f1', '不同的合同上下文'],
    ['confirmation.absent', 'confirmation.absent'],
  ])('rejects an invalid provider (%s)', (providerConfirmationRef, message) => {
    expect(() =>
      runMutation(setup(), (draft) =>
        roleifyConfirmationMutator(draft, {
          targetConfirmationRef,
          providerConfirmationRef,
          socket: createSocket,
        }),
      ),
    ).toThrow(message);
  });
});
