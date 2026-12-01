import { describe, expect, it, vi } from 'vitest';
import {
  createDomainGraph,
  keyDataEntryOf,
  createModelSession,
  prepareCommittedTransaction,
  MODEL_OPERATORS,
} from '@evidence-poc/evidence-model-core';
import { createProcurementModel } from '@evidence-poc/evidence-model-core/testing';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import {
  createModelTools,
  MODEL_TOOL_NAMES as names,
  type ModelPatchRequest,
  type ModelPatchResult,
} from './index.js';

const payment = {
  id: 'evidence.payment',
  name: 'Payment Confirmation',
  label: '付款确认',
  stage: 'fulfillment',
  keyData: [
    {
      name: 'amount',
      label: '金额',
      meaning: '申请所列金额',
      valueType: 'int',
    },
    { name: 'receipt_no', label: '回执编号', meaning: '支付成功时生成的编号' },
  ],
};
const setup = (document = createEmptyDomainModel()) => {
  const session = createModelSession({
    document,
  });
  const loadDocument = vi.fn(async () => session.getDocument());
  const applyModelPatch = vi.fn(
    async (patch: ModelPatchRequest): Promise<ModelPatchResult> => {
      try {
        const { transaction } = prepareCommittedTransaction(
          session.getDocument(),
          patch,
          'agent',
        );
        if (transaction) session.applyCommittedTransaction(transaction);
        return {
          success: true,
          appliedCommands: transaction ? [transaction.operator] : [],
          createdIds: transaction?.createdIds ?? [],
        };
      } catch (error) {
        return { success: false, error: String(error) };
      }
    },
  );
  const tools = createModelTools({ loadDocument, applyModelPatch }, 'agent');
  const tool = (name: string) =>
    tools.find((candidate) => candidate.name === name)!;
  return { session, tools, tool, loadDocument, applyModelPatch };
};

