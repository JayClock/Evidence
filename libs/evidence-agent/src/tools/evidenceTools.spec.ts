import { createModelTools } from '@evidence-poc/evidence-tools';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { describe, expect, it } from 'vitest';

import type {
  ExtensionAPI,
  ToolDefinition,
} from '@earendil-works/pi-coding-agent';

import {
  TOOL_NAMES,
  createEvidenceToolsExtension,
  type CanvasContext,
  type EvidenceToolsHandlers,
  type ModelPatchRequest,
  type ModelPatchResult,
} from './evidenceTools.js';
import type {
  DomainModelDocument,
  TimeRole,
} from '@evidence-poc/evidence-schema';

import type { SensorReport } from '@evidence-poc/evidence-agent-sensors';

/** Business time an operator fills in; the model must already name it. */
const businessTime = (timeRole: TimeRole, name: string, label: string) => ({
  name,
  timeRole,
  label,
  meaning: `${label}由责任方登记。`,
  valueType: 'timestamp' as const,
  required: true,
  keyData: true,
});

/** Smallest Contract Context the operators need: one root, two parties, one pair. */
const createOrchestratorModel = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    schemaVersion: '7.0',
    id: 'orchestrator-fixture',
    name: '采购夹具（Orchestrator Fixture）',
    version: '1.0.0',
    ruleLanguage: 'CEL',
    entryContextRefs: ['context.procurement'],
  },
  entities: [
    {
      type: 'entity',
      id: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Product Procurement',
      label: '商品采购',
      rootRefs: ['contract.procurement'],
    },
    {
      type: 'entity',
      id: 'contract.procurement',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购合同',
      contextRef: 'context.procurement',
      roleRefs: ['role.buyer', 'role.seller'],
      attributes: [businessTime('occurrence', 'signed_at', '签署时间')],
    },
    {
      type: 'entity',
      id: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '买方',
      contextRef: 'context.procurement',
    },
    {
      type: 'entity',
      id: 'role.seller',
      category: 'role',
      kind: 'party',
      name: 'Seller',
      label: '卖方',
      contextRef: 'context.procurement',
    },
    {
      type: 'entity',
      id: 'request.payment',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Payment Request',
      label: '支付申请',
      contextRef: 'context.procurement',
      responsibleRoleRef: 'role.buyer',
      attributes: [
        businessTime('start', 'started_at', '发起时间'),
        businessTime('deadline', 'expired_at', '履约截止时间'),
      ],
    },
    {
      type: 'entity',
      id: 'confirmation.payment',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Payment Confirmation',
      label: '支付确认',
      contextRef: 'context.procurement',
      responsibleRoleRef: 'role.seller',
      attributes: [businessTime('occurrence', 'confirmed_at', '确认时间')],
    },
  ],
  relationships: [],
  stories: [],
  rules: [],
});

type Registered = ToolDefinition<never, unknown, unknown>;

const createFakePi = () => {
  const tools: Registered[] = [];
  const pi = {
    registerTool: (tool: Registered) => {
      tools.push(tool);
    },
  } as unknown as ExtensionAPI;

  return {
    pi,
    tools,
    tool: (name: string): Registered => {
      const found = tools.find((candidate) => candidate.name === name);

      if (found === undefined) {
        throw new Error(`tool ${name} was not registered`);
      }

      return found;
    },
  };
};

const REPORT: SensorReport = {
  timestamp: '2026-11-11T09:00:00.000Z',
  passed: false,
  blockCount: 1,
  warnCount: 0,
  infoCount: 0,
  issues: [
    {
      issueId: 'check_fm:FM_INCONSISTENT:x',
      severity: 'block',
      source: 'check_fm',
      code: 'FM_INCONSISTENT',
      message: '缺失确认端',
    },
  ],
  keyDataSummary: {
    totalItems: 3,
    resolvedCount: 3,
    decisionOwedCount: 0,
    unresolvedItems: [],
  },
  isStageGateReady: false,
  unavailableSensors: [],
};

const canvasContext: CanvasContext = {
  projectRoot: '/project',
  modelId: 'product-procurement',
  selection: {
    kind: 'entities' as const,
    primaryId: 'request.payment',
    nodeIds: ['request.payment'],
    attributeName: 'expired_at',
  },
  selectedEntities: [
    {
      nodeId: 'request.payment',
      label: '支付请求',
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef: 'ctx.purchase',
    },
  ],
};

