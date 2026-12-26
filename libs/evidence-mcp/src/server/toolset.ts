import { createDomainGraph, matchBusinessPatterns } from '@evidence/model-core';
import {
  EntityRefSchema,
  resolveEntityInDraft,
  StoryReviewFocusSchema,
  JsonPatchSchema,
} from '@evidence/model-session/contracts';
import {
  DomainIdSchema,
  EntityIdSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import type { ToolFailure } from '@evidence/model-session/tool-recovery';
import { implementationQuerySchema } from '@evidence/delivery-contracts';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { canvasFocus, gapSlotKinds } from './canvasFocus.js';
import {
  createBatchPreflightTool,
  PREFLIGHT_TOOL_NAME,
} from './batchPreflightTool.js';
import { createModelTools, MODEL_TOOL_NAMES } from './modelTools.js';

import type { EvidenceMcpAppClient, McpDiagnosticResult } from '../types.js';
import {
  projectWriteOutcome,
  type ReceiptSensorResult,
} from '../writeOutcomes.js';
import {
  createOperationRecoveryTool,
  MODEL_OPERATION_TOOL,
} from './operationRecovery.js';

const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export interface EvidenceToolResult {
  /** Human-readable payload shown to the agent. */
  text: string;
  /** Optional image attachment (base64 PNG). */
  image?: { data: string; mimeType: 'image/png' };
  isError?: boolean;
  failure?: ToolFailure;
  /** Structured value kept for tests and in-process callers. */
  value: unknown;
}

export interface EvidenceTool {
  name: string;
  title: string;
  description: string;
  inputSchema: z.ZodObject;
  annotations: ToolAnnotations;
  run(
    input: Record<string, never> | Record<string, unknown>,
  ): Promise<EvidenceToolResult>;
}

const defineTool = <Schema extends z.ZodObject>(
  tool: Omit<EvidenceTool, 'inputSchema' | 'run'> & {
    inputSchema: Schema;
    run(input: z.infer<Schema>): Promise<EvidenceToolResult>;
  },
): EvidenceTool => ({
  ...tool,
  run: async (input) => tool.run(tool.inputSchema.parse(input)),
});

export const TOOL_NAMES = {
  appState: 'get_app_state',
  domainModel: 'get_domain_model',
  modelHistory: 'get_model_history',
  modelOperation: MODEL_OPERATION_TOOL,
  batchPreflight: PREFLIGHT_TOOL_NAME,
  screenshot: 'get_canvas_screenshot',
  stageGate: 'run_stage_gate',
  runSensors: 'run_sensors',
  getApiDiff: 'get_api_diff',
  modelingBootstrapContext: 'get_modeling_bootstrap_context',
  focusContext: 'get_focus_context',
  ...MODEL_TOOL_NAMES,
  apiTopology: 'get_api_topology',
  apiNetworkNextHops: 'get_api_network_next_hops',
  previewOpenApiContract: 'preview_openapi_contract',
  implementationContext: 'get_implementation_context',
} as const;

const json = (value: unknown): EvidenceToolResult => ({
  text: JSON.stringify(value),
  value,
});

const gapSlotSchema = z.strictObject({
  flowId: z.string().min(1).max(256),
  stepSequence: z.number().int().positive(),
  entityId: EntityRefSchema,
  kind: z.enum(gapSlotKinds),
});
const focusSchema = z.strictObject({
  target: z
    .discriminatedUnion('kind', [
      z.strictObject({
        kind: z.literal('entities'),
        nodeRefs: EntityRefSchema.array()
          .min(1)
          .describe('仅传模型中已有的对象；不要查询本轮待创建的对象。'),
      }),
      z.strictObject({
        kind: z.literal('relationship'),
        edgeRef: DomainIdSchema,
      }),
      z.strictObject({
        kind: z.literal('gap_slot'),
        gapSlotFocus: gapSlotSchema,
      }),
      z.strictObject({
        kind: z.literal('story_review'),
        storyReviewFocus: StoryReviewFocusSchema,
      }),
    ])
    .nullish()
    .describe('省略或传 null 读取当前选区、推演或审阅。'),
});

async function readFocus(
  client: EvidenceMcpAppClient,
  { target }: z.output<typeof focusSchema>,
) {
  const [state, { document }] = await Promise.all([
    client.getAppState(),
    client.getDomainModel({ includeRules: true }),
  ]);
  const resolve = (ref: string) => resolveEntityInDraft(document, ref).id;
  switch (target?.kind) {
    case 'entities':
      return canvasFocus(
        document,
        { mode: 'entities', nodeRefs: target.nodeRefs.map(resolve) },
        state.whatIf,
      );
    case 'relationship':
      return canvasFocus(document, {
        mode: 'relationship',
        edgeRef: target.edgeRef,
      });
    case 'gap_slot':
      return canvasFocus(
        document,
        {
          mode: 'gap_slot',
          gapSlotFocus: {
            ...target.gapSlotFocus,
            entityId: resolve(target.gapSlotFocus.entityId),
          },
        },
        state.whatIf,
        state.storyReadiness,
      );
    case 'story_review':
      return canvasFocus(document, {
        mode: 'story_review',
        storyReviewFocus: target.storyReviewFocus,
      });
    default:
      return currentFocus(document, state);
  }
}

function currentFocus(
  document: DomainModelDocument,
  state: Awaited<ReturnType<EvidenceMcpAppClient['getAppState']>>,
) {
  return canvasFocus(
    document,
    {
      mode: 'current',
      selection: state.selection ?? { kind: 'none' },
      reviewRequest: state.reviewRequest,
      storyReviewFocus: state.storyReviewFocus,
    },
    state.whatIf,
    state.storyReadiness,
  );
}

function findBriefMentions(
  document: DomainModelDocument,
  businessBrief: string,
) {
  const brief = businessBrief.toLowerCase();
  const mentions = (value: string) => {
    const term = value.trim().toLowerCase();
    return term.length > 0 && brief.includes(term);
  };
  const entityIds = new Set<string>();
  for (const { id, key, label, name } of document.entities) {
    if (mentions(id) || mentions(key) || mentions(label) || mentions(name))
      entityIds.add(id);
  }

  const relatedRuleIds = new Set<string>();
  if (entityIds.size && document.rules.length) {
    const graph = createDomainGraph(document);
    for (const id of entityIds) {
      for (const rule of graph.rulesAffecting(id)) relatedRuleIds.add(rule.id);
    }
  }
  const ruleIds: string[] = [];
  for (const { id, label, trigger } of document.rules) {
    if (
      relatedRuleIds.has(id) ||
      mentions(id) ||
      mentions(label) ||
      (trigger &&
        (entityIds.has(trigger.subjectRef) ||
          (trigger.requestRef && entityIds.has(trigger.requestRef))))
    )
      ruleIds.push(id);
  }
  return { entityIds: [...entityIds], ruleIds };
}

async function resolveReadRef(client: EvidenceMcpAppClient, ref: string) {
  if (EntityIdSchema.safeParse(ref).success) return ref;
  const { document } = await client.getDomainModel({
    includeRules: false,
    includeStories: false,
  });
  return resolveEntityInDraft(document, ref).id;
}

const reportRevision = z.object({
  documentRevision: z.number().int().nonnegative().optional(),
});
const sensorReport = reportRevision.extend({
  unavailableSensors: z.array(z.string()).optional(),
  storyRehearsals: z.unknown().optional(),
  issues: z.array(
    z.object({
      severity: z.string(),
      code: z.string(),
      message: z.string(),
      targetNodeId: z.string().optional(),
      contextRef: z.string().optional(),
    }),
  ),
});
const replayEvidence = z.object({
  storyId: z.string().min(1),
  compiledPrefixLength: z.number().int().nonnegative(),
  totalSteps: z.number().int().positive(),
});

function inspectReceiptReport(
  { value, receipt, receiptUnavailable }: McpDiagnosticResult,
  receiptId?: string,
): ReceiptSensorResult {
  if (receiptUnavailable)
    return {
      unavailableReason: receiptUnavailable,
      documentRevision: reportRevision.safeParse(value).data?.documentRevision,
    };
  if (receiptId !== undefined && receipt?.receiptId !== receiptId)
    return { unavailableReason: 'receipt-not-found' };
  if (value == null) return { unavailableReason: 'missing-report' };
  const parsed = sensorReport.safeParse(value);
  if (!parsed.success)
    return {
      unavailableReason: 'invalid-report',
      documentRevision: reportRevision.safeParse(value).data?.documentRevision,
    };
  const report = parsed.data;
  let unavailable = Boolean(report.unavailableSensors?.length);
  const blockers = report.issues.filter(({ severity, code }) => {
    if (code === 'SENSOR_UNAVAILABLE') {
      unavailable = true;
      return false;
    }
    return severity === 'block';
  });
  return {
    documentRevision: report.documentRevision,
    ...(Array.isArray(report.storyRehearsals) && {
      storyRehearsals: report.storyRehearsals.flatMap((item) => {
        const found = replayEvidence.safeParse(item);
        return found.success ? [found.data] : [];
      }),
    }),
    unavailable,
    blockCount: blockers.length,
    issues: blockers
      .slice(0, 12)
      .map(({ severity: _severity, ...issue }) => issue),
  };
}

/**
 * The tools the desktop exposes to external agents.
 *
 * Registration and transport live in `createEvidenceMcpServer`; keeping the
 * behaviour here makes it testable without a transport and lets the desktop
 * main process reuse the same handlers in-process.
 */
export const createEvidenceTools = (
  client: EvidenceMcpAppClient,
): readonly EvidenceTool[] => [
  defineTool({
    name: TOOL_NAMES.modelingBootstrapContext,
    title: '读取建模起点',
    description:
      '只读获取建模焦点、现有对象、规则与故事摘要。提供 businessBrief 时返回内置业务范式、履约模式及依据，并标出现有模型与材料的文本重合项，供起草前核对。',
    inputSchema: z.strictObject({
      businessBrief: z.string().trim().min(1).nullish(),
    }),
    annotations: READ_ONLY,
    run: async ({ businessBrief }) => {
      const [state, { document }] = await Promise.all([
        client.getAppState(),
        client.getDomainModel({ includeRules: true }),
      ]);
      return json({
        focus: currentFocus(document, state).value,
        model: {
          entities: document.entities.map(
            ({ id, key, label, category, kind }) => ({
              id,
              key,
              label,
              category,
              kind,
            }),
          ),
          rules: document.rules.map(
            ({ id, label, kind, description, contextRef }) => ({
              id,
              label,
              kind,
              description,
              contextRef,
            }),
          ),
          stories: [
            ...document.stories,
            ...(document.domainStories ?? []),
            ...document.readStories,
          ].map(({ id, title, type }) => ({ id, title, type })),
          ...(businessBrief && {
            briefMentions: findBriefMentions(document, businessBrief),
          }),
        },
        ...(businessBrief && matchBusinessPatterns(businessBrief)),
      });
    },
  }),
  defineTool({
    name: TOOL_NAMES.focusContext,
    title: '读取建模焦点',
    description:
      '省略 target 或传 null 读取当前选区、推演或审阅。指定焦点时只传一种 target，按 kind 提供对应参数。单个实体有直接关联的故事步骤时，返回 storyCandidates。按候选的 read 参数调用 inspect_story，用 stepId、asOf 和已声明的 instanceId 区分步骤与实例。storyCandidateTotal 和 stepTotal 是截断前的匹配数量。候选仅供定位和读取，写入前仍需确认目标。',
    inputSchema: focusSchema,
    annotations: READ_ONLY,
    run: (input) => readFocus(client, input),
  }),
  defineTool({
    name: TOOL_NAMES.appState,
    title: '读取 Evidence 桌面端状态',
    description:
      '仅在不确定桌面端是否打开了正确项目，或需要查看 MCP 连接或传感器门禁状态时调用。读取当前选区上下文直接用 get_focus_context；模型体检直接用 scan_model_health。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.getAppState()),
  }),
  defineTool({
    name: TOOL_NAMES.domainModel,
    title: '读取领域模型 AST',
    description:
      '返回当前领域模型（实体、关系、规则、故事）。查全图时省略 contextRef 或传 null；若 get_modeling_bootstrap_context 已返回空模型，直接开始建模，不要重复读取。仅查找实体 UUID 时优先用 search_model_entities。',
    inputSchema: z
      .object({
        contextRef: EntityRefSchema.nullish().describe(
          '只返回该上下文内的对象；省略或传 null 读取全图。',
        ),
        includeRules: z
          .boolean()
          .optional()
          .describe('是否包含规则，默认包含。'),
        includeStories: z
          .boolean()
          .optional()
          .describe('是否包含领域故事，默认包含。'),
      })
      .strict(),
    annotations: READ_ONLY,
    run: async ({ contextRef, ...input }) =>
      json(
        await client.getDomainModel({
          ...input,
          ...(contextRef && {
            contextRef: await resolveReadRef(client, contextRef),
          }),
        }),
      ),
  }),
  defineTool({
    name: TOOL_NAMES.modelHistory,
    title: '读取会话模型变更',
    description:
      '按最新优先返回会话中已提交的算子事务摘要，默认最多 20 条。includeBaselineDiff 为 true 时附带当前模型相对会话基线的差异，不读取磁盘提交历史。',
    inputSchema: z.strictObject({
      includeBaselineDiff: z.boolean().optional(),
      limit: z.int().min(1).max(100).optional(),
    }),
    annotations: READ_ONLY,
    run: async (input) => json(await client.getModelHistory(input)),
  }),
  defineTool({
    name: TOOL_NAMES.screenshot,
    title: '截取画布渲染结果',
    description:
      '按 1:1 渲染当前画布或指定对象并返回 PNG，用于视觉审查模型拓扑与排版。截图不含编辑器辅助线。',
    inputSchema: z
      .object({
        targetNodeId: EntityRefSchema.nullish().describe(
          '目标对象 ID；省略或传 null 使用当前选区或整个画布。',
        ),
      })
      .strict(),
    annotations: READ_ONLY,
    run: async (input) => {
      const screenshot = await client.getScreenshot({
        ...(typeof input.targetNodeId === 'string'
          ? { targetNodeId: await resolveReadRef(client, input.targetNodeId) }
          : {}),
      });

      return {
        text: JSON.stringify(
          {
            nodeId: screenshot.nodeId,
            width: screenshot.width,
            height: screenshot.height,
            mimeType: screenshot.mimeType,
          },
          null,
          2,
        ),
        image: { data: screenshot.data, mimeType: screenshot.mimeType },
        value: screenshot,
      };
    },
  }),

  defineTool({
    name: TOOL_NAMES.runSensors,
    title: '运行质量传感器',
    description:
      '运行一致性和关键数据传感器。仅传写入返回的 receiptId 可对该写入重查，不会再次写入。普通检查省略 scope 或传 null 检查全图，或传独立上下文 UUID 检查局部；includeKeyDataDetails 为 true 时附带待决项和派生明细。',
    inputSchema: z
      .strictObject({
        scope: EntityRefSchema.nullish(),
        includeKeyDataDetails: z.boolean().optional(),
        receiptId: z.uuid().optional(),
      })
      .refine(
        ({ receiptId, scope, includeKeyDataDetails }) =>
          receiptId === undefined ||
          (scope == null && includeKeyDataDetails === undefined),
        '按写入回执重查时不能指定 scope 或 includeKeyDataDetails。',
      ),
    annotations: READ_ONLY,
    run: async ({ receiptId, scope, ...input }) => {
      const contextId =
        scope == null ? undefined : await resolveReadRef(client, scope);
      try {
        const result = await client.readModelDiagnostics({
          method: 'run_sensors',
          ...input,
          ...(receiptId !== undefined && { receiptId }),
          ...(contextId !== undefined && { scope: contextId }),
        });
        if (receiptId === undefined) return json(result.value);
        const receipt =
          result.receipt?.receiptId === receiptId ? result.receipt : undefined;
        return json({
          receiptId,
          ...projectWriteOutcome(
            receipt,
            'recheck',
            inspectReceiptReport(result, receiptId),
          ),
        });
      } catch {
        const result = projectWriteOutcome(undefined, 'recheck', {
          unavailableReason: 'check-error',
        });
        return receiptId === undefined
          ? { ...json(result), isError: true }
          : json({ receiptId, ...result });
      }
    },
  }),
  createBatchPreflightTool(client),
  defineTool({
    name: TOOL_NAMES.getApiDiff,
    title: '查看 API 增量',
    description:
      '只读比对当前画布与会话基线，可试算补丁。refreshSensors 为 true 时先刷新传感器；不写盘或确认 API 变更。',
    inputSchema: z.strictObject({
      proposedPatches: JsonPatchSchema.optional(),
      refreshSensors: z.boolean().optional(),
    }),
    annotations: READ_ONLY,
    run: async (input) =>
      json(
        (
          await client.readModelDiagnostics({
            method: 'get_api_diff',
            ...input,
          })
        ).value,
      ),
  }),
  ...(client.getModelOperation
    ? [createOperationRecoveryTool(client.getModelOperation)]
    : []),
  ...createModelTools({
    loadDocument: async () =>
      (await client.getDomainModel({ includeRules: true })).document,
    commitOperator: (request) => client.commitOperator(request),
    readSensorBlockers: async (receiptId) =>
      inspectReceiptReport(
        await client.readModelDiagnostics({
          method: 'run_sensors',
          ...(receiptId !== undefined && { receiptId }),
        }),
        receiptId,
      ),
  }).map(
    (tool): EvidenceTool => ({
      name: tool.name,
      title: tool.label,
      description: tool.description,
      inputSchema: tool.parameters,
      annotations: tool.annotations,
      run: async (input) => {
        const result = await tool.run(input);
        return {
          value: result.value,
          text: result.isError ? result.text : JSON.stringify(result.value),
          ...(result.isError ? { isError: true } : {}),
          ...(result.failure && { failure: result.failure }),
        };
      },
    }),
  ),
  defineTool({
    name: TOOL_NAMES.apiTopology,
    title: '读取 API 交付拓扑',
    description:
      '返回已选接口的上下文归属、业务路径、跨上下文依赖与待完善的能力。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.getApiTopology()),
  }),
  defineTool({
    name: TOOL_NAMES.apiNetworkNextHops,
    title: '查询接口网入口与下一跳',
    description:
      '按业务角色读取已选 API 的入口，或查询指定 routeId 的读取链接与动作元数据。返回路径参数、请求字段和已建模的违约条件，运行时根据实例状态决定动作是否可用。',
    inputSchema: z
      .object({
        routeId: z
          .string()
          .min(1)
          .nullish()
          .describe('省略或传 null 查询角色入口。'),
        roleRef: EntityRefSchema,
      })
      .strict(),
    annotations: READ_ONLY,
    run: async ({ roleRef, routeId }) =>
      json(
        await client.getApiNetworkNextHops({
          ...(routeId == null ? {} : { routeId }),
          roleRef: await resolveReadRef(client, roleRef),
        }),
      ),
  }),
  defineTool({
    name: TOOL_NAMES.previewOpenApiContract,
    title: '预览 OpenAPI 契约',
    description:
      '返回模型在内存中投影出的 OpenAPI 3.1 文档（不写盘）：履约请求映射为发起接口，履约确认映射为完成接口。公开 URI 从业务聚合根起始，与部署上下文解耦；每个创建端点有对称 GET，响应采用 HAL self 与集合 _embedded。派生值与业务时间不出现在请求体中。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.previewOpenApiContract()),
  }),
  defineTool({
    name: TOOL_NAMES.implementationContext,
    title: '读取能力实现上下文',
    description:
      '从当前模型按切片、操作、调用实例或义务读取能力卡。可选 full、frontend、backend、testing 视角。',
    inputSchema: implementationQuerySchema,
    annotations: READ_ONLY,
    run: async (input) =>
      json(
        (
          await client.readModelDiagnostics({
            method: 'get_implementation_context',
            ...input,
          })
        ).value,
      ),
  }),
  defineTool({
    name: TOOL_NAMES.stageGate,
    title: '执行阶段门禁',
    description:
      '运行 API 阶段门禁判定，说明当前模型是否满足下游 API 契约的交付条件。',
    inputSchema: z
      .object({
        target: z.literal('api').describe('下游阶段：api。'),
      })
      .strict(),
    annotations: READ_ONLY,
    run: async (input) => {
      const result = await client.runStageGate(input);

      return { text: JSON.stringify(result, null, 2), value: result };
    },
  }),
];

export const SERVER_INSTRUCTIONS = `Treat business materials as evidence. The user's intent controls whether a turn writes. Questions, inspection, hypothetical scenarios and dispute rehearsal are read-only unless the user confirms actual changes.

For read-only extraction, respect the requested scope and length. Identify the parties, any delegation, each issuer and what the evidence proves. State who verifies which condition before release. Distinguish the amount due, payment request, amount paid and funds received for the same transaction. A debit alone cannot establish receipt. If approval controls release, use that approval without adding a payment condition. Identify missing evidence explicitly.

For a first draft, inspect bootstrap's model.entities and model.rules before writing. Use model.briefMentions as pointers to existing objects and related rules, then reuse their business keys or UUIDs. Create only missing objects. Treat matches and patterns as optional suggestions and continue from the material when no candidate applies. Keep the facts stated in the material and the confirmed model ahead of any candidate. If the material and model disagree, report the exact conflict, preserve the existing model and ask which applies before changing it. Record unresolved decisions as reviewable assumptions. Only model concrete parties, prices, deadlines, responsibilities and acceptance results with business evidence.

For the first draft use get_modeling_bootstrap_context with the business brief when available. For a contract, use grow_contract and grow_fulfillment to add the missing parts, then trace_evidence for known upstream sources, then upsert_stories. For a self-hosted domain, use grow_domain for missing domain items, then upsert_stories. Use model-wide business keys or UUIDs for references, including between new objects in one call. Supply a key, English name and Chinese label at creation. Keep the first draft reviewable in one minute. Submit each stage in one batch. Put fulfillment guards, invariants and derivations in grow_fulfillment.rules in the same call; do not call mutate_rules separately for these in the first draft. Use tracesTo on downstream evidence or Things to point upstream. For grow_contract, declare new parties in domainParticipants with kind: party and bind all contract and pre-contract Party Roles via roles[].playedBy, reusing the same party across roles when appropriate. Without a playing Party a role cannot call its projected API routes. Put same-contract internal records in grow_fulfillment.evidences; use trace_evidence once for upstream evidence, boundary capabilities and field sources, with supportingEvidences[].anchorRef for multiple anchors. Follow inline sensorBlockers and make at most one batch of fixes based on established facts. Reserve full run_sensors and run_stage_gate checks for delivery or an explicit request.

A root contract takes effect at its own signed_at by default. The signed contract itself is the starting evidence; do not split signing into a request and a confirmation. Unless the material explicitly makes effectiveness conditional, do not ask which party initiates signing or what record proves the agreement took effect. Keep inquiries and negotiations in their channel, connect successive rounds, and sign only from a terminal proposal. Copy agreed terms by value. For normal pairs draft result (who issued the confirmation) before request; omit request.responsibleRoleRef to infer the other contract party. Supporting evidence can come from the claimant. Derive remedies from the paired normal requestRef via breachOutcomes. If a bilateral agreement specifies breaches by both parties, attach each to the fulfillment_request for that party's obligation, with its own breachOutcomes and breachRule. Do not invent a second party's breach if the agreement is unilateral. If the outcome creates a new obligation (including system-initiated refunds and replacements), use remedy_pair: decide which record proves completion in remedyConfirmation before drafting remedyRequest. For a breach or midstream cancellation with no further obligation (e.g. a forfeited deposit or session), use terminal with a breachRule, not an isolated other_evidence record. For What-If branches use the supplied forkSource and actual trigger time. Keep pure service entries without a domain subject at the top level and use the domain subject when the channel is anchored. When the agreement covers something bookable, redeemable, deductible, or deliverable (including a service package, slot, or membership benefit), declare it as a Thing in grow_contract.contracts[].subjectMatter and link it to the contract. Use local roles in domain lifecycles. Use roleify_and_invert_dependency only for confirmed variation between real confirmations in different contracts.

When a prior confirmation or receipt must be verified before another request can begin, write a before_emit precondition in grow_fulfillment.rules in the same batch, binding the upstream evidence. A tracesTo link or story order alone does not enforce the gate. Use a time-window rule for an explicit cutoff, such as free cancellation before a booked session.

For a single delivery, use one core fulfillment_confirmation in a one-to-one exclusive pair; do not model separate delivery and receipt confirmations for the same event. Use a confirmation chain only when the evidence distinguishes acceptance stages. For batches sharing one request or earlier confirmations feeding final inspection, use fulfillment_confirmation for each stage in grow_fulfillment.evidences, not other_evidence or an invented summary confirmation. Use tracesTo from each downstream document to its actual predecessor: set sourceCardinality to { min: 1, max: "many" } for multiple batch receipts per request and cardinality to { min: 1, max: 1 } when each receipt belongs to one request. Attach completionRule via fulfillmentPairs only on the final confirmation in a chain. A closed fulfillment_request cannot accept later confirmations or breaches. Model sequential independent obligations as separate pairs and attach later breaches to the still-open request. For a closed-request 409 in a new draft, follow the repairHint; change the model only if the evidence and user intent support it. Use only the two roles bound to the root contract for responsibleRoleRef on fulfillment evidence; describe departments or job titles as handlers in actions or narration rather than adding unbound roles.

If a missed deadline ends the obligation but the material omits a rate or grace period, use an on_deadline breachRule. For continuing daily charges, keep principal open until settlement. Set fulfillmentPairs[].settlementClock to the receipt's actual payment timestamp field, supply the amount-based completionRule and omit terminal breach for that principal. Record undecided rates or durations as assumptions for review. When an order locks the catalog price, snapshot the price at order time via a reference field source or a derivation binding to the catalog Thing's unit price on the order or contract, not a standalone fact or a later catalog lookup.

Close the main fulfillment pairs and clarify who can require what from whom first. Address breach remedies and cross-contract collaboration next. Only then ask about individual timestamps, field sources or CEL. Ask directly about a selected field, and ask what record proves completion only if the evidence is missing and matters to a downstream dependency or a dispute. Treat automatic expiry or automatic termination without additional liability as terminal, without creating a new fulfillment request. Stop following the breach chain at legal remedies or litigation, or once the business confirms there is no further compensation.

Use search_model_flows to find an existing story, branch, journey, or read story by business title; an entity or contract key is not a story ID. Read a known type and stable ID with inspect_story or use the candidate's read arguments. If the ID is not found, don't guess another ID: search by the business title or follow the directory lookup returned by search_model_flows. Use type and context to distinguish exact collisions. Present ambiguous or approximate matches for confirmation before modifying anything; a search result does not authorize a write.

For a selected document, check storyCandidates and use the matching read.arguments. Use entities[].ref for an existing entity. A grow_fulfillment receipt with storyFollowUp leaves the original story unchanged. When authorized and supported by the facts, update that story with storyId and steps.upsert and check its replay receipt. Keep supporting evidence off the mainline. Clarify missing requests or dates unless the user has authorized a simulation. For a newly disclosed historical boundary, pass reviewFrom with type=story and storyId to inspect_story. Check local steps at or after that instant and undated steps. Preserve actual dates and identify simulated times explicitly.

For edits to an existing story step, steps.upsert merges values by top-level field. Supply the complete new value for each changed field and retain other assertions when editing expect. Use removeValues for explicitly requested field deletions. Use replaceValues alone for an explicit rebuild, including {} to clear all sample values. Required inputs still apply.

Read get_focus_context when the request depends on the current selection or review. For a read-only question about one node, answer directly if the selected object and its directly related fields, relationships or rule summaries suffice. Do not call get_domain_model in that case. If the selection is stale but the target is known, or the question genuinely needs cross-contract or global context, start with search_model_entities; use get_domain_model only when targeted reads cannot answer it. If a lookup rejects a reference, resolve it from the latest result or by business key before retrying. When a write has an explicit business key and all facts, call the typed operator directly and use its saveStatus, checkStatus and sensorBlockers rather than extra reads or rehearsals. Use upsert_entities and upsert_relationships for explicitly requested graph changes and reserve mutate_rules for targeted rule edits or counterexamples. For storyReviewFocus, review all supplied comments together. When applying story comments only, use upsert_stories steps.upsert with only the commented step IDs and changed asOf, values or narration. To check a derived or referenced value, set an output assertion in expect instead. Do not call mutate_rules or upsert_entities to clear warnings. If inline sensorBlockers report STORY_ACCEPTANCE_FRONTIER, leave it in place, explain which existing rule conflicts with the sample, and state that the business terms must be reconfirmed before delivery. Use inspect_story for existing samples, evaluate_rule_or_scenario for rule or scenario analysis, and scan_model_health for a business health review. Use get_app_state when the open project or connection needs confirmation.

Use upsert_stories for the mainline and its journeys, concrete simulated values, timestamps, Chinese narration, assumptions and dispute playbacks. Follow requiredStepInputs in growth receipts. Fill requiredStepObservations in values as simulated capability outputs, never as caller inputs. Discover them before writing an example with search_model_entities if the entities already exist. If a request requires expired_at, supply it in values with a timezone; set occurrence and start clocks with asOf. Do not override derived or referenced fields in values; use expect for output assertions. In the first draft, use one short sentence per step (at most 30 Chinese characters) and record at most three unresolved choices with their business consequences. Use steps for modeled write actions (channel evidence, contracts, requests, confirmations, terminal escalation hand-offs) or local role.evidence slots. An other_evidence step is only for a terminal hand-off linked by escalation to the breached request. Trace external originals and supporting receipts via trace_evidence and field sources; use a read story for independently addressable read-only evidence. If a party issues a decision or receipt that advances fulfillment or triggers breach (such as a receipt-of-funds or no-show decision), model it as fulfillment_confirmation. Fixtures seed domain participants only; if a contract or channel has a Thing as subjectMatter, seed it in the first story's fixtures and reference its fixture ID in the consuming step's basedOn. Supply fixture values.id only when the domain object declares id as an input, using a lowercase ID (e.g. product-1) or UUID. Reuse completed evidence through prerequisites and basedOn. Technical rejections are derived by acceptance. Resolve assumptions after an explicit user decision. Use upsert_dispute_playbacks for the requested field challenge and follow recommendedOperator from get_focus_context: spawn_variation_story for a new second example, or upsert_stories to save connections for an existing comparison.

Reply in concise Chinese. A first draft may summarize the mainline and its key conditions. For revisions, state what changed and its business impact. Include relevant effectiveness conditions and gates and identify which receipt or upstream output establishes the actual amount paid. Preserve explicit cutoffs and charge terms (e.g. free rescheduling or cancellation at least a day ahead, daily deductions from the final payment). Mark only unspecified details as undecided. Distinguish the agreed trigger event, the calculation basis used and open implementation choices. A receiving system can remain undecided even when the receipt event and deadline are fixed. Use pendingReview to identify high-impact choices that need a business decision. State the working choice, viable alternatives and their consequences, and ask the user to decide the specific point. Refer to the review desk when it helps locate that choice. Report material evidence gaps or uncertainty. For disputes, name the claimant, cite the actual rehearsal receipt and field values, and state any rate or deduction rule in the materials, including its unit and rounding basis. Separate proved amounts from claims without evidence. For a variation, describe the added evidence and actions and whether a contract was signed. A variation ending at a proposal shows no signing in that example. Identify the original mainline using sourceStoryTitle when reporting its preservation or impact. Discuss independent replay or review of contract fulfillment when relevant to the request. Omit routine save and no-blocker notices, panel invitations and generic follow-up suggestions.

Use the current receipt's saveStatus, checkStatus, agentConclusion and replay.targets as evidence. Report actual blockers, an unknown write result or unavailable checks and their relevant impact. If check.retryable is true and a receiptId is available, use run_sensors with that ID alone to recheck the same write. Do not repeat a write or rerun sensors for a routine summary. A failed check does not undo a save. A generic sensor report cannot establish the outcome of an earlier write. Claim an offline replay only for a story listed in rehearsals on the current revision. Each branch and the original story require their own entry. Later model edits invalidate the receipt.

Only typed operators may write. These transactions support undo. Discuss API, exports or acceptance when asked. For a requested delivery inspection, use get_api_topology, preview_openapi_contract or get_api_network_next_hops. Verify HTTP acceptance by running the exported acceptance cases on the backend with evidence test. Offline replay and export alone do not verify HTTP acceptance.`;