describe('shared model tool registry', () => {
  it('marks fulfillment, health and context map inspections as read-only', () => {
    const { tools, tool } = setup();
    expect(tools.map(({ name }) => name)).toEqual(Object.values(names));
    for (const name of [
      names.inspectFulfillmentRequest,
      names.scanModelHealth,
      names.inspectContextMapTopology,
    ])
      expect(tool(name).annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
    expect(
      tools.filter(({ annotations }) => annotations.readOnlyHint),
    ).toHaveLength(3);
  });

  it('publishes every registry operator exactly once with its own schema', () => {
    const { tools } = setup();
    const operators = tools.filter(
      ({ name, annotations }) =>
        name !== names.applyModelPatch && !annotations.readOnlyHint,
    );
    expect(operators.map(({ name }) => name)).toEqual(
      Object.keys(MODEL_OPERATORS),
    );
    for (const def of Object.values(MODEL_OPERATORS)) {
      expect(operators.find(({ name }) => name === def.name)?.parameters).toBe(
        def.inputSchema,
      );
    }
  });

  it('shares guarded cardinality, role and cross-contract edits with the host undo history', async () => {
    const model = createProcurementModel();
    model.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'context',
      id: 'role.external',
      contextRef: 'context.procurement',
      name: 'Carrier',
      label: '承运方',
    });
    const { tool, session, applyModelPatch } = setup(model);
    const run = (name: string, input: unknown) => tool(name).run(input);
    const bind = {
      evidenceRef: 'confirmation.payment',
      boundaryRoleRef: 'role.external',
    };
    const binding = await run('bind_boundary_role', bind);
    expect(binding.isError).toBeUndefined();
    expect((await run('bind_boundary_role', bind)).isError).toBeUndefined();
    expect(applyModelPatch).toHaveBeenCalledTimes(1);
    const update = {
      relationshipId: model.relationships[0].id,
      end: 'source',
      cardinality: { min: 0, max: 'many' },
    };
    await expect(
      run('update_relationship_cardinality', {
        ...update,
        cardinality: { min: 2, max: 1 },
      }),
    ).rejects.toThrow();
    expect(
      (
        await run('update_relationship_cardinality', {
          ...update,
          relationshipId: 'relation.confirmation.payment-uses-role.external',
        })
      ).isError,
    ).toBe(true);
    expect(
      (
        await run('update_relationship_cardinality', {
          ...update,
          relationshipId: 'relation.buyer-agent-plays-buyer',
        })
      ).isError,
    ).toBe(true);
    expect(
      (await run('update_relationship_cardinality', update)).isError,
    ).toBeUndefined();
    expect(
      session.getGraph().getRelationship(update.relationshipId)
        ?.sourceCardinality,
    ).toEqual(update.cardinality);
    const role = { evidenceRef: 'confirmation.payment' };
    expect(
      (
        await run('rebind_responsible_role', {
          ...role,
          responsibleRoleRef: 'role.seller',
        })
      ).isError,
    ).toBe(true);
    expect(
      (await run('rebind_responsible_role', role)).isError,
    ).toBeUndefined();
    expect(session.getGraph().getEntity(role.evidenceRef)).not.toHaveProperty(
      'responsibleRoleRef',
    );
    expect(
      (
        await run('expand_context_role', {
          contextRoleId: 'role.external',
          newContextId: 'context.carrier',
          contractName: 'Carriage',
          contractLabel: '运输',
        })
      ).isError,
    ).toBeUndefined();
    const link = {
      sourceRef: 'context.carrier.agreement',
      targetRef: 'confirmation.payment',
    };
    expect(
      (await run('link_cross_context_evidence', link)).isError,
    ).toBeUndefined();
    const after = session.getDocument();
    expect((await run('link_cross_context_evidence', link)).isError).toBe(true);
    expect(session.getDocument()).toBe(after);
    for (let i = 0; i < 5; i++) expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(model);
  });

  it('reads context dependencies from the current model without applying a patch', async () => {
    const { tool, applyModelPatch } = setup(createProcurementModel());
    const result = await tool(names.inspectContextMapTopology).run({});
    expect(result.value).toMatchObject({
      edges: [
        {
          kind: 'domain',
          sourceRef: 'context.procurement',
          targetRef: 'context.catalogue',
        },
      ],
    });
    expect(applyModelPatch).not.toHaveBeenCalled();
  });

  it('scans the current model read-only and can recheck one finding', async () => {
    const id = 'request.payment';
    const document = createEmptyDomainModel();
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_request',
      id,
      name: 'Payment Request',
      label: '付款请求',
    });
    const { session, tool, applyModelPatch } = setup(document);
    const scan = tool(names.scanModelHealth);
    const result = await scan.run({ limit: 1 });
    expect(result.value).toMatchObject({
      totalIssueCount: 3,
      matchedIssueCount: 3,
      issues: [{ id: `vacant_responsibility:${id}`, targetNodeId: id }],
    });
    expect(
      (await scan.run({ issueId: `temporal_semantic_mismatch:${id}` })).value,
    ).toMatchObject({
      matchedIssueCount: 1,
      issues: [{ code: 'temporal_semantic_mismatch' }],
    });
    session.dispatch({
      operator: 'delete_entities',
      input: { entityIds: [id] },
    });
    expect(
      (await scan.run({ issueId: `vacant_responsibility:${id}` })).value,
    ).toMatchObject({
      matchedIssueCount: 0,
      overallScore: null,
      issues: [],
    });
    expect(applyModelPatch).not.toHaveBeenCalled();
  });

  it('rejects malformed inputs before any host operation', async () => {
    const { tools, loadDocument, applyModelPatch } = setup();
    for (const tool of tools)
      await expect(tool.run({ unexpected: true })).rejects.toThrow();
    expect(loadDocument).not.toHaveBeenCalled();
    expect(applyModelPatch).not.toHaveBeenCalled();
  });

  it('rejects material metadata in a storming batch before reading or writing', async () => {
    const { tool, loadDocument, applyModelPatch } = setup();
    await expect(
      tool('batch_add_evidence_stubs').run({
        evidences: [{ ...payment, sourceSnippet: '示例摘录' }],
      }),
    ).rejects.toThrow();
    expect(loadDocument).not.toHaveBeenCalled();
    expect(applyModelPatch).not.toHaveBeenCalled();
  });

  it('records channel responses and subject/party links through the shared registry', async () => {
    const document = createEmptyDomainModel();
    document.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: 'context.sale',
        name: 'Trade',
        label: '买卖',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'context.catalog',
        name: 'Catalog',
        label: '目录',
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: 'party.buyer',
        name: 'Buyer',
        label: '买家',
      },
    );
    const { tool, session, applyModelPatch } = setup(document);
    const run = async (name: string, input: unknown) =>
      expect((await tool(name).run(input)).isError).toBeUndefined();
    await run('batch_add_evidence_stubs', {
      evidences: [
        { id: 'rfp.sale', stage: 'rfp', name: 'Inquiry', label: '询价' },
        {
          id: 'proposal.sale',
          stage: 'proposal',
          name: 'Quotation',
          label: '报价',
        },
      ],
    });
    await run('link_proposal_to_rfp', {
      proposalRef: 'proposal.sale',
      rfpRef: 'rfp.sale',
    });
    await run('identify_subject_matter', {
      evidenceRefs: ['proposal.sale'],
      subjectMatter: {
        mode: 'create',
        id: 'thing.item',
        name: 'Product',
        label: '商品',
        domainContextRef: 'context.catalog',
      },
    });
    await run('bind_party_role', {
      contextRef: 'context.sale',
      partyRole: {
        mode: 'create',
        id: 'role.buyer',
        name: 'Buyer',
        label: '买方',
      },
      participantRef: 'party.buyer',
    });
    const graph = createDomainGraph(session.getDocument());
    expect(graph.preContractPairs()[0]?.proposals[0]?.id).toBe('proposal.sale');
    expect(graph.fulfillmentPairs()).toEqual([]);
    expect(graph.subjectMattersOf('proposal.sale')[0]?.contextRef).toBe(
      'context.catalog',
    );
    expect(graph.outgoing('party.buyer')).toMatchObject([
      { kind: 'plays_role', targetRef: 'role.buyer' },
    ]);
    expect(applyModelPatch).toHaveBeenCalledTimes(4);
    expect(session.undo()).toBe(true);
    expect(
      session.getDocument().entities.some(({ id }) => id === 'role.buyer'),
    ).toBe(false);
  });

  it('grows the same graph through storming, source decisions, pairing and confirmed compensation', async () => {
    const { tool, session, applyModelPatch } = setup();
    const run = async (name: string, input: unknown) =>
      expect((await tool(name).run(input)).isError).toBeUndefined();
    await run('batch_add_evidence_stubs', {
      evidences: [
        payment,
        {
          id: 'contract.sale',
          stage: 'contract',
          name: 'Sales Agreement',
          label: '买卖合同',
        },
      ],
    });
    const entry = (attribute: string) =>
      keyDataEntryOf(session.getDocument(), payment.id, attribute);
    expect(entry('receipt_no')?.decisionOwed).toBe(true);
    expect(entry('amount')?.decisionOwed).toBe(true);
    await run('bind_key_data_source', {
      evidenceRef: payment.id,
      attribute: 'receipt_no',
      decision: { kind: 'direct', source: { kind: 'result-fact' } },
    });
    expect(entry('receipt_no')).toMatchObject({
      source: 'result-fact',
      decisionOwed: false,
    });
    await run('split_evidence_to_pair', {
      evidenceRef: payment.id,
      request: {
        mode: 'create',
        id: 'request.payment',
        name: 'Payment Request',
        label: '付款申请',
      },
      inputAttributes: [
        {
          confirmationAttribute: 'amount',
          requestAttribute: 'requested_amount',
        },
      ],
    });
    expect(entry('amount')).toMatchObject({
      source: 'preceding-evidence',
      decisionOwed: false,
      providers: [
        expect.objectContaining({
          ref: 'request.payment',
          attribute: 'requested_amount',
        }),
      ],
    });
    const beforeProbe = session.getDocument();
    const inspection = await tool(names.inspectFulfillmentRequest).run({
      requestRef: 'request.payment',
    });
    expect(inspection.value).toMatchObject({
      requestRef: 'request.payment',
      confirmations: expect.arrayContaining([
        expect.objectContaining({ id: payment.id }),
      ]),
    });
    expect(session.getDocument()).toBe(beforeProbe);
    expect(applyModelPatch).toHaveBeenCalledTimes(3);
    await run('record_breach_outcome', {
      requestRef: 'request.payment',
      condition: '超时后启动退款',
      outcome: {
        kind: 'compensation_pair',
        request: {
          id: 'request.refund',
          name: 'Refund Request',
          label: '退款请求',
        },
        confirmation: {
          id: 'confirmation.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
        },
      },
    });
    await run('record_breach_outcome', {
      requestRef: 'request.refund',
      condition: '退款仍未按约处理',
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: {
          id: 'evidence.handoff',
          name: 'Arbitration Referral',
          label: '移交仲裁',
        },
      },
    });
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'escalation',
        terminalRemedyKind: 'arbitration',
        sourceRef: 'evidence.handoff',
        targetRef: 'request.refund',
      }),
    );
    expect(
      createDomainGraph(session.getDocument()).fulfillmentPair(
        'evidence.handoff',
      ),
    ).toBeUndefined();
    expect(
      session.getDocument().rules.filter(({ kind }) => kind === 'breach'),
    ).toEqual([]);
    expect(
      createDomainGraph(session.getDocument()).fulfillmentPair('request.refund')
        ?.confirmations[0]?.id,
    ).toBe('confirmation.refund');
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'breach_compensation',
        targetRef: 'request.payment',
      }),
    );
    const afterRemedy = session.getDocument();
    const probe = await tool(names.inspectFulfillmentRequest).run({
      requestRef: 'request.payment',
    });
    expect(probe.value).toMatchObject({
      breachChain: [
        {
          requestRef: 'request.payment',
          branches: [
            { kind: 'compensation_pair', requestRef: 'request.refund' },
          ],
        },
        {
          requestRef: 'request.refund',
          branches: [
            {
              kind: 'terminal_escalation',
              remedyKind: 'arbitration',
              handoffRef: 'evidence.handoff',
            },
          ],
        },
      ],
    });
    expect(session.getDocument()).toBe(afterRemedy);
    expect(applyModelPatch).toHaveBeenCalledTimes(5);
    expect(session.undo()).toBe(true);
    expect(
      createDomainGraph(session.getDocument()).getEntity('evidence.handoff'),
    ).toBeUndefined();
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(beforeProbe);
  });

  it('can explore a known request before a confirmation is modeled', async () => {
    const document = createEmptyDomainModel();
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_request',
      id: 'request.delivery',
      name: 'Delivery Request',
      label: '交货请求',
    });
    const { tool, applyModelPatch } = setup(document);
    const probe = tool(names.inspectFulfillmentRequest);
    expect(await probe.run({ requestRef: 'request.delivery' })).toMatchObject({
      value: {
        confirmations: [],
        breachChain: [{ requestRef: 'request.delivery', branches: [] }],
      },
    });
    expect(await probe.run({ requestRef: 'request.missing' })).toMatchObject({
      isError: true,
    });
    expect(applyModelPatch).not.toHaveBeenCalled();
  });

  it('does not write a partially invalid batch or overwrite a stale host snapshot', async () => {
    const document = createEmptyDomainModel();
    document.entities.push({
      type: 'entity',
      category: 'participant',
      kind: 'party',
      id: 'party.existing',
      name: 'Existing Participant',
      label: '既有参与方',
    });
    const { tool, session, applyModelPatch } = setup(document);
    const refused = await tool('batch_add_evidence_stubs').run({
      evidences: [payment, payment],
    });
    expect(refused.isError).toBe(true);
    expect(applyModelPatch).not.toHaveBeenCalled();
    const persist = applyModelPatch.getMockImplementation()!;
    applyModelPatch.mockImplementationOnce(async (patch) => {
      session.dispatch({
        operator: 'rename_entity',
        input: {
          entityId: 'party.existing',
          field: 'label',
          value: '手工修改',
        },
      });
      return persist(patch);
    });
    const rejected = await tool('batch_add_evidence_stubs').run({
      evidences: [payment],
    });
    expect(rejected.isError).toBe(true);
    expect(session.getDocument().entities.map(({ label }) => label)).toEqual([
      '手工修改',
    ]);
  });
});