const createHandlers = (overrides: Partial<EvidenceToolsHandlers> = {}) => {
  const patches: ModelPatchRequest[] = [];
  const scopes: (string | undefined)[] = [];
  const handlers: EvidenceToolsHandlers = {
    modelRoot: '/project/.evidence/model',
    runSensors: async ({ scope }) => {
      scopes.push(scope);

      return REPORT;
    },
    applyModelPatch: async (patch) => {
      patches.push(patch);

      return {
        success: true,
        appliedCommands: [patch.operator],
        createdIds: [],
      } satisfies ModelPatchResult;
    },
    getCanvasContext: async () => canvasContext,
    loadDocument: async () => createOrchestratorModel(),
    ...overrides,
  };

  return { handlers, patches, scopes };
};

const invoke = async <TParams>(
  tool: Registered,
  params: TParams,
): Promise<{
  content: { type: string; text: string }[];
  details: unknown;
  isError?: boolean;
}> =>
  (await tool.execute(
    'call-1',
    params as never,
    undefined,
    undefined,
    {} as never,
  )) as never;

describe('shared model tool adapter', () => {
  it('publishes the registry schemas and descriptions through Pi', () => {
    const { handlers } = createHandlers();
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    for (const definition of createModelTools(handlers, 'agent')) {
      const tool = fake.tool(definition.name);
      expect(tool.parameters).toEqual(
        zodToJsonSchema(definition.parameters, { $refStrategy: 'none' }),
      );
      expect(tool.description).toBe(definition.description);
    }
  });
});

describe('API projection tools', () => {
  it('previews hypothetical commands without dispatching them', async () => {
    const document = createOrchestratorModel();
    const original = structuredClone(document);
    const { handlers, patches } = createHandlers({
      loadDocument: async () => document,
    });
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    const result = await invoke(fake.tool(TOOL_NAMES.getApiDiff), {
      proposedPatches: [
        { op: 'replace', path: '/entities/1/label', value: '新合同' },
      ],
    });
    expect(result.details).toMatchObject({
      diff: { hasBreakingChanges: false, changes: [] },
    });
    expect(patches).toEqual([]);
    expect(document).toEqual(original);
  });
  it('refreshes without applying a patch or accepting a new baseline', async () => {
    const document = createOrchestratorModel();
    const before = structuredClone(document);
    let refreshCount = 0;
    const { handlers, patches } = createHandlers({
      loadDocument: async () => document,
      loadBaseDocument: async () => before,
      refreshApi: async () => {
        refreshCount += 1;
      },
    });
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    const first = await invoke(fake.tool(TOOL_NAMES.getApiDiff), {});
    await invoke(fake.tool(TOOL_NAMES.syncApiProjection), {
      rationale: 'refresh',
    });
    const second = await invoke(fake.tool(TOOL_NAMES.getApiDiff), {});
    expect(first.details).toEqual(second.details);
    expect(refreshCount).toBe(1);
    expect(patches).toEqual([]);
    expect(document).toEqual(before);
  });

  it('rejects malformed hypothetical commands without modifying the model', async () => {
    const { handlers, patches } = createHandlers();
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    await expect(
      invoke(fake.tool(TOOL_NAMES.getApiDiff), { proposedPatches: [{}] }),
    ).rejects.toThrow();
    expect(patches).toEqual([]);
  });
});

