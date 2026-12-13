import { describe, expect, it, vi } from 'vitest';
import { createDomainGraph, keyDataEntryOf } from '@evidence/model-core';
import {
  createModelSession,
  prepareCommittedTransaction,
  MODEL_OPERATORS,
  ModelMutationError,
} from '@evidence/model-session';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { createEmptyDomainModel, type EntityAST } from '@evidence/schema';
import {
  createModelTools,
  MCP_MODEL_OPERATOR_NAMES,
  MODEL_TOOL_NAMES as names,
  type ModelPatchRequest,
  type ModelPatchResult,
} from './modelTools.js';

const payment = {
  key: 'evidence.payment',
  name: 'Payment Confirmation',
  label: '付款确认',
  stage: 'fulfillment',
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  times: [
    {
      name: 'created_at',
      timeRole: 'occurrence',
      label: '回执时间',
      meaning: '回执的开立时间',
    },
  ],
  keyData: [
    {
      name: 'amount',
      label: '金额',
      meaning: '申请所列金额',
      valueType: 'int',
      required: true,
    },
    {
      name: 'receipt_no',
      label: '回执编号',
      meaning: '支付成功时生成的编号',
      valueType: 'string',
      required: true,
    },
  ],
};
const setup = (document = createEmptyDomainModel()) => {
  const session = createModelSession({
    document,
  });
  const loadDocument = vi.fn(async () => session.getDocument());
  const commitOperator = vi.fn(
    async (patch: ModelPatchRequest): Promise<ModelPatchResult> => {
      try {
        const { transaction, operatorResult } = prepareCommittedTransaction(
          session.getDocument(),
          patch,
          'agent',
        );
        if (transaction) session.applyCommittedTransaction(transaction);
        return {
          success: true,
          appliedCommands: transaction ? [transaction.operator] : [],
          createdIds: transaction?.createdIds ?? [],
          createdEntities: transaction?.createdEntities ?? [],
          operatorResult,
        };
      } catch (error) {
        return {
          success: false,
          error: String(error),
          ...(error instanceof ModelMutationError && { code: error.code }),
        };
      }
    },
  );
  const tools = createModelTools({ loadDocument, commitOperator });
  const tool = (name: string) =>
    tools.find((candidate) => candidate.name === name)!;
  return { session, tools, tool, loadDocument, commitOperator };
};

