import { createInteractiveScenarioSession } from '@evidence/fulfillment';
import {
  createPaymentStory,
  createCatalogModel,
  createFinanceReplayFixture,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  createModelSession,
  MODEL_OPERATORS,
  ModelMutationError,
  prepareCommittedTransaction,
} from '@evidence/model-session';
import { createEmptyDomainModel, type EntityAST } from '@evidence/schema';
import { assert, describe, expect, it, vi } from 'vitest';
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
const setup = (
  document = createEmptyDomainModel(),
  readSensorBlockers?: Parameters<
    typeof createModelTools
  >[0]['readSensorBlockers'],
) => {
  const session = createModelSession({
    document,
  });
  const loadDocument = vi.fn(async () => session.getDocument());
  let revision = 0;
  const commitOperator = vi.fn(
    async (
      patch: ModelPatchRequest,
    ): Promise<ModelPatchResult & { revision?: number }> => {
      try {
        const { transaction, operatorResult } = prepareCommittedTransaction(
          session.getDocument(),
          patch,
          'agent',
        );
        if (transaction) {
          session.applyCommittedTransaction(transaction);
          revision++;
        }
        return {
          success: true,
          revision,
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
  const tools = createModelTools({
    loadDocument,
    commitOperator,
    readSensorBlockers,
  });
  const tool = (name: string) =>
    tools.find((candidate) => candidate.name === name)!;
  return { session, tools, tool, loadDocument, commitOperator };
};

describe('shared model tool registry', () => {
  it('rejects retired step declarations on story writes and patches before committing', async () => {
    const model = createProcurementModel();
    const story = createPaymentStory();
    model.stories.push(story);
    const { tool, commitOperator } = setup(model);
    const sign = { ...story.steps[0]!, observations: [] };
    for (const item of [
      { story: { ...story, steps: [sign] } },
      {
        storyId: story.id,
        steps: { upsert: [{ id: sign.id, observations: [] }] },
      },
    ]) {
      await expect(
        tool(names.upsert_stories).run({
          stories: [{ kind: 'fulfillment', ...item }],
        }),
      ).rejects.toThrow(/sign.*downstream tests.*remove observations/);
    }
    expect(commitOperator).not.toHaveBeenCalled();
  });
  it.each([
    {
      state: 'missing',
      checkStatus: 'unavailable',
      reasonCode: 'missing-report',
      replay: 'unverified',
      verdict: '没有收到检查报告。',
    },
    {
      state: 'error',
      checkStatus: 'unavailable',
      reasonCode: 'check-error',
      replay: 'unverified',
      verdict: '检查未能执行',
    },
    {
      state: 'unchecked',
      checkStatus: 'unavailable',
      reasonCode: 'unverified-revision',
      replay: 'unverified',
      verdict: '无法确认检查对应提交修订。',
    },
    {
      state: 'stale',
      checkStatus: 'unavailable',
      reasonCode: 'revision-mismatch',
      replay: 'unverified',
      verdict: '检查报告与提交修订不一致。',
    },
    {
      state: 'blocked',
      checkStatus: 'blocked',
      reasonCode: 'blocking-issues',
      replay: 'unverified',
      verdict: '检查发现阻断。',
    },
    {
      state: 'no-evidence',
      checkStatus: 'no-blockers',
      reasonCode: undefined,
      replay: 'unverified',
      verdict: '目标故事的完整回放尚未核实。',
    },
    {
      state: 'partial',
      checkStatus: 'no-blockers',
      reasonCode: undefined,
      replay: 'partial',
      verdict: '目标故事回放不完整（0/1 个完成）。',
    },
    {
      state: 'passed',
      checkStatus: 'no-blockers',
      reasonCode: undefined,
      replay: 'passed',
      verdict: '1 个目标故事已完成离线回放。',
    },
  ])(
    'reports the actual status of a $state story write',
    async ({ state, checkStatus, reasonCode, replay, verdict }) => {
      const model = createProcurementModel();
      const story = createPaymentStory();
      const revision = 7;
      const tools = createModelTools({
        loadDocument: async () => model,
        commitOperator: async () => ({
          success: true,
          revision,
          appliedCommands: ['upsert_stories'],
          createdIds: [story.id],
          createdEntities: [],
        }),
        readSensorBlockers:
          state === 'missing'
            ? undefined
            : async () => {
                if (state === 'error')
                  throw new Error('internal /private/story.yml stack');
                return {
                  blockCount: state === 'blocked' ? 1 : 0,
                  issues: [],
                  documentRevision:
                    state === 'stale'
                      ? revision - 1
                      : state === 'unchecked'
                        ? undefined
                        : revision,
                  storyRehearsals: ['blocked', 'no-evidence'].includes(state)
                    ? []
                    : [
                        {
                          storyId: story.id,
                          compiledPrefixLength: state === 'partial' ? 2 : 3,
                          totalSteps: 3,
                        },
                      ],
                };
              },
      });
      const result = await tools
        .find(({ name }) => name === names.upsert_stories)!
        .run({ stories: [{ kind: 'fulfillment', story }] });
      expect(result.isError).toBeUndefined();
      expect(result.value).toMatchObject({
        saveStatus: 'saved',
        submittedRevision: revision,
        checkStatus,
        check: {
          stage: 'post-save',
          checkedRevision: ['missing', 'error', 'unchecked'].includes(state)
            ? null
            : state === 'stale'
              ? revision - 1
              : revision,
          retryable: checkStatus === 'unavailable',
          ...(reasonCode !== undefined && { reasonCode }),
        },
        replay: {
          status: replay,
          targets: [{ storyId: story.id, status: replay }],
        },
      });
      const { agentConclusion } = JSON.parse(result.text);
      if (checkStatus === 'no-blockers') {
        expect(agentConclusion).toBe(verdict);
      } else {
        expect(agentConclusion).toContain('改动已保存。');
        expect(agentConclusion).toContain(verdict);
      }
      expect(result.text).not.toContain('/private/story.yml');
      if (state === 'passed')
        expect(result.value).toMatchObject({
          rehearsals: [
            {
              storyId: story.id,
              documentRevision: revision,
              kind: 'offline-replay',
            },
          ],
        });
      else expect(result.value).not.toHaveProperty('rehearsals');
    },
  );

  it('does not extend a complete mainline replay to its unreported branch', async () => {
    const mainline = createPaymentStory();
    const branch = {
      ...mainline,
      id: 'review',
      title: '核对付款',
      kind: 'breach_branch',
      forkedFrom: { storyId: mainline.id, stepId: 'request' },
      steps: [
        { ...mainline.steps[2], sequence: 1, basedOn: ['payment#request'] },
      ],
    };
    const { tool } = setup(createProcurementModel(), async () => ({
      blockCount: 0,
      issues: [],
      documentRevision: 1,
      storyRehearsals: [
        { storyId: mainline.id, compiledPrefixLength: 3, totalSteps: 3 },
      ],
    }));
    const receipt = await tool(names.upsert_stories).run({
      stories: [
        { kind: 'fulfillment', story: mainline },
        { kind: 'fulfillment', story: branch },
      ],
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    expect(JSON.parse(receipt.text)).toMatchObject({
      targetStoryIds: [mainline.id, branch.id],
      replay: {
        status: 'partial',
        targets: [
          { storyId: mainline.id, status: 'passed' },
          { storyId: branch.id, status: 'unverified' },
        ],
      },
      rehearsals: [
        {
          storyId: mainline.id,
          totalSteps: 3,
          documentRevision: 1,
          kind: 'offline-replay',
        },
      ],
      agentConclusion: '目标故事回放不完整（1/2 个完成）。',
    });
  });

  it.each([
    ['contract.procurement', 'context.notFound'],
    ['context.catalogue', 'context.notContract'],
  ])(
    'locates the contract context after rejecting %s without retrying the write',
    async (contractContextRef, code) => {
      const model = createProcurementModel();
      const { tool, session, commitOperator } = setup(model);
      const receipt = await tool(names.grow_fulfillment).run({
        contractContextRef,
        assignRequestRefs: ['request.payment'],
      });
      expect(receipt.isError).toBe(true);
      expect(receipt.value).toMatchObject({
        success: false,
        code,
        repairHint: expect.stringContaining('context.procurement'),
      });
      expect(receipt.text).toMatch(
        /算子提交被拒绝：.*\n.*contractContextRef.*context.procurement/,
      );
      expect(commitOperator).toHaveBeenCalledTimes(1);
      expect(session.getDocument()).toEqual(model);
    },
  );

  it.each([
    ['This trigger cannot declare a requestRef.', 'subjectRef'],
    ['Unknown variable: now', 'bindings.now'],
    ['Unknown variable: asOf', 'bindings.asOf'],
    ['no such overload: google.protobuf.Timestamp != null', '直接比较时间戳'],
    [
      'Only a fulfillment request may declare a fulfillment action.',
      'fulfillmentAction 仅填请求',
    ],
    [
      'Callback roles are unique third-party roles in the confirmation Context.',
      '第三方回调',
    ],
    [
      'A Fulfillment Confirmation and its Request must have different responsible Party Roles.',
      'request.responsibleRoleRef',
    ],
    ['Unknown variable: c', 'confirmations.exists(c,'],
    ['no such overload: fm.Entity0 == string', '别名.字段'],
    [
      'a breach trigger must identify the request it decides.',
      'trigger.requestRef',
    ],
    ["Unknown story 'future'", '省略 forkSource'],
  ])(
    'keeps the original rejection and explains how to repair %s',
    async (error, hint) => {
      const { tool, commitOperator } = setup(createProcurementModel());
      commitOperator.mockResolvedValueOnce({ success: false, error });
      const receipt = await tool(names.grow_fulfillment).run({
        contractContextRef: 'context.procurement',
        assignRequestRefs: ['request.payment'],
      });
      expect(receipt.value).toMatchObject({
        success: false,
        error,
        repairHint: expect.stringContaining(hint),
      });
      expect(receipt.text).toContain(error);
      expect(receipt.text).toContain(hint);
    },
  );

  it('reports rehearsal inputs and story follow-up for newly grown evidence', async () => {
    const model = createProcurementModel();
    const primary = createPaymentStory();
    const alternate = { ...primary, id: 'alternate-payment' };
    model.stories = [primary, alternate];
    const { tool, session, commitOperator } = setup(model);
    const receipt = await tool(names.grow_fulfillment).run({
      contractContextRef: primary.primaryContextRef,
      evidences: [
        {
          key: 'evidence.shipping-record',
          kind: 'other_evidence',
          label: '运单原件',
          responsibleRoleRef: payment.responsibleRoleRef,
          tracesTo: [{ targetRef: 'request.shipment' }],
        },
      ],
      fulfillmentPairs: [
        {
          result: {
            kind: 'confirmation',
            key: 'confirmation.shipment',
            label: '发货确认',
            responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
          },
          request: {
            key: 'request.shipment',
            label: '发货申请',
            deadlineMeaning: '合同约定的发货期限',
          },
        },
      ],
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    expect(receipt.value).toMatchObject({
      requiredStepInputs: {
        'request.shipment': [{ name: 'expired_at', valueType: 'timestamp' }],
        'confirmation.shipment': [],
      },
      saveStatus: 'saved',
      targetStoryIds: [],
      replay: { status: 'not-applicable' },
      agentConclusion:
        '改动已保存。没有收到检查报告。原故事尚未演练这些新凭证。',
      storyFollowUp: {
        candidateStoryIds: [alternate.id, primary.id],
        hint: expect.stringMatching(/需要补演练时.*inspect_story.*nextStep/),
        unrehearsedEvidence: expect.arrayContaining([
          expect.objectContaining({
            evidenceKey: 'request.shipment',
            kind: 'fulfillment_request',
            usage: 'story_step',
            nextStep: expect.stringContaining('basedOn'),
          }),
          expect.objectContaining({
            evidenceKey: 'confirmation.shipment',
            kind: 'fulfillment_confirmation',
            usage: 'story_step',
          }),
          expect.objectContaining({
            evidenceKey: 'evidence.shipping-record',
            kind: 'other_evidence',
            usage: 'supporting_reference',
            nextStep:
              expect.stringMatching(/不能作为独立步骤.*不要为补演练而新造/),
          }),
        ]),
      },
    });
    const { unrehearsedEvidence } = JSON.parse(receipt.text).storyFollowUp;
    expect(unrehearsedEvidence).toHaveLength(3);
    const saved = session.getDocument();
    for (const { evidenceKey, evidenceId } of unrehearsedEvidence) {
      expect(saved.entities.find(({ id }) => id === evidenceId)?.key).toBe(
        evidenceKey,
      );
    }
    expect(saved.stories).toEqual(model.stories);
    expect(
      saved.entities.filter(({ category }) => category === 'evidence'),
    ).toHaveLength(
      model.entities.filter(({ category }) => category === 'evidence').length +
        3,
    );
    expect(commitOperator).toHaveBeenCalledOnce();
  });

  it.each([false, true])(
    'reports a terminal handoff only if it has no authored step (explicit fork: %s)',
    async (fork) => {
      const model = createProcurementModel();
      const primary = createPaymentStory();
      model.stories = [primary];
      const { tool, session } = setup(model);
      const receipt = await tool(names.grow_fulfillment).run({
        contractContextRef: 'context.procurement',
        breachOutcomes: [
          {
            requestRef: 'request.payment',
            breachRule: {
              id: 'rule.payment-overdue',
              label: '逾期未付',
              description: '付款截止时未收到按期确认，提交仲裁。',
              trigger: { event: 'on_deadline', subjectRef: 'request.payment' },
              bindings: {
                request: { ref: 'request.payment' },
                confirmations: {
                  ref: 'confirmation.payment',
                  cardinality: 'many',
                },
                asOf: { type: 'timestamp' },
              },
              expression:
                'asOf >= request.expired_at && !confirmations.exists(c, c.confirmed_at <= request.expired_at)',
            },
            ...(fork && {
              forkSource: {
                storyId: primary.id,
                stepId: 'request',
                asOf: '2026-01-01T02:00:00Z',
              },
            }),
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: {
                key: 'evidence.referral',
                name: 'Referral',
                label: '争议移交',
              },
            },
          },
        ],
      });
      expect(receipt.isError, receipt.text).toBeUndefined();
      const saved = session.getDocument();
      if (fork) {
        const handoff = saved.entities.find(
          ({ key }) => key === 'evidence.referral',
        );
        assert(handoff);
        expect(
          saved.stories.find(({ kind }) => kind === 'breach_branch'),
        ).toMatchObject({ steps: [{ workObjectRef: handoff.id }] });
        expect(receipt.value).not.toHaveProperty('storyFollowUp');
      } else {
        expect(receipt.value).toMatchObject({
          storyFollowUp: {
            candidateStoryIds: [primary.id],
            unrehearsedEvidence: [
              {
                evidenceKey: 'evidence.referral',
                kind: 'other_evidence',
                usage: 'terminal_handoff',
                nextStep: expect.stringContaining('分叉锚点'),
              },
            ],
          },
        });
        expect(saved.stories).toEqual([primary]);
      }
    },
  );

  it('omits story follow-up for an unchanged or rejected fulfillment growth', async () => {
    const model = createProcurementModel();
    model.stories = [createPaymentStory()];
    const { tool, session } = setup(model);
    const grow = (requestRef: string) =>
      tool(names.grow_fulfillment).run({
        contractContextRef: 'context.procurement',
        assignRequestRefs: [requestRef],
      });
    const unchanged = await grow('request.payment');
    expect(unchanged.isError, unchanged.text).toBeUndefined();
    expect(unchanged.value).toMatchObject({ saveStatus: 'unchanged' });
    expect(unchanged.value).not.toHaveProperty('storyFollowUp');
    const rejected = await grow('request.missing');
    expect(rejected.isError).toBe(true);
    expect(rejected.value).not.toHaveProperty('storyFollowUp');
    expect(session.getDocument()).toEqual(model);
  });

  it('summarizes only unresolved review items from the committed story write', async () => {
    const model = createProcurementModel();
    const story = createPaymentStory();
    model.stories = [story];
    const assumption = {
      type: 'assumption',
      id: 'cutoff',
      category: 'deadline_and_breach',
      status: 'ai_assumed',
      impact: 'medium',
      summary: '确认截止时刻',
      rationale: '材料缺少截止时刻。',
      currentChoice: '按工作日收盘',
      alternatives: [
        { id: 'calendar', label: '自然日结束', businessEffect: '延后截止' },
      ],
      targetRefs: [{ storyId: story.id, stepId: 'request' }],
    } as const;
    const dispute = {
      type: 'dispute_playback',
      id: 'paid-amount',
      title: '应付金额争议',
      challengerRole: '买方',
      claim: '付款金额有差异。',
      evidenceChain: [
        {
          stepRef: { storyId: story.id, stepId: 'request' },
          evidenceLabel: '付款申请',
          proofField: 'requested_minor_units',
          explanation: '以申请金额为依据。',
        },
      ],
      verdict: '需要核对到账金额。',
      status: 'pending_review',
    } as const;
    // Previously reviewed cards remain on the desk but aren't all pending.
    model.assumptions = (
      ['user_confirmed', 'user_overridden', 'dismissed'] as const
    ).map((status) => ({
      ...assumption,
      id: status.replaceAll('_', '-'),
      status,
      alternatives: [...assumption.alternatives],
      targetRefs: [...assumption.targetRefs],
    }));
    model.disputes = (['accepted', 'gap_reported'] as const).map((status) => ({
      ...dispute,
      id: status.replaceAll('_', '-'),
      status,
      evidenceChain: [...dispute.evidenceChain],
    }));
    const { tool, loadDocument, commitOperator } = setup(model);
    const receipt = await tool(names.upsert_stories).run({
      assumptions: [assumption],
      disputePlaybacks: [dispute],
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    expect(JSON.parse(receipt.text).pendingReview).toEqual({
      assumptions: [
        { id: 'cutoff', topic: '确认截止时刻', currentChoice: '按工作日收盘' },
      ],
      disputes: [
        { id: 'gap-reported', summary: '应付金额争议' },
        { id: 'paid-amount', summary: '应付金额争议' },
      ],
    });
    expect(loadDocument).toHaveBeenCalledTimes(2);
    expect(commitOperator).toHaveBeenCalledOnce();
  });

  it('adds a repair hint without clearing closed-request blockers', async () => {
    const breach = {
      code: 'STORY_ACCEPTANCE_FRONTIER',
      message:
        'Request is already closed. request/instance (breached; rule.rejected) at 2026-01-02T00:00:00Z.',
    };
    const issue = {
      code: 'STORY_ACCEPTANCE_FRONTIER',
      message:
        'Runtime rejected with 409 state.conflict: Request is already closed.',
    };
    const unrelated = {
      code: 'STORY_ACCEPTANCE_FRONTIER',
      message: 'Some other 409 state.conflict.',
    };
    const { tool } = setup(createProcurementModel(), async () => ({
      blockCount: 3,
      issues: [issue, breach, unrelated],
      documentRevision: 1,
    }));
    const receipt = await tool(names.upsert_stories).run({
      stories: [{ kind: 'fulfillment', story: createPaymentStory() }],
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    expect(receipt.value).toMatchObject({
      sensorBlockers: {
        blockCount: 3,
        issues: [
          {
            ...issue,
            repairHint: expect.stringMatching(
              /tracesTo.*basedOn.*独立履约对.*尚未关闭.*终态确认.*completionRule/,
            ),
          },
          {
            ...breach,
            repairHint: expect.stringMatching(
              /保留违约规则和补偿关联.*补偿请求.*原请求的确认链/,
            ),
          },
          unrelated,
        ],
      },
    });
    expect(receipt.text.match(/repairHint/g)).toHaveLength(2);
    expect(receipt.value).not.toHaveProperty('pendingReview');
  });

  it('matches a brief without loading or changing the workspace and retains the legacy example key', async () => {
    const { tool, loadDocument, commitOperator } = setup();
    const match = tool(names.matchBusinessArchetype);
    const result = await match.run({ summary: '  询价  ' });
    expect(JSON.parse(result.text)).toEqual(result.value);
    expect(result.value).toEqual({
      matchVersion: 2,
      catalogVersion: expect.any(Number),
      businessBrief: '询价',
      matches: [
        expect.objectContaining({
          archetypeId: 'goods-procurement',
          example: 'commodity-rfp',
          title: expect.any(String),
          spine: expect.any(String),
          assumption: expect.any(String),
          source: 'builtin',
          evidence: ['询价'],
          reason: expect.any(String),
        }),
      ],
      patterns: [
        expect.objectContaining({
          patternId: 'request-quote',
          source: 'builtin',
          evidence: ['询价'],
          reason: expect.any(String),
          roles: expect.any(Array),
          questions: expect.any(Array),
        }),
      ],
      questions: expect.arrayContaining([expect.stringContaining('有效期')]),
    });
    expect(
      (await match.run({ summary: '不需要报价，按固定价格直接签约' })).value,
    ).toMatchObject({
      patterns: [expect.objectContaining({ patternId: 'direct-contract' })],
    });
    expect(loadDocument).not.toHaveBeenCalled();
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('rejects missing, blank and invalid standalone matching inputs', async () => {
    const { tool, loadDocument, commitOperator } = setup();
    const match = tool(names.matchBusinessArchetype);
    for (const input of [
      {},
      { summary: '' },
      { summary: '  ' },
      { summary: null },
      { summary: 42 },
      { businessBrief: '询价' },
    ]) {
      await expect(match.run(input)).rejects.toThrow();
    }
    expect(loadDocument).not.toHaveBeenCalled();
    expect(commitOperator).not.toHaveBeenCalled();
  });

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
      names.searchModelFlows,
      names.inspectStory,
      names.evaluateRuleOrScenario,
      names.previewFlowRename,
    ])
      expect(tool(name).annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
      });
    expect(tool(names.rename_flow).annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
    });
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

  it('replays domain stories against a fresh aggregate without writing', async () => {
    const model = createCatalogModel();
    model.domainStories![0]!.steps[2]!.expect = { '$.status': 'draft' };
    const original = structuredClone(model);
    const { tool, commitOperator } = setup(model);
    const evaluate = tool(names.evaluateRuleOrScenario);
    const run = () => evaluate.run({ mode: 'scenario', storyId: 'publish' });
    expect((await run()).value).toMatchObject({
      steps: [
        { ref: 'publish#new', values: { status: 'draft' } },
        { ref: 'publish#add', values: { title: 'Intro' } },
        {
          ref: 'publish#release',
          values: { status: 'published' },
          gaps: [expect.stringContaining('$.status')],
        },
      ],
    });
    expect(model).toEqual(original);
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('saves and executes the cumulative payment example advertised by grow_fulfillment', async () => {
    const { tool } = setup(createProcurementModel());
    const { description } = tool(names.grow_fulfillment);
    const expression = description.match(/`([^`]+\.sum\(\)[^`]*)`/)?.[1];
    assert(expression, description);
    const ruleId = 'rule.payment-completed';
    const saved = await tool(names.mutate_rules).run({
      upsert: [{ ruleId, patch: { expression } }],
    });
    expect(saved.isError, saved.text).toBeUndefined();

    const expired_at = '2026-07-08T10:00:00Z';
    const first = {
      confirmed_at: '2026-07-01T09:00:00Z',
      paid_minor_units: 40,
    };
    const second = { confirmed_at: expired_at, paid_minor_units: 60 };
    const paid = async (confirmations: (typeof first)[]) => {
      const result = await tool(names.evaluateRuleOrScenario).run({
        mode: 'rule',
        ruleId,
        inputs: {
          request: { expired_at, requested_minor_units: 100 },
          confirmations,
        },
      });
      return result.value;
    };
    expect(await paid([])).toMatchObject({ execution: { value: false } });
    expect(await paid([first, second])).toMatchObject({
      execution: { value: true },
    });
    expect(
      await paid([first, { ...second, confirmed_at: '2026-07-08T10:00:01Z' }]),
    ).toMatchObject({ execution: { value: false } });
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
          rules: [{ ruleRef: 'rule.payment-completed', value: true }],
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

  it('traces shared and independent originals through the authored MCP journey without guessing', async () => {
    const shared = createFinanceReplayFixture('shared');
    const sharedTool = setup(shared.model).tool(names.evaluateRuleOrScenario);
    const input = { mode: 'scenario', storyId: 'accounting' };
    const call = 'caller/@accounting-call/';
    const left = `${call}left#forward`;
    const right = `${call}right#forward`;
    const handoff = `${call}finance#handoff`;
    const original = `${call}payment#confirm`;
    const second = `${call}payment#second`;
    expect((await sharedTool.run(input)).value).toMatchObject({
      steps: [
        { ref: `${call}payment#sign` },
        { ref: `${call}payment#request` },
        { ref: original, evidence: { instanceId: expect.any(String) } },
        {
          ref: left,
          evidence: {
            dependencies: [
              { toStepRef: original, reference: 'payment#confirm' },
            ],
          },
        },
        {
          ref: right,
          evidence: {
            dependencies: [
              { toStepRef: original, reference: 'payment#confirm' },
            ],
          },
        },
        {
          ref: handoff,
          status: 201,
          values: { recognized_minor_units: 40 },
          evidence: {
            dependencies: [{ toStepRef: left }, { toStepRef: right }],
          },
          gaps: [],
        },
        { ref: `${call}finance#return`, status: 201 },
      ],
    });

    const fixture = createFinanceReplayFixture('independent');
    fixture.handoff.basedOn.push('payment#confirm');
    const { tool, commitOperator, session } = setup(fixture.model);
    const evaluate = tool(names.evaluateRuleOrScenario);
    const before = structuredClone(fixture.model);
    const result = (await evaluate.run(input)).value;
    expect((await evaluate.run(input)).value).toEqual(result);
    const receiptValues = {
      paid_minor_units: 40,
      confirmed_at: '2026-01-01T00:30:00Z',
    };
    expect(result).toMatchObject({
      steps: [
        { ref: `${call}payment#sign` },
        { ref: `${call}payment#request` },
        { ref: original, values: receiptValues },
        { ref: second, values: receiptValues },
        { ref: left },
        { ref: right },
        {
          ref: handoff,
          status: 422,
          rejectedByRuleRef: fixture.financeRule,
          bindingDiagnostic: {
            journeyId: 'accounting',
            location: {
              storyId: 'finance',
              stepId: 'handoff',
              stepRef: handoff,
              prerequisiteAlias: call,
              callStack: [
                { parentStoryId: 'caller', slotStepId: 'finance-slot' },
              ],
            },
            binding: {
              ruleRef: fixture.financeRule,
              alias: 'receipts',
              entityRef: fixture.confirmationRef,
              matchedCount: 2,
            },
            allowedBasedOn: expect.arrayContaining([
              'left#forward',
              'right#forward',
              'payment#confirm',
              'payment#second',
            ]),
            allowedPathParameters: [
              {
                name: 'contractId',
                sources: [{ stepRef: 'payment#sign', jsonpath: '$.id' }],
              },
            ],
            candidates: [
              {
                entityRef: fixture.confirmationRef,
                instanceId: expect.any(String),
                occurrences: [{ stepRef: original, storyId: 'payment' }],
                references: ['payment#confirm'],
                paths: [
                  { fromStepRef: handoff, toStepRef: original },
                  { fromStepRef: left, toStepRef: original },
                  { fromStepRef: handoff, toStepRef: left },
                ],
              },
              {
                entityRef: fixture.confirmationRef,
                instanceId: expect.any(String),
                occurrences: [{ stepRef: second, storyId: 'payment' }],
                references: ['payment#second'],
                paths: [
                  { fromStepRef: right, toStepRef: second },
                  { fromStepRef: handoff, toStepRef: right },
                ],
              },
            ],
          },
        },
        { ref: `${call}finance#return`, status: 422 },
      ],
    });
    assert(
      result &&
        typeof result === 'object' &&
        'steps' in result &&
        Array.isArray(result.steps),
    );
    const receipts = result.steps.filter(
      ({ ref }) => ref === original || ref === second,
    );
    expect(receipts[0]?.evidence.instanceId).not.toBe(
      receipts[1]?.evidence.instanceId,
    );
    const corrected = structuredClone(fixture.model);
    corrected.stories.find(({ id }) => id === 'finance')!.steps[0]!.basedOn = [
      'payment#second',
    ];
    expect(
      (await setup(corrected).tool(names.evaluateRuleOrScenario).run(input))
        .value,
    ).toMatchObject({
      steps: [
        { ref: `${call}payment#sign` },
        { ref: `${call}payment#request` },
        { ref: original },
        { ref: second },
        { ref: left },
        { ref: right },
        {
          ref: handoff,
          status: 201,
          values: { recognized_minor_units: 40 },
          gaps: [],
          evidence: { dependencies: [{ toStepRef: second }] },
        },
        { ref: `${call}finance#return`, status: 201 },
      ],
    });
    expect(session.getDocument()).toEqual(before);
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

  it('shares cardinality edits and their undo history with the host', async () => {
    const model = createProcurementModel();
    const { tool, session } = setup(model);
    const relationshipId = model.relationships[0].id;
    const run = (sourceCardinality: unknown) =>
      tool('upsert_relationships').run({
        relationships: [{ relationshipId, sourceCardinality }],
      });
    await expect(run({ min: 2, max: 1 })).rejects.toThrow();
    expect((await run({ min: 0, max: 'many' })).isError).toBeUndefined();
    expect(
      session.getGraph().getRelationship(relationshipId)?.sourceCardinality,
    ).toEqual({ min: 0, max: 'many' });
    expect(session.undo()).toBe(true);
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
      input: { entityRefs: [id] },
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

  const contractContextRef = 'context.subscription';
  const subscriptionDraft = {
    preContract: {
      key: 'context.negotiation',
      label: '报价渠道',
      roles: [
        { key: 'role.sales', label: '销售方' },
        { key: 'role.inquirer', label: '询价方' },
      ],
      evidences: [
        {
          key: 'rfp.quote',
          kind: 'rfp',
          label: '询价',
          responsibleRoleRef: 'role.inquirer',
        },
        {
          key: 'proposal.quote',
          kind: 'proposal',
          label: '方案',
          responsibleRoleRef: 'role.sales',
          tracesTo: [{ targetRef: 'rfp.quote' }],
        },
      ],
    },
    contracts: [
      {
        key: contractContextRef,
        label: '订阅',
        roles: [
          { key: 'role.subscriber', label: '订阅方' },
          { key: 'role.publisher', label: '发行方' },
        ],
        contractEvidence: { key: 'evidence.subscription', label: '订阅合同' },
        signedFromProposalRef: 'proposal.quote',
      },
    ],
  };

  it('explains fulfillment batching and completion bindings after growing a contract', async () => {
    const model = createProcurementModel();
    model.stories = [createPaymentStory()];
    const { tool, session } = setup(model);
    const contract = await tool(names.grow_contract).run(subscriptionDraft);
    const { fulfillmentHint } = JSON.parse(contract.text);
    expect(fulfillmentHint).toMatch(
      /收到回执起算.*received_at.*派生 expired_at.*勿用请求发起时刻/,
    );
    expect(fulfillmentHint).toMatch(
      /按 contractContextRef 分组，每组一次 grow_fulfillment.*独立请求.*fulfillmentPairs.*违约处置.*breachOutcomes/,
    );
    expect(fulfillmentHint).toMatch(
      /request.*集合 confirmations.*完整 bindings.*ref.*tracesTo/,
    );
    expect(fulfillmentHint).toMatch(
      /一张确认核销多笔申请.*cardinality.max="many".*sourceCardinality/,
    );
    expect(fulfillmentHint).toMatch(
      /本金.*on_deadline.*同截止日.*settlementClock.*实收时间.*completionRule/,
    );
    const fulfillment = await tool(names.grow_fulfillment).run({
      contractContextRef,
      fulfillmentPairs: [
        {
          request: {
            key: 'request.issue',
            label: '发行要求',
            deadlineMeaning: '约定发行时间',
          },
          result: {
            kind: 'confirmation',
            key: 'confirmation.issue',
            label: '发行回执',
            responsibleRoleRef: 'role.publisher',
          },
          completionRule: {
            id: 'rule.issue',
            label: '按时发行',
            description: '发行时刻不晚于约定截止时间。',
            expression:
              'confirmations.exists(c, c.confirmed_at <= request.expired_at)',
          },
        },
      ],
    });
    expect(fulfillment.isError, fulfillment.text).toBeUndefined();
    expect(fulfillment.value).not.toHaveProperty('fulfillmentHint');
    expect(fulfillment.value).not.toHaveProperty('deadlineHint');
    expect(fulfillment.value).not.toHaveProperty('deadlineDerivations');
    expect(fulfillment.value).not.toHaveProperty('remedyPairs');
    expect(fulfillment.value).not.toHaveProperty('storyFollowUp');
    expect(session.getDocument().stories).toEqual(model.stories);
    expect(
      session.getDocument().rules.find(({ id }) => id === 'rule.issue'),
    ).toMatchObject({
      bindings: {
        request: { ref: expect.any(String) },
        confirmations: { ref: expect.any(String), cardinality: 'many' },
      },
    });
  });

  it.each(['received_at', 'started_at'])(
    'reports the saved deadline expression and replays the %s clock independently',
    async (clock) => {
      const { tool, session } = setup();
      const [contract] = subscriptionDraft.contracts;
      const signed = await tool(names.grow_contract).run({
        contracts: [{ ...contract, signedFromProposalRef: undefined }],
      });
      expect(signed.isError, signed.text).toBeUndefined();
      const requestRef = 'request.issue';
      const meaning =
        clock === 'received_at' ? '收到授权回执后三小时' : '请求发起后三小时';
      const expression = 'request.' + clock + ' + duration("3h")';
      const receipt = await tool(names.grow_fulfillment).run({
        contractContextRef,
        fulfillmentPairs: [
          {
            request: {
              key: requestRef,
              label: '发行要求',
              deadlineMeaning: meaning,
              attributes: [
                {
                  name: 'received_at',
                  label: '接收时刻',
                  meaning: '收到授权回执的时刻',
                  required: true,
                  keyData: true,
                  valueType: 'timestamp',
                  source: { kind: 'fact' },
                },
              ],
            },
            result: {
              kind: 'confirmation',
              key: 'confirmation.issue',
              label: '发行回执',
              responsibleRoleRef: 'role.publisher',
            },
          },
        ],
        rules: [
          {
            id: 'rule.issue-deadline',
            type: 'rule',
            kind: 'derivation',
            label: '发行期限',
            description: meaning,
            target: { entityRef: requestRef, attribute: 'expired_at' },
            bindings: { request: { ref: requestRef } },
            resultType: 'timestamp',
            expression,
          },
        ],
      });
      expect(receipt.isError, receipt.text).toBeUndefined();
      expect(receipt.value).toMatchObject({
        deadlineDerivations: [
          { requestRef, meaning, expression, ruleRef: 'rule.issue-deadline' },
        ],
        receiptClockHint: expect.stringContaining('无 timeRole'),
        requiredStepInputs: {
          [requestRef]: [{ name: 'received_at', valueType: 'timestamp' }],
        },
      });
      const model = session.getDocument();
      const idOf = (key: string) => {
        const entity = model.entities.find((e) => e.key === key);
        assert(entity);
        return entity.id;
      };
      const runtime = createInteractiveScenarioSession(
        model,
        '2026-03-02T08:00:00Z',
      );
      const sign = runtime.dispatch({
        entityRef: idOf('evidence.subscription'),
        actingRoleRef: idOf('role.subscriber'),
        callerInputs: {},
        parentInstanceIds: [],
      });
      assert(sign.ok, JSON.stringify(sign));
      const asOf = '2026-03-02T10:00:00Z';
      const issue = (received_at: string) =>
        runtime.fork().dispatch({
          entityRef: idOf(requestRef),
          actingRoleRef: idOf('role.subscriber'),
          callerInputs: { received_at },
          parentInstanceIds: [sign.instance.instanceId],
          asOf,
        });
      for (const receivedAt of [asOf, '2026-03-02T09:50:00Z']) {
        const issued = issue(receivedAt);
        assert(issued.ok, JSON.stringify(issued));
        const { started_at, expired_at } = issued.instance.values;
        expect(Date.parse(String(started_at))).toBe(Date.parse(asOf));
        expect(Date.parse(String(expired_at))).toBe(
          Date.parse(clock === 'received_at' ? receivedAt : asOf) + 3 * 3600000,
        );
      }
    },
  );

  it.each(['>=', '>'])(
    'preserves the specified %s deadline and returns the saved remedy chain',
    async (operator) => {
      const { tool } = setup();
      await tool(names.grow_contract).run(subscriptionDraft);
      const requestRef = 'request.issue';
      const ruleId = 'rule.overdue';
      const receipt = await tool(names.grow_fulfillment).run({
        contractContextRef,
        fulfillmentPairs: [
          {
            request: {
              key: requestRef,
              label: '发行要求',
              deadlineMeaning: '约定发行时刻',
            },
            result: {
              kind: 'confirmation',
              key: 'confirmation.issue',
              label: '发行回执',
              responsibleRoleRef: 'role.publisher',
            },
          },
        ],
        breachOutcomes: [
          {
            requestRef,
            breachRule: {
              id: ruleId,
              label: '逾期未发行',
              description: '约定期限内未发行则退款。',
              trigger: { event: 'on_deadline', subjectRef: requestRef },
              bindings: {
                request: { ref: requestRef },
                confirmations: {
                  ref: 'confirmation.issue',
                  cardinality: 'many',
                },
                asOf: { type: 'timestamp' },
              },
              expression:
                'asOf ' +
                operator +
                ' request.expired_at && !confirmations.exists(c, c.confirmed_at <= request.expired_at)',
            },
            outcome: {
              kind: 'remedy_pair',
              remedyRequest: {
                key: 'request.refund',
                label: '退款要求',
                deadlineMeaning: '退款期限',
              },
              remedyConfirmation: {
                key: 'confirmation.refund',
                label: '退款确认',
              },
            },
          },
        ],
      });
      expect(receipt.isError, receipt.text).toBeUndefined();
      expect(receipt.value).toMatchObject({
        remedyPairs: [
          {
            requestRef,
            breachRuleRef: ruleId,
            remedyRequestRef: 'request.refund',
            remedyConfirmationRefs: ['confirmation.refund'],
          },
        ],
        deadlineHint: expect.stringMatching(
          /asOf >= request.expired_at.*严格超过期限时用 >/,
        ),
      });
      const expired_at = '2026-06-01T12:00:00.000Z';
      const check = async (delta: number, issued = false) => {
        const result = await tool(names.evaluateRuleOrScenario).run({
          mode: 'rule',
          ruleId,
          asOf: new Date(Date.parse(expired_at) + delta).toISOString(),
          inputs: {
            request: { expired_at },
            confirmations: issued ? [{ confirmed_at: expired_at }] : [],
          },
        });
        return result.value;
      };
      expect(await check(-1)).toMatchObject({ execution: { value: false } });
      expect(await check(0)).toMatchObject({
        execution: { value: operator === '>=' },
      });
      expect(await check(1)).toMatchObject({ execution: { value: true } });
      expect(await check(1, true)).toMatchObject({
        execution: { value: false },
      });
    },
  );

  it('reports the generated subject id as a fixture input only', async () => {
    const { tool } = setup();
    const receipt = await tool(names.grow_contract).run({
      ...subscriptionDraft,
      domainParticipants: [
        { key: 'party.publisher', label: '出版社', kind: 'party' },
      ],
      contracts: subscriptionDraft.contracts.map((contract) => ({
        ...contract,
        subjectMatter: { mode: 'create', key: 'thing.issue', label: '刊物' },
      })),
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    const { requiredStepInputs, requiredStepObservations } = JSON.parse(
      receipt.text,
    );
    expect(requiredStepInputs['thing.issue']).toEqual([
      { name: 'id', valueType: 'id' },
    ]);
    expect(requiredStepInputs['party.publisher']).toBeUndefined();
    expect(requiredStepInputs['evidence.subscription']).toEqual([]);
    expect(requiredStepObservations['thing.issue']).toBeUndefined();
    expect(JSON.parse(receipt.text).requiredChannelFixtures).toMatchObject({
      'rfp.quote': { key: 'thing.issue' },
    });
    expect(JSON.parse(receipt.text).requiredChannelFixtures).not.toHaveProperty(
      ['proposal.quote'],
    );
  });

  it('identifies the proposal host and replays by referencing the seeded fixture without changing roles', async () => {
    const issues: { code: string; message: string; targetNodeId: string }[] =
      [];
    const { tool, session } = setup(createEmptyDomainModel(), async () => ({
      blockCount: issues.length,
      issues,
      documentRevision: 2,
    }));
    const receipt = await tool(names.grow_contract).run({
      ...subscriptionDraft,
      preContract: {
        ...subscriptionDraft.preContract,
        evidences: [
          {
            key: 'proposal.quote',
            kind: 'proposal',
            label: '报价',
            responsibleRoleRef: 'role.sales',
          },
        ],
      },
      contracts: subscriptionDraft.contracts.map((contract) => ({
        ...contract,
        subjectMatter: { mode: 'create', key: 'thing.issue', label: '刊物' },
      })),
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    const model = session.getDocument();
    const idOf = (key: string) => {
      const e = model.entities.find((item) => item.key === key);
      assert(e);
      return e.id;
    };
    const fixture = JSON.parse(receipt.text).requiredChannelFixtures[
      'proposal.quote'
    ];
    expect(fixture).toEqual({
      key: 'thing.issue',
      workObjectRef: idOf('thing.issue'),
      requiredValues: [{ name: 'id', valueType: 'id' }],
      hint: expect.stringMatching(/fixtures.*basedOn/),
    });
    const step = {
      id: 'quote',
      sequence: 1,
      actorRef: idOf('role.sales'),
      targetActorRef: idOf('role.inquirer'),
      activity: '报价',
      workObjectRef: idOf('proposal.quote'),
      asOf: '2026-01-01T00:00:00Z',
      values: { expired_at: '2026-01-02T00:00:00Z' },
      basedOn: [],
    };
    const runtime = createInteractiveScenarioSession(model, step.asOf);
    const command = {
      entityRef: step.workObjectRef,
      actingRoleRef: step.actorRef,
      callerInputs: step.values,
      parentInstanceIds: [],
    };
    const before = runtime.dispatch(command);
    assert(!before.ok);
    expect(before.message).toBe('Missing domain participant.');
    issues.push({
      code: 'STORY_ACCEPTANCE_FRONTIER',
      message: before.message,
      targetNodeId: step.workObjectRef,
    });
    const wrongIssuer = runtime.dispatch({
      ...command,
      actingRoleRef: step.targetActorRef,
    });
    assert(!wrongIssuer.ok);
    expect(wrongIssuer.code).toBe('role.forbidden');
    issues.push({
      code: 'STORY_ACCEPTANCE_FRONTIER',
      message: wrongIssuer.message,
      targetNodeId: step.workObjectRef,
    });
    const write = await tool(names.upsert_stories).run({
      stories: [
        {
          kind: 'fulfillment',
          story: {
            type: 'story',
            kind: 'primary',
            id: 'quote-story',
            title: '单独报价',
            primaryContextRef: idOf('context.negotiation'),
            steps: [step],
          },
        },
      ],
    });
    expect(write.isError, write.text).toBeUndefined();
    expect(write.value).toMatchObject({
      checkStatus: 'blocked',
      sensorBlockers: {
        issues: [
          { requiredChannelFixture: fixture },
          {
            repairHint: expect.stringMatching(
              /proposal.quote.*出具方.*引用原实例/,
            ),
          },
        ],
      },
    });
    const fact = runtime.seedDomainFact({
      entityRef: fixture.workObjectRef,
      instanceId: 'issue-1',
      values: { id: 'issue-1' },
      parentRefs: [],
    });
    expect(runtime.dispatch(command).ok).toBe(false);
    expect(
      runtime.dispatch({ ...command, parentInstanceIds: [fact.instanceId] }),
    ).toMatchObject({ ok: true });
  });

  it('reports only declared required fields for a subject without an id attribute', async () => {
    const model = createProcurementModel();
    const product = model.entities.find(({ key }) => key === 'thing.product');
    assert(product?.attributes);
    product.attributes.push({
      name: 'note',
      label: '备注',
      meaning: '商品补充说明',
      valueType: 'string',
      required: false,
    });
    const { tool, commitOperator } = setup(model);
    commitOperator.mockResolvedValueOnce({
      success: true,
      appliedCommands: ['grow_contract'],
      createdIds: [product.id],
      createdEntities: [],
    });
    const receipt = await tool(names.grow_contract).run(subscriptionDraft);
    expect(receipt.isError, receipt.text).toBeUndefined();
    expect(
      JSON.parse(receipt.text).requiredStepInputs['thing.product'],
    ).toEqual([{ name: 'product_code', valueType: 'string' }]);
  });

  it('replays a variation ending at the proposal without signing or certifying the original story', async () => {
    const mainline = createPaymentStory();
    const model = createProcurementModel();
    model.stories = [mainline];
    const { tool, session } = setup(model, async () => ({
      blockCount: 0,
      issues: [],
      documentRevision: 2,
      storyRehearsals: [
        { storyId: mainline.id, compiledPrefixLength: 3, totalSteps: 3 },
        { storyId: 'quote', compiledPrefixLength: 2, totalSteps: 2 },
      ],
    }));
    const growth = await tool(names.grow_contract).run(subscriptionDraft);
    expect(growth.isError, growth.text).toBeUndefined();
    const before = session.getDocument();
    const idOf = (key: string) =>
      before.entities.find((entity) => entity.key === key)?.id;
    const inquiry = {
      id: 'inquiry',
      sequence: 1,
      actorRef: idOf('role.inquirer'),
      targetActorRef: idOf('role.sales'),
      activity: '询价',
      workObjectRef: idOf('rfp.quote'),
      asOf: '2026-01-01T00:00:00Z',
      values: { expired_at: '2026-01-02T00:00:00Z' },
      basedOn: [],
    };
    const proposal = {
      ...inquiry,
      id: 'offer',
      sequence: 2,
      actorRef: inquiry.targetActorRef,
      targetActorRef: inquiry.actorRef,
      activity: '报价',
      workObjectRef: idOf('proposal.quote'),
      asOf: '2026-01-01T01:00:00Z',
      basedOn: [inquiry.id],
    };
    const receipt = await tool(names.spawn_variation_story).run({
      sourceStoryId: mainline.id,
      variationKind: 'pre_contract',
      title: '签约前询报价',
      description: '采购方先询价，销售方给出报价。',
      story: {
        type: 'story',
        id: 'quote',
        kind: 'primary',
        title: '签约前询报价',
        primaryContextRef: idOf('context.negotiation'),
        steps: [inquiry, proposal],
      },
    });
    expect(receipt.isError, receipt.text).toBeUndefined();
    expect(session.getDocument().stories).toMatchObject([
      mainline,
      { id: 'quote', tags: ['variation:payment'], steps: [inquiry, proposal] },
    ]);
    expect(session.getDocument().journeys).toEqual(before.journeys);
    expect(JSON.parse(receipt.text).rehearsals).toEqual([
      {
        storyId: 'quote',
        totalSteps: 2,
        documentRevision: 2,
        kind: 'offline-replay',
      },
    ]);
  });

  it('preserves the signing channel, rules, fields and compensation through growth tools', async () => {
    const { tool, session } = setup(createProcurementModel());
    const result = await tool('grow_contract').run(subscriptionDraft);
    expect(result.isError, result.text).toBeUndefined();
    const next = await tool('grow_fulfillment').run({
      contractContextRef,
      fulfillmentPairs: [
        {
          request: {
            key: 'request.activate',
            label: '开通请求',
            responsibleRoleRef: 'role.subscriber',
            deadlineMeaning: '在翌日内开通',
          },
          result: {
            kind: 'confirmation',
            key: 'confirmation.activated',
            label: '开通回执',
            responsibleRoleRef: 'role.publisher',
          },
        },
      ],
      rules: [
        {
          type: 'rule',
          id: 'rule.activation-window',
          kind: 'precondition',
          label: '开通期限有效',
          description: '开通的截止时间应晚于请求发出时间。',
          bindings: { request: { ref: 'request.activate' } },
          expression: 'request.expired_at > request.started_at',
          resultType: 'bool',
          trigger: { event: 'before_emit', subjectRef: 'request.activate' },
        },
      ],
      breachOutcomes: [
        {
          requestRef: 'request.activate',
          condition: '未按期开放服务',
          outcome: {
            kind: 'remedy_pair',
            remedyConfirmation: { label: '退款到账确认' },
            remedyRequest: {
              key: 'request.refund',
              label: '退款要求',
              deadlineMeaning: '按退款约定执行',
            },
          },
        },
      ],
    });
    expect(next.isError, next.text).toBeUndefined();
    const fulfillment = session.getDocument();
    expect(fulfillment.rules).toContainEqual(
      expect.objectContaining({
        id: 'rule.activation-window',
        kind: 'precondition',
        contextRef: fulfillment.entities.find(
          ({ key }) => key === contractContextRef,
        )?.id,
        trigger: {
          event: 'before_emit',
          subjectRef: fulfillment.entities.find(
            ({ key }) => key === 'request.activate',
          )?.id,
        },
      }),
    );
    const trace = await tool('trace_evidence').run({
      anchorEvidenceRef: 'confirmation.activated',
      supportingEvidences: [
        { key: 'evidence.activation-log', label: '开通日志' },
      ],
      tracesTo: [{ targetRef: 'evidence.activation-log' }],
    });
    expect(trace.isError, trace.text).toBeUndefined();
    const saved = session.getDocument();
    const log = saved.entities.find(
      ({ key }) => key === 'evidence.activation-log',
    );
    const confirmation = saved.entities.find(
      ({ key }) => key === 'confirmation.activated',
    );
    expect(log).toHaveProperty(
      'responsibleRoleRef',
      saved.entities.find(({ key }) => key === 'role.publisher')?.id,
    );
    expect(saved.relationships).toContainEqual(
      expect.objectContaining({
        kind: 'references',
        sourceRef: confirmation!.id,
        targetRef: log!.id,
      }),
    );

    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({ kind: 'signs' }),
    );
    expect(session.getDocument().relationships).toContainEqual(
      expect.objectContaining({ flowKind: 'breach_compensation' }),
    );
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
    const input = {
      contractContextRef: payment.contextRef,
      evidences: [
        {
          key: payment.key,
          kind: 'other_evidence',
          name: payment.name,
          label: payment.label,
          responsibleRoleRef: payment.responsibleRoleRef,
        },
      ],
    };
    const refused = await tool('grow_fulfillment').run({
      ...input,
      evidences: [...input.evidences, ...input.evidences],
    });
    expect(refused.isError).toBe(true);
    expect(session.getDocument()).toEqual(document);
    const persist = commitOperator.getMockImplementation()!;
    commitOperator.mockImplementationOnce(async (patch) => {
      session.dispatch({
        operator: 'upsert_entities',
        input: {
          entities: [
            { ref: 'ff3ebc1f-7233-5868-af8b-e3a4276e9569', label: '手工修改' },
          ],
        },
      });
      return persist(patch);
    });
    const rejected = await tool('grow_fulfillment').run(input);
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
  await tool('upsert_stories').run({
    stories: [
      {
        kind: 'fulfillment',
        story: {
          type: 'story',
          kind: 'primary',
          id: 'normal',
          title: '登记',
          primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          steps: [step],
        },
      },
    ],
  });
  expect(session.getDocument().stories[0]?.steps[0]).toMatchObject({
    values: {},
    basedOn: [],
  });
  expect(session.getDocument().stories[0]?.steps[0]?.asOf).toBeUndefined();
  await tool('upsert_stories').run({
    stories: [
      {
        kind: 'fulfillment',
        storyId: 'normal',
        steps: { upsert: [{ id: step.id, activity: '核对' }] },
      },
    ],
  });
  await tool('upsert_stories').run({
    stories: [
      {
        kind: 'fulfillment',
        story: {
          type: 'story',
          kind: 'breach_branch',
          id: 'review',
          title: '复核',
          primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          forkedFrom: { storyId: 'normal', stepId: 'record' },
          steps: [{ ...step, basedOn: ['normal#record'] }],
        },
      },
    ],
  });
  expect(session.getDocument().stories.map((s) => s.id)).toEqual([
    'normal',
    'review',
  ]);
  expect(
    (await tool('delete_stories').run({ storyIds: ['normal'] })).isError,
  ).toBe(true);
  await tool('delete_stories').run({ storyIds: ['review'] });
  expect(session.getDocument().stories[0].steps[0].activity).toBe('核对');
  expect(session.undo()).toBe(true);
  expect(session.getDocument().stories).toHaveLength(2);
});