describe('createEvidenceToolsExtension', () => {
  it('registers the read/write tools, the readings and the operators', () => {
    const fake = createFakePi();
    const { handlers } = createHandlers();

    createEvidenceToolsExtension(handlers)(fake.pi);

    expect(fake.tools.map(({ name }) => name).sort()).toEqual(
      Object.values(TOOL_NAMES).sort(),
    );
  });

  it('runs the sensors over the project model root', async () => {
    const fake = createFakePi();
    const { handlers, scopes } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.runSensors), {
      scope: 'ctx.purchase',
    });

    expect(scopes).toEqual(['ctx.purchase']);
    expect(result.details).toBe(REPORT);
    expect(JSON.parse(result.content[0]?.text ?? '{}')).toEqual({
      passed: false,
      isStageGateReady: false,
      blockCount: 1,
      warnCount: 0,
      decisionOwed: 0,
      issues: REPORT.issues,
    });
  });

  it('identifies the JSON patch escape hatch when submitting a raw batch', async () => {
    const fake = createFakePi();
    const { handlers, patches } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.applyModelPatch), {
      rationale: '补齐退货确认端',
      patches: [
        { op: 'add', path: '/entities/-', value: { id: 'evidence.return' } },
        {
          op: 'add',
          path: '/relationships/-',
          value: { id: 'relation.return' },
        },
      ],
    });

    expect(patches).toEqual([
      {
        operator: 'apply_model_patch',
        rationale: '补齐退货确认端',
        patches: [
          { op: 'add', path: '/entities/-', value: { id: 'evidence.return' } },
          {
            op: 'add',
            path: '/relationships/-',
            value: { id: 'relation.return' },
          },
        ],
      },
    ]);
    expect(result.content[0]?.text).toBe('补丁已应用：补齐退货确认端');
    expect(result.isError).toBeUndefined();
  });

  it('marks a rejected patch as an error result instead of throwing', async () => {
    const fake = createFakePi();
    const { handlers } = createHandlers({
      applyModelPatch: async () => ({
        success: false,
        error: 'key data keeps no provider',
      }),
    });
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.applyModelPatch), {
      rationale: '尝试',
      patches: [{ op: 'add', path: '/entities/-', value: {} }],
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe(
      '补丁被拒绝：key data keeps no provider',
    );
  });

  it('rejects a command without a type before touching the session', async () => {
    const fake = createFakePi();
    const { handlers, patches } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    await expect(
      invoke(fake.tool(TOOL_NAMES.applyModelPatch), {
        rationale: '坏补丁',
        patches: [{ entity: {} }],
      }),
    ).rejects.toThrow();
    expect(patches).toEqual([]);
  });

  it('reads the current evidence and resolves an explicit focus independently of selection', async () => {
    const { handlers, patches } = createHandlers({
      getCanvasContext: async () => ({
        ...canvasContext,
        selection: { kind: 'none' },
      }),
    });
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    const current = await handlers.loadDocument();
    const evidence = current.entities.find(
      ({ category }) => category === 'evidence',
    )!;
    const result = await invoke(fake.tool(TOOL_NAMES.getCanvasFocusContext), {
      nodeRefs: [evidence.id],
    });
    expect(result.details).toMatchObject({
      entity: { id: evidence.id },
      selection: { kind: 'none' },
      flowReadiness: {
        stage: 'contract',
        contract: { id: 'contract.procurement' },
        parties: [{ id: 'role.buyer' }, { id: 'role.seller' }],
        fulfillments: [],
      },
    });
    expect(patches).toEqual([]);
  });

  it('resolves ordered pairs and selected edges, including missing or ambiguous targets', async () => {
    const model = createOrchestratorModel();
    model.entities.push(
      {
        type: 'entity',
        id: 'proposal',
        name: 'Quote',
        label: '报价',
        category: 'evidence',
        kind: 'proposal',
      },
      {
        type: 'entity',
        id: 'rfp',
        name: 'Inquiry',
        label: '询价',
        category: 'evidence',
        kind: 'rfp',
      },
      {
        type: 'entity',
        id: 'thing',
        name: 'Goods',
        label: '商品',
        category: 'participant',
        kind: 'thing',
        contextRef: 'catalog',
      },
      {
        type: 'entity',
        id: 'catalog',
        name: 'Catalog',
        label: '目录',
        category: 'context',
        kind: 'domain',
      },
      {
        type: 'entity',
        id: 'carrier',
        name: 'Carrier',
        label: '运输',
        category: 'context',
        kind: 'contract',
      },
      {
        type: 'entity',
        id: 'delivery',
        name: 'Delivery',
        label: '签收',
        category: 'evidence',
        kind: 'fulfillment_confirmation',
        contextRef: 'carrier',
      },
    );
    const edge = {
      type: 'relationship' as const,
      id: 'external',
      kind: 'references' as const,
      sourceRef: 'confirmation.payment',
      targetRef: 'delivery',
      label: '引用签收',
      targetCardinality: { min: 1, max: 2 },
    };
    model.relationships.push(edge);
    const { handlers } = createHandlers({
      loadDocument: async () => model,
      getCanvasContext: async () => ({
        ...canvasContext,
        selection: { kind: 'relationship', edgeId: edge.id },
        selectedEntities: [],
      }),
    });
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    const tool = fake.tool(TOOL_NAMES.getCanvasFocusContext);
    const probe = (...nodeRefs: string[]) => invoke(tool, { nodeRefs });
    expect((await probe('rfp', 'proposal')).details).toMatchObject({
      operators: [
        {
          operator: 'link_proposal_to_rfp',
          input: { proposalRef: 'proposal' },
        },
      ],
    });
    expect((await probe('thing', 'proposal')).details).toMatchObject({
      operators: [{ operator: 'identify_subject_matter' }],
    });
    expect(
      (await probe('delivery', 'confirmation.payment')).details,
    ).toMatchObject({
      crossContract: true,
      relationships: [edge],
      operators: [
        {
          operator: 'roleify_and_invert_dependency',
          input: {
            targetConfirmationRef: edge.sourceRef,
            socket: { mode: 'auto' },
          },
        },
        { operator: 'link_cross_context_evidence' },
      ],
    });
    expect((await invoke(tool, {})).details).toMatchObject({
      source: { id: edge.sourceRef },
      target: { id: edge.targetRef },
      canRoleify: true,
      targetCardinality: edge.targetCardinality,
    });
    expect((await probe('rfp', 'gone')).details).toMatchObject({
      missing: true,
      ref: 'gone',
    });
    await expect(
      invoke(tool, { nodeRefs: ['rfp'], edgeRef: edge.id }),
    ).rejects.toThrow();
  });

  it('distinguishes an unlinked proposal from an unpaired fulfillment record', async () => {
    const model = createOrchestratorModel();
    model.entities.push(
      {
        type: 'entity',
        category: 'evidence',
        kind: 'proposal',
        id: 'proposal.offer',
        name: 'Quotation',
        label: '报价',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'rfp',
        id: 'rfp.offer',
        name: 'Inquiry',
        label: '询价',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'evidence.receipt',
        name: 'Receipt',
        label: '回执',
        sourceSnippet: { text: '示例摘录' },
      },
    );
    const { handlers, patches } = createHandlers({
      loadDocument: async () => model,
    });
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    const probe = (nodeRef: string) =>
      invoke(fake.tool(TOOL_NAMES.getCanvasFocusContext), {
        nodeRefs: [nodeRef],
      });
    expect((await probe('proposal.offer')).details).toMatchObject({
      flowReadiness: {
        stage: 'proposal',
        suggestedNextStep: 'clarify_channel_response',
        fulfillments: [],
      },
    });
    model.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'relation.quote',
      label: '报价响应询价',
      sourceRef: 'proposal.offer',
      targetRef: 'rfp.offer',
    });
    const linked = await probe('proposal.offer');
    expect(linked.details).toMatchObject({
      flowReadiness: {
        channelResponses: [
          { rfp: { id: 'rfp.offer' }, proposals: [{ id: 'proposal.offer' }] },
        ],
        fulfillments: [],
      },
    });
    expect(
      JSON.parse(linked.content[0]!.text).flowReadiness,
    ).not.toHaveProperty('suggestedNextStep');
    const receipt = await probe('evidence.receipt');
    expect(receipt.details).toMatchObject({
      flowReadiness: {
        stage: 'fulfillment',
        suggestedNextStep: 'clarify_fulfillment',
      },
    });
    expect(receipt.content[0]?.text).not.toContain('示例摘录');
    expect(await probe('evidence.missing')).toMatchObject({
      details: { ref: 'evidence.missing', missing: true },
      isError: true,
    });
    expect(patches).toEqual([]);
  });

  it('returns existing party, subject, and branch facts without treating a handoff as a new fulfillment', async () => {
    const model = createOrchestratorModel();
    model.entities.push(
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
        kind: 'thing',
        id: 'thing.goods',
        name: 'Goods',
        label: '货品',
        contextRef: 'context.catalog',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'other_evidence',
        id: 'evidence.handoff',
        name: 'Arbitration Referral',
        label: '移交仲裁',
        contextRef: 'context.procurement',
      },
    );
    model.relationships.push(
      {
        type: 'relationship',
        kind: 'references',
        id: 'relation.pair',
        label: '支付完成',
        sourceRef: 'confirmation.payment',
        targetRef: 'request.payment',
      },
      {
        type: 'relationship',
        kind: 'references',
        id: 'relation.subject',
        label: '货品',
        sourceRef: 'confirmation.payment',
        targetRef: 'thing.goods',
      },
      {
        type: 'relationship',
        kind: 'references',
        id: 'relation.handoff',
        label: '争议移交',
        flowKind: 'escalation',
        terminalRemedyKind: 'arbitration',
        sourceRef: 'evidence.handoff',
        targetRef: 'request.payment',
      },
    );
    const { handlers, patches } = createHandlers({
      loadDocument: async () => model,
    });
    const fake = createFakePi();
    createEvidenceToolsExtension(handlers)(fake.pi);
    const probe = (nodeRef: string) =>
      invoke(fake.tool(TOOL_NAMES.getCanvasFocusContext), {
        nodeRefs: [nodeRef],
      });
    expect((await probe('confirmation.payment')).details).toMatchObject({
      flowReadiness: {
        subjectMatters: [{ id: 'thing.goods' }],
        fulfillments: [
          {
            request: {
              id: 'request.payment',
              responsibleRoleRef: 'role.buyer',
            },
            confirmations: [
              { id: 'confirmation.payment', responsibleRoleRef: 'role.seller' },
            ],
            breachOutcomes: [
              {
                kind: 'terminal_escalation',
                remedyKind: 'arbitration',
                handoffRef: 'evidence.handoff',
              },
            ],
          },
        ],
      },
    });
    const handoff = await probe('evidence.handoff');
    expect(handoff.details).toMatchObject({
      flowReadiness: { isTerminalHandoff: true, fulfillments: [] },
    });
    expect(
      JSON.parse(handoff.content[0]!.text).flowReadiness,
    ).not.toHaveProperty('suggestedNextStep');
    expect(patches).toEqual([]);
  });
});