describe('shared model tool registry', () => {
  it('marks document queries as read-only', () => {
    const { tools, tool } = setup();
    expect(tools.map(({ name }) => name)).toEqual(Object.values(names));
    for (const name of [
      names.matchBusinessArchetype,
      names.inspectFulfillmentRequest,
      names.scanModelHealth,
      names.inspectContextMap,
      names.searchModelEntities,
      names.getAggregateTree,
      names.listDomainStories,
      names.inspectStory,
      names.evaluateRuleOrScenario,
    ])
      expect(tool(name).annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
    expect(
      tools.filter(({ annotations }) => annotations.readOnlyHint),
    ).toHaveLength(9);
  });

  it('queries a compact entity index by name, label or key and combines filters before limiting', async () => {
    const { tool, commitOperator } = setup(createProcurementModel());
    const search = tool(names.searchModelEntities);
    expect(
      (await search.run({ query: ' PAYMENT ', category: 'evidence', limit: 1 }))
        .value,
    ).toEqual({
      total: 2,
      items: [
        {
          id: '186b3e07-8be8-5cea-ad93-f899c416d066',
          key: 'request.payment',
          name: 'Payment Request',
          label: '付款请求',
          category: 'evidence',
          kind: 'fulfillment_request',
          contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        },
      ],
    });
    expect(
      (
        await search.run({
          query: '付款',
          kind: 'fulfillment_confirmation',
          contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        })
      ).value,
    ).toMatchObject({ total: 1 });
    expect(
      (await search.run({ query: 'confirmation.payment' })).value,
    ).toMatchObject({ total: 1 });
    expect(
      (
        await search.run({
          query: '付款',
          contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
        })
      ).value,
    ).toEqual({ total: 0, items: [] });
    await expect(search.run({ limit: 101 })).rejects.toThrow();
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('reads authored stories, fork anchors, resolved facts and current drift without writing', async () => {
    const model = createProcurementModel();
    const story = createPaymentStory();
    story.steps[0].expect = { '$.total_minor_units': 999 };
    story.fixtures = [
      {
        id: 'product',
        workObjectRef: model.entities.find(
          ({ key }) => key === 'thing.product',
        )!.id,
        values: { product_code: 'example' },
      },
    ];
    const branch = {
      ...story,
      id: 'branch',
      kind: 'breach_branch' as const,
      forkedFrom: { storyId: story.id, stepId: 'request' },
      fixtures: [],
      steps: [{ ...story.steps[2], basedOn: ['payment#request'] }],
    };
    const broken = {
      ...branch,
      id: 'broken',
      forkedFrom: { storyId: 'missing', stepId: 'request' },
    };
    model.stories = [story, branch, broken];
    const { tool, commitOperator } = setup(model);
    const inspect = tool(names.inspectStory);
    expect((await inspect.run({})).value).toMatchObject({
      stories: [
        { id: story.id, stepCount: 3, driftCount: 1 },
        { id: branch.id, stepCount: 1, forkedFrom: branch.forkedFrom },
        { id: broken.id, driftCount: expect.any(Number) },
      ],
      forkTree: [
        { rootId: story.id, descendants: [{ storyId: branch.id, depth: 1 }] },
        { rootId: broken.id, lineageStatus: 'dangling_parent' },
      ],
    });
    expect((await inspect.run({ storyId: branch.id })).value).toMatchObject({
      story: branch,
      resolved: {
        steps: [
          expect.objectContaining({ ref: 'payment#sign' }),
          expect.objectContaining({ ref: 'payment#request' }),
          expect.objectContaining({ ref: 'branch#confirm' }),
        ],
        fixtures: [expect.objectContaining({ ref: 'payment#product' })],
      },
    });
    expect((await inspect.run({ storyId: story.id })).value).toMatchObject({
      derivationDiagnostics: [
        { stepId: 'sign', summary: expect.stringContaining('200') },
      ],
    });
    expect((await inspect.run({ storyId: broken.id })).value).toMatchObject({
      story: broken,
      resolutionError: expect.stringContaining('missing'),
      drift: expect.arrayContaining([
        expect.objectContaining({ storyId: broken.id }),
      ]),
    });
    expect(
      (
        await inspect.run({
          storyId: story.id,
          includeResolvedSteps: false,
          includeDrift: false,
        })
      ).value,
    ).toEqual({ story });
    await expect(inspect.run({ storyId: 'absent' })).rejects.toThrow('absent');
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('traces rule references and rehearses rules or stories without writing', async () => {
    const model = createProcurementModel();
    model.stories.push(createPaymentStory());
    const { tool, loadDocument, commitOperator } = setup(model);
    const evaluate = tool(names.evaluateRuleOrScenario);
    const rule = { mode: 'rule', ruleId: 'rule.contract-total' };
    await expect(
      evaluate.run({ ...rule, storyId: 'payment' }),
    ).rejects.toThrow();
    await expect(evaluate.run({ mode: 'scenario' })).rejects.toThrow();
    expect(loadDocument).not.toHaveBeenCalled();
    const details = await evaluate.run(rule);
    expect(details.value).toMatchObject({
      rule: model.rules[1],
      inputRefs: [
        {
          attribute: 'quantity',
          binding: 'contract',
          entityRef: model.rules[1].target!.entityRef,
        },
      ],
    });
    expect(details.value).not.toHaveProperty('execution');
    expect(
      (await evaluate.run({ ...rule, inputs: { contract: { quantity: 3 } } }))
        .value,
    ).toMatchObject({ execution: { value: 300 } });
    expect((await evaluate.run({ ...rule, inputs: {} })).value).toMatchObject({
      execution: { error: expect.stringContaining('contract') },
    });
    expect(
      (
        await evaluate.run({
          mode: 'rule',
          ruleId: 'rule.payment-completed',
          inputs: {
            request: {
              started_at: '2026-01-01T00:00:00Z',
              expired_at: '2026-01-01T01:00:00Z',
              requested_minor_units: 300,
            },
            confirmations: [],
          },
        })
      ).value,
    ).toMatchObject({ execution: { value: false } });
    expect(
      (await evaluate.run({ mode: 'scenario', storyId: 'payment' })).value,
    ).toMatchObject({
      steps: [
        { ref: 'payment#sign', values: { total_minor_units: 200 } },
        { ref: 'payment#request' },
        {
          ref: 'payment#confirm',
          rules: [{ ruleRef: 'rule.payment-completed', value: false }],
        },
      ],
    });
    await expect(
      evaluate.run({ mode: 'scenario', storyId: 'absent' }),
    ).rejects.toThrow('absent');
    await expect(evaluate.run({ ...rule, ruleId: 'absent' })).rejects.toThrow(
      'absent',
    );
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('publishes every MCP operator exactly once with its own schema', () => {
    const { tools } = setup();
    const operators = tools.filter(
      ({ name, annotations }) => !annotations.readOnlyHint,
    );
    expect(operators.map(({ name }) => name)).toEqual(MCP_MODEL_OPERATOR_NAMES);
    for (const name of MCP_MODEL_OPERATOR_NAMES) {
      const def = MODEL_OPERATORS[name];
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
      id: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
      key: 'role.external',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      name: 'Carrier',
      label: '承运方',
    });
    const { tool, session, commitOperator } = setup(model);
    const run = (name: string, input: unknown) => tool(name).run(input);
    const bind = {
      evidenceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      boundaryRoleRef: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
    };
    const binding = await run('bind_boundary_role', bind);
    expect(binding.isError).toBeUndefined();
    expect((await run('bind_boundary_role', bind)).isError).toBeUndefined();
    expect(commitOperator).toHaveBeenCalledTimes(2);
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
    const role = { evidenceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1' };
    expect(
      (
        await run('rebind_responsible_role', {
          ...role,
          responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        })
      ).isError,
    ).toBe(true);
    expect((await run('rebind_responsible_role', role)).isError).toBe(true);
    expect(session.getGraph().getEntity(role.evidenceRef)).toHaveProperty(
      'responsibleRoleRef',
    );
    expect(
      (
        await run('expand_context_role', {
          contextRoleId: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
          newContextKey: 'context.carrier',
          contractName: 'Carriage',
          contractLabel: '运输',
        })
      ).isError,
    ).toBeUndefined();
    const link = {
      sourceRef: session
        .getDocument()
        .entities.find(({ key }) => key === 'context.carrier.agreement')!.id,
      targetRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    };
    expect(
      (await run('link_cross_context_evidence', link)).isError,
    ).toBeUndefined();
    const after = session.getDocument();
    expect((await run('link_cross_context_evidence', link)).isError).toBe(true);
    expect(session.getDocument()).toBe(after);
    for (let i = 0; i < 4; i++) expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(model);
  });

  it('reads context dependencies from the current model without applying a patch', async () => {
    const { tool, commitOperator } = setup(createProcurementModel());
    const result = await tool(names.inspectContextMap).run({});
    expect(result.value).toMatchObject({
      edges: [
        {
          kind: 'domain',
          sourceRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          targetRef: '2da449be-a588-5bae-a003-e992e75c00de',
        },
      ],
    });
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('scans the current model read-only and can recheck one finding', async () => {
    const id = '186b3e07-8be8-5cea-ad93-f899c416d066';
    const document = createEmptyDomainModel();
    document.entities.push({
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_request',
      id,
      key: 'request.payment',
      name: 'Payment Request',
      label: '付款请求',
    } as EntityAST);
    const { session, tool, commitOperator } = setup(document);
    const scan = tool(names.scanModelHealth);
    const result = await scan.run({ limit: 1 });
    expect(result.value).toMatchObject({
      totalIssueCount: 3,
      matchedIssueCount: 3,
      issues: [{ id: `vacant_responsibility:${id}`, targetNodeId: id }],
    });
    const recheck = await scan.run({
      issueId: `temporal_semantic_mismatch:${id}`,
    });
    expect(recheck.value).toMatchObject({
      matchedIssueCount: 1,
      issues: [{ code: 'temporal_semantic_mismatch' }],
    });
    expect(recheck.value).not.toHaveProperty('hint');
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
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('treats null scan parameters like omitted parameters', async () => {
    const { tool } = setup(createProcurementModel());
    const scan = tool(names.scanModelHealth);
    const { value } = await scan.run({});
    expect(value).toMatchObject({
      issues: expect.arrayContaining([expect.anything()]),
    });
    expect((await scan.run({ issueId: null, limit: null })).value).toEqual(
      value,
    );
  });

  it('rechecks a negative coverage notice by its health finding ID', async () => {
    const model = createProcurementModel();
    const request = model.entities.find(
      ({ key }) => key === 'request.payment',
    )!;
    if (request.category !== 'evidence')
      throw new Error('Expected payment request');
    model.rules.push({
      type: 'rule',
      id: 'rule.payment-guard',
      kind: 'precondition',
      label: '核对货款',
      description: '验证货款门槛',
      contextRef: request.contextRef!,
      bindings: {},
      expression: 'true',
      resultType: 'bool',
      trigger: { event: 'before_emit', subjectRef: request.id },
    });
    const { tool } = setup(model);
    const issueId = 'negative_guard_uncovered:rule.payment-guard';
    const { value } = await tool(names.scanModelHealth).run({ issueId });
    expect(value).toMatchObject({
      matchedIssueCount: 1,
      issues: [
        {
          id: issueId,
          severity: 'notice',
          targetNodeId: request.id,
          question: expect.any(String),
        },
      ],
    });
  });

  it('suggests a full scan when an issue ID does not match any existing finding', async () => {
    const { tool } = setup(createProcurementModel());
    const { text, value } = await tool(names.scanModelHealth).run({
      issueId: 'all',
    });
    expect(value).toMatchObject({
      totalIssueCount: expect.any(Number),
      matchedIssueCount: 0,
      issues: [],
      hint: '未找到指定 issueId；如需查看全部发现项，请不传 issueId（或传 null）重新调用。',
    });
    expect(JSON.parse(text)).toEqual(value);
  });

  it('rejects malformed inputs before any host operation', async () => {
    const { tools, loadDocument, commitOperator } = setup();
    for (const tool of tools)
      await expect(tool.run({ unexpected: true })).rejects.toThrow();
    expect(loadDocument).not.toHaveBeenCalled();
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('rejects material metadata in a storming batch before reading or writing', async () => {
    const { tool, loadDocument, commitOperator } = setup();
    await expect(
      tool('batch_add_evidence_stubs').run({
        evidences: [{ ...payment, sourceExcerpt: '示例摘录' }],
      }),
    ).rejects.toThrow();
    expect(loadDocument).not.toHaveBeenCalled();
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('records channel responses and subject/party links through the shared registry', async () => {
    const document = createEmptyDomainModel();
    const channel = 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de';
    const owner = '8a4a7ae6-4f4e-4fca-9f30-8ad69fb1380f';
    document.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'party',
        id: owner,
        contextRef: channel,
        key: 'role.channel',
        name: 'Channel',
        label: '渠道主管',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
        key: 'context.sale',
        name: 'Trade',
        label: '买卖',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        key: 'context.catalog',
        name: 'Catalog',
        label: '目录',
        rootRefs: ['6d883862-990a-5d25-a119-dd0e9f740605'],
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: '6d883862-990a-5d25-a119-dd0e9f740605',
        key: 'party.buyer',
        contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        name: 'Buyer',
        label: '买家',
      },
    );
    const { tool, session, commitOperator } = setup(document);
    const ref = (entityKey: string) =>
      session.getDocument().entities.find(({ key }) => key === entityKey)!.id;
    const run = async (name: string, input: unknown) =>
      expect((await tool(name).run(input)).isError).toBeUndefined();
    const channelFields = {
      contextRef: channel,
      responsibleRoleRef: owner,
      subjectMatter: 'service',
      times: [
        {
          name: 'started_at',
          timeRole: 'start',
          label: '开始',
          meaning: '协商开始',
        },
        {
          name: 'expired_at',
          timeRole: 'deadline',
          label: '截止',
          meaning: '协商截止',
        },
      ],
    };
    await run('batch_add_evidence_stubs', {
      evidences: [
        {
          ...channelFields,
          key: 'rfp.sale',
          stage: 'rfp',
          name: 'Inquiry',
          label: '询价',
        },
        {
          ...channelFields,
          key: 'proposal.sale',
          stage: 'proposal',
          name: 'Quotation',
          label: '报价',
        },
      ],
    });
    await run('link_channel_response', {
      responseRef: ref('proposal.sale'),
      predecessorRef: ref('rfp.sale'),
    });
    await run('identify_subject_matter', {
      evidenceRefs: [ref('proposal.sale')],
      subjectMatter: {
        mode: 'create',
        key: 'thing.item',
        name: 'Product',
        label: '商品',
        domainContextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      },
    });
    await run('bind_party_role', {
      contextRef: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
      partyRole: {
        mode: 'create',
        key: 'role.buyer',
        name: 'Buyer',
        label: '买方',
      },
      participantRef: '6d883862-990a-5d25-a119-dd0e9f740605',
    });
    const graph = createDomainGraph(session.getDocument());
    expect(graph.preContractPairs()[0]?.proposals[0]?.id).toBe(
      ref('proposal.sale'),
    );
    expect(graph.fulfillmentPairs()).toEqual([]);
    expect(graph.subjectMattersOf(ref('proposal.sale'))[0]?.contextRef).toBe(
      'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    );
    expect(
      graph.outgoing('6d883862-990a-5d25-a119-dd0e9f740605'),
    ).toMatchObject([{ kind: 'plays_role', targetRef: ref('role.buyer') }]);
    expect(commitOperator).toHaveBeenCalledTimes(4);
    expect(session.undo()).toBe(true);
    expect(
      session.getDocument().entities.some(({ key }) => key === 'role.buyer'),
    ).toBe(false);
  });

  it('grows the same graph through storming, source decisions, pairing and confirmed compensation', async () => {
    const { tool, session, commitOperator } = setup(createProcurementModel());
    const ref = (entityKey: string) =>
      session.getDocument().entities.find(({ key }) => key === entityKey)!.id;
    const run = async (name: string, input: unknown) =>
      expect((await tool(name).run(input)).isError).toBeUndefined();
    await run('batch_add_evidence_stubs', { evidences: [payment] });
    const entry = (attribute: string) =>
      keyDataEntryOf(session.getDocument(), ref(payment.key), attribute);
    expect(entry('receipt_no')?.decisionOwed).toBe(true);
    expect(entry('amount')?.decisionOwed).toBe(true);
    const beforeBinding = session.getDocument();
    await expect(
      tool('bind_key_data_source').run({
        evidenceRef: ref(payment.key),
        attribute: 'receipt_no',
        decision: { kind: 'direct', source: { kind: 'result-fact' } },
      }),
    ).rejects.toThrow('Invalid discriminator value');
    expect(session.getDocument()).toBe(beforeBinding);
    await run('bind_key_data_source', {
      evidenceRef: ref(payment.key),
      attribute: 'receipt_no',
      decision: { kind: 'direct', source: { kind: 'fact' } },
    });
    expect(entry('receipt_no')).toMatchObject({
      source: 'result-fact',
      decisionOwed: false,
    });
    await run('split_evidence_to_pair', {
      evidenceRef: ref(payment.key),
      request: {
        mode: 'create',
        key: 'request.claim',
        name: 'Payment Request',
        label: '付款申请',
        deadlineMeaning: '按合同期限付款',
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
          ref: ref('request.claim'),
          attribute: 'requested_amount',
        }),
      ],
    });
    const beforeProbe = session.getDocument();
    const inspection = await tool(names.inspectFulfillmentRequest).run({
      requestRef: ref('request.claim'),
    });
    expect(inspection.value).toMatchObject({
      requestRef: ref('request.claim'),
      confirmations: expect.arrayContaining([
        expect.objectContaining({ id: ref(payment.key) }),
      ]),
    });
    expect(session.getDocument()).toBe(beforeProbe);
    expect(commitOperator).toHaveBeenCalledTimes(3);
    await run('record_breach_outcome', {
      requestRef: ref('request.claim'),
      condition: '超时后启动退款',
      outcome: {
        kind: 'compensation_pair',
        request: {
          key: 'request.refund',
          name: 'Refund Request',
          label: '退款请求',
          deadlineMeaning: '按合同期限退款',
        },
        confirmation: {
          key: 'confirmation.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
        },
      },
    });
    await run('record_breach_outcome', {
      requestRef: ref('request.refund'),
      condition: '退款仍未按约处理',
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: 'arbitration',
        handoff: {
          key: 'evidence.handoff',
          name: 'Arbitration Referral',
          label: '移交仲裁',
        },
      },
    });
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'escalation',
        terminalRemedyKind: 'arbitration',
        sourceRef: ref('evidence.handoff'),
        targetRef: ref('request.refund'),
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
      createDomainGraph(session.getDocument()).fulfillmentPair(
        ref('request.refund'),
      )?.confirmations[0]?.id,
    ).toBe(ref('confirmation.refund'));
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({
        flowKind: 'breach_compensation',
        targetRef: ref('request.claim'),
      }),
    );
    const afterRemedy = session.getDocument();
    const probe = await tool(names.inspectFulfillmentRequest).run({
      requestRef: ref('request.claim'),
    });
    expect(probe.value).toMatchObject({
      breachChain: [
        {
          requestRef: ref('request.claim'),
          branches: [
            {
              kind: 'compensation_pair',
              requestRef: ref('request.refund'),
            },
          ],
        },
        {
          requestRef: ref('request.refund'),
          branches: [
            {
              kind: 'terminal_escalation',
              remedyKind: 'arbitration',
              handoffRef: ref('evidence.handoff'),
            },
          ],
        },
      ],
    });
    expect(session.getDocument()).toBe(afterRemedy);
    expect(commitOperator).toHaveBeenCalledTimes(5);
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
      id: '56f272c4-3923-57fe-a3a8-63d6189daea8',
      key: 'request.delivery',
      name: 'Delivery Request',
      label: '交货请求',
    } as EntityAST);
    const { tool, commitOperator } = setup(document);
    const probe = tool(names.inspectFulfillmentRequest);
    expect(
      await probe.run({ requestRef: '56f272c4-3923-57fe-a3a8-63d6189daea8' }),
    ).toMatchObject({
      value: {
        confirmations: [],
        breachChain: [
          { requestRef: '56f272c4-3923-57fe-a3a8-63d6189daea8', branches: [] },
        ],
      },
    });
    expect(
      await probe.run({ requestRef: '7b54a208-824a-5f9c-a069-e2b21285b79a' }),
    ).toMatchObject({
      isError: true,
    });
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('does not write a partially invalid batch or overwrite a stale host snapshot', async () => {
    const document = createProcurementModel();
    document.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'domain',
        id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        key: 'context.organization',
        name: 'Business Organizations',
        label: '业务主体',
        rootRefs: ['ff3ebc1f-7233-5868-af8b-e3a4276e9569'],
      },
      {
        type: 'entity',
        category: 'participant',
        kind: 'party',
        id: 'ff3ebc1f-7233-5868-af8b-e3a4276e9569',
        key: 'party.existing',
        contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        name: 'Existing Participant',
        label: '既有参与方',
      },
    );
    const { tool, session, commitOperator } = setup(document);
    const refused = await tool('batch_add_evidence_stubs').run({
      evidences: [payment, payment],
    });
    expect(refused.isError).toBe(true);
    expect(session.getDocument()).toEqual(document);
    const persist = commitOperator.getMockImplementation()!;
    commitOperator.mockImplementationOnce(async (patch) => {
      session.dispatch({
        operator: 'rename_entity',
        input: {
          entityId: 'ff3ebc1f-7233-5868-af8b-e3a4276e9569',
          label: '手工修改',
        },
      });
      return persist(patch);
    });
    const rejected = await tool('batch_add_evidence_stubs').run({
      evidences: [payment],
    });
    expect(rejected.isError).toBe(true);
    expect(
      session
        .getDocument()
        .entities.slice(-2)
        .map(({ label }) => label),
    ).toEqual(['业务主体', '手工修改']);
  });
});

it('applies story tools through the host patch and history boundary', async () => {
  const document = createProcurementModel();
  const { session, tool } = setup(document);
  const step = {
    id: 'record',
    sequence: 1,
    activity: '登记',
    workObjectRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
    actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  };
  await tool('create_story').run({
    story: {
      type: 'story',
      kind: 'primary',
      id: 'normal',
      title: '登记',
      primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      steps: [step],
    },
  });
  expect(session.getDocument().stories[0]?.steps[0]).toMatchObject({
    values: {},
    basedOn: [],
  });
  expect(session.getDocument().stories[0]?.steps[0]?.asOf).toBeUndefined();
  await tool('upsert_story_step').run({
    storyId: 'normal',
    step: { ...step, activity: '核对' },
  });
  await tool('fork_story').run({
    id: 'review',
    title: '复核',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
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