it('applies story tools through the host patch and history boundary', async () => {
  const document = createEmptyDomainModel();
  document.entities.push(
    {
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: 'context.work',
      name: 'Work',
      label: '工作',
    },
    {
      type: 'entity',
      category: 'role',
      kind: 'party',
      id: 'role.owner',
      name: 'Agent',
      label: '经办方',
      contextRef: 'context.work',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: 'evidence.receipt',
      name: 'Receipt',
      label: '回执',
    },
  );
  const { session, tool } = setup(document);
  const step = {
    id: 'record',
    sequence: 1,
    activity: '登记',
    workObjectRef: 'evidence.receipt',
    actorRef: 'role.owner',
    asOf: '2026-01-01T00:00:00Z',
    values: {},
    basedOn: [],
  };
  await tool('create_story').run({
    story: {
      type: 'story',
      kind: 'primary',
      id: 'normal',
      title: '登记',
      steps: [step],
    },
  });
  await tool('upsert_story_step').run({
    storyId: 'normal',
    step: { ...step, activity: '核对' },
  });
  await tool('fork_story').run({
    id: 'review',
    title: '复核',
    forkedFrom: { storyId: 'normal', stepId: 'record' },
    steps: [{ ...step, basedOn: ['normal#record'] }],
  });
  expect(session.getDocument().stories.map((s) => s.id)).toEqual([
    'normal',
    'review',
  ]);
  expect((await tool('delete_story').run({ storyId: 'normal' })).isError).toBe(
    true,
  );
  await tool('delete_story').run({ storyId: 'review' });
  expect(session.getDocument().stories[0].steps[0].activity).toBe('核对');
  expect(session.undo()).toBe(true);
  expect(session.getDocument().stories).toHaveLength(2);
});