describe('reading business material', () => {
  const AGREEMENT = `甲乙双方签订《企业级云服务采购协议》。
因本协议产生的争议，提交深圳仲裁委员会仲裁。
乙方应在收到款项后 2 个工作日内开通企业账号权限，并出具开通确认函。
乙方应在收到款项后按销售额的 30% 支付分成。`;

  it('splits an agreement into business, domain and legal clauses', async () => {
    const fake = createFakePi();
    const { handlers, patches } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.annotateContractClauses), {
      text: AGREEMENT,
    });
    const summary = result.details as {
      counts: { business: number; domain: number; boilerplate: number };
      clauses: { category: string }[];
    };

    expect(summary.counts.boilerplate).toBe(1);
    expect(summary.counts.business).toBe(3);
    expect(summary.clauses[1]?.category).toBe('boilerplate');
    // Reading a contract is a reading, not an edit.
    expect(patches).toEqual([]);
  });

  it('names the component a computing clause describes', async () => {
    const fake = createFakePi();
    const { handlers } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.annotateContractClauses), {
      text: '会员等级按累计成长值计算。',
    });
    const summary = result.details as {
      clauses: { component: { label: string; role: string } | null }[];
    };

    expect(summary.clauses[0]?.component).toEqual({
      label: '会员等级',
      role: 'calculator',
    });
  });

  it('reads a blueprint table into a draft summary', async () => {
    const fake = createFakePi();
    const { handlers } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.readServiceBlueprint), {
      table: `| 阶段 | 业务凭证 | 凭证类型 | 当事人 |
| :--- | :--- | :--- | :--- |
| 签约 | 服务合同 | contract | 甲方, 乙方 |
| 履约 | 支付申请 | request | 甲方财务 |
| 履约 | 支付确认 | confirmation | 乙方财务 |`,
      modelName: '服务采购',
    });
    const summary = result.details as {
      evidences: { kind: string }[];
      pairs: string[];
    };

    expect(summary.evidences.map((evidence) => evidence.kind)).toContain(
      'contract',
    );
    expect(summary.pairs).toHaveLength(1);
  });

  it('answers a blueprint it cannot read as an error, not an empty draft', async () => {
    const fake = createFakePi();
    const { handlers } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool(TOOL_NAMES.readServiceBlueprint), {
      table: 'just some prose',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('蓝图读不出来');
  });

  it('turns a calculation into a component plus its derivation', async () => {
    const fake = createFakePi();
    const { handlers, patches } = createHandlers();
    createEvidenceToolsExtension(handlers)(fake.pi);

    const result = await invoke(fake.tool('isolate_domain_calculator'), {
      host: {
        ref: 'request.payment',
        attribute: {
          name: 'service_fee',
          label: '服务费',
          meaning: '按协议费率派生的服务费',
          valueType: 'money',
        },
      },
      context: {
        id: 'context.fee-rules',
        name: 'Service Fees',
        label: '费率规则上下文',
      },
      calculator: {
        id: 'thing.fee-calculator',
        name: 'Service Fee Calculator',
        label: '服务费计算器',
        attributes: [
          {
            name: 'rate',
            label: '费率',
            meaning: '协议约定的服务费率',
            valueType: 'decimal',
          },
        ],
      },
      rule: {
        id: 'rule.service-fee',
        label: '服务费派生',
        description: '服务费 = 请求金额 × 费率',
        expression: 'host.requested_minor_units * calculator.rate',
        resultType: 'money',
      },
    });

    expect(result.isError).toBeUndefined();
    expect(patches[0]?.patches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          op: 'add',
          value: expect.objectContaining({ id: 'context.fee-rules' }),
        }),
        expect.objectContaining({
          op: 'add',
          value: expect.objectContaining({ id: 'thing.fee-calculator' }),
        }),
        expect.objectContaining({
          op: 'add',
          value: expect.objectContaining({ id: 'rule.service-fee' }),
        }),
      ]),
    );
  });
});
