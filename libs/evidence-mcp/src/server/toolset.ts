import {
  EntityRefSchema,
  resolveEntityInDraft,
  StoryReviewFocusSchema,
} from '@evidence/model-session';
import { matchBusinessArchetype } from '@evidence/model-core';
import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import {
  DomainIdSchema,
  EntityIdSchema,
  JsonPatchSchema,
} from '@evidence/schema';
import { canvasFocus, gapSlotKinds } from './canvasFocus.js';
import { createModelTools, MODEL_TOOL_NAMES } from './modelTools.js';

import type { EvidenceMcpAppClient } from '../types.js';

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
  screenshot: 'get_canvas_screenshot',
  stageGate: 'run_stage_gate',
  runSensors: 'run_sensors',
  getApiDiff: 'get_api_diff',
  modelingBootstrapContext: 'get_modeling_bootstrap_context',
  focusContext: 'get_focus_context',
  getCanvasFocusContext: 'get_canvas_focus_context',
  getEntityFocusContext: 'get_entity_focus_context',
  getRelationshipFocusContext: 'get_relationship_focus_context',
  getGapSlotContext: 'get_gap_slot_context',
  getStoryReviewContext: 'get_story_review_context',
  ...MODEL_TOOL_NAMES,
  apiTopology: 'get_api_topology',
  apiNetworkNextHops: 'get_api_network_next_hops',
  previewOpenApiContract: 'preview_openapi_contract',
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
const focusSchema = z
  .strictObject({
    mode: z
      .enum(['current', 'entities', 'relationship', 'gap_slot', 'story_review'])
      .optional(),
    nodeRefs: EntityRefSchema.array().min(1).optional(),
    edgeRef: DomainIdSchema.optional(),
    gapSlotFocus: gapSlotSchema.optional(),
    storyReviewFocus: StoryReviewFocusSchema.optional(),
  })
  .refine(({ mode, nodeRefs, edgeRef, gapSlotFocus, storyReviewFocus }) => {
    const supplied = [
      nodeRefs && 'entities',
      edgeRef && 'relationship',
      gapSlotFocus && 'gap_slot',
      storyReviewFocus && 'story_review',
    ].filter(Boolean);
    return (
      supplied.length <= 1 && (!mode || mode === (supplied[0] ?? 'current'))
    );
  }, 'Select one focus target and, if supplied, its matching mode.');

async function readFocus(
  client: EvidenceMcpAppClient,
  input: z.output<typeof focusSchema>,
) {
  const [state, { document }] = await Promise.all([
    client.getAppState(),
    client.getDomainModel({ includeRules: true }),
  ]);
  const resolve = (ref: string) => resolveEntityInDraft(document, ref).id;
  const { nodeRefs, edgeRef, gapSlotFocus, storyReviewFocus } = input;
  if (nodeRefs)
    return canvasFocus(
      document,
      { mode: 'entities', nodeRefs: nodeRefs.map(resolve) },
      state.whatIf,
    );
  if (edgeRef) return canvasFocus(document, { mode: 'relationship', edgeRef });
  if (gapSlotFocus)
    return canvasFocus(
      document,
      {
        mode: 'gap_slot',
        gapSlotFocus: {
          ...gapSlotFocus,
          entityId: resolve(gapSlotFocus.entityId),
        },
      },
      state.whatIf,
      state.storyReadiness,
    );
  if (storyReviewFocus)
    return canvasFocus(document, { mode: 'story_review', storyReviewFocus });
  return currentFocus(document, state);
}

function currentFocus(
  document: import('@evidence/schema').DomainModelDocument,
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

async function resolveReadRef(client: EvidenceMcpAppClient, ref: string) {
  if (EntityIdSchema.safeParse(ref).success) return ref;
  const { document } = await client.getDomainModel({
    includeRules: false,
    includeStories: false,
  });
  return resolveEntityInDraft(document, ref).id;
}

async function readSensorBlockers(client: EvidenceMcpAppClient) {
  const { value } = await client.readModelDiagnostics({
    method: 'run_sensors',
  });
  const report = z
    .object({
      issues: z.array(
        z.object({
          severity: z.string(),
          code: z.string(),
          message: z.string(),
          targetNodeId: z.string().optional(),
          contextRef: z.string().optional(),
        }),
      ),
    })
    .parse(value);
  const blockers = report.issues.filter(({ severity }) => severity === 'block');
  return {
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
      '一次读取当前画布与审阅上下文、模型对象和故事摘要，以及可选业务材料匹配。',
    inputSchema: z.strictObject({
      businessBrief: z.string().trim().min(1).optional(),
    }),
    annotations: READ_ONLY,
    run: async ({ businessBrief }) => {
      const [state, { document }, matches] = await Promise.all([
        client.getAppState(),
        client.getDomainModel({ includeRules: true }),
        Promise.resolve().then(
          () => businessBrief && matchBusinessArchetype(businessBrief),
        ),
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
          stories: [
            ...document.stories,
            ...(document.domainStories ?? []),
            ...document.readStories,
          ].map(({ id, title, type }) => ({ id, title, type })),
        },
        ...(matches && { matches }),
      });
    },
  }),
  defineTool({
    name: TOOL_NAMES.focusContext,
    title: '读取建模焦点',
    description:
      '无参读取当前选区、推演或审阅。可指定 nodeRefs、edgeRef、gapSlotFocus 或 storyReviewFocus 中的一项。',
    inputSchema: focusSchema,
    annotations: READ_ONLY,
    run: (input) => readFocus(client, input),
  }),
  defineTool({
    name: TOOL_NAMES.appState,
    title: '读取 Evidence 桌面端状态',
    description:
      '仅在不确定桌面端是否打开了正确项目，或需要查看 MCP 连接或传感器门禁状态时调用。读取当前选区上下文直接用 get_canvas_focus_context；模型体检直接用 scan_model_health。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.getAppState()),
  }),
  defineTool({
    name: TOOL_NAMES.domainModel,
    title: '读取领域模型 AST',
    description:
      '返回当前领域模型（实体、关系、规则、故事），可按上下文过滤。仅查找实体 UUID 时优先用 search_model_entities。',
    inputSchema: z
      .object({
        contextRef:
          EntityRefSchema.optional().describe('可选：只返回该上下文内的对象。'),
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
        targetNodeId: EntityRefSchema.optional().describe(
          '可选：目标对象 ID，缺省为当前选区或整个画布。',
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
    name: TOOL_NAMES.getCanvasFocusContext,
    title: '读取画布选区与桌面审阅',
    description: '无参读取当前选区、推演或本轮桌面审阅请求与故事批注。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => {
      const [
        { selection, whatIf, storyReviewFocus, reviewRequest },
        { document },
      ] = await Promise.all([
        client.getAppState(),
        client.getDomainModel({ includeRules: true }),
      ]);
      return canvasFocus(
        document,
        {
          mode: 'current',
          selection: selection ?? { kind: 'none' },
          storyReviewFocus,
          reviewRequest,
        },
        whatIf,
      );
    },
  }),
  defineTool({
    name: TOOL_NAMES.getEntityFocusContext,
    title: '读取指定实体的业务上下文',
    description:
      '按一个或多个节点 UUID 读取所属上下文、进出关系、字段来源、派生公式、边界角色能力及履约配对。',
    inputSchema: z.strictObject({ nodeRefs: EntityIdSchema.array().min(1) }),
    annotations: READ_ONLY,
    run: async ({ nodeRefs }) => {
      const [{ whatIf }, { document }] = await Promise.all([
        client.getAppState(),
        client.getDomainModel({ includeRules: true }),
      ]);
      return canvasFocus(document, { mode: 'entities', nodeRefs }, whatIf);
    },
  }),
  defineTool({
    name: TOOL_NAMES.getRelationshipFocusContext,
    title: '读取指定关系的业务上下文',
    description: '按关系 ID 读取两端实体、关系属性和可用算子。',
    inputSchema: z.strictObject({ edgeRef: DomainIdSchema }),
    annotations: READ_ONLY,
    run: async ({ edgeRef }) => {
      const { document } = await client.getDomainModel({ includeRules: true });
      return canvasFocus(document, { mode: 'relationship', edgeRef });
    },
  }),
  defineTool({
    name: TOOL_NAMES.getGapSlotContext,
    title: '读取单据缺口的业务上下文',
    description: '按工程视角的单据缺口读取原始步骤和候选算子。',
    inputSchema: z.strictObject({
      flowId: z.string().min(1).max(256),
      stepSequence: z.number().int().positive(),
      entityId: EntityIdSchema,
      kind: z.enum(gapSlotKinds),
    }),
    annotations: READ_ONLY,
    run: async (gapSlotFocus) => {
      const [{ whatIf, storyReadiness }, { document }] = await Promise.all([
        client.getAppState(),
        client.getDomainModel({ includeRules: true }),
      ]);
      return canvasFocus(
        document,
        { mode: 'gap_slot', gapSlotFocus },
        whatIf,
        storyReadiness,
      );
    },
  }),
  defineTool({
    name: TOOL_NAMES.getStoryReviewContext,
    title: '读取指定的故事批注上下文',
    description:
      '按故事或旅程读取显式提供的批注以及相关步骤、字段、规则、前后依赖和旁白。桌面已附带的批注请用无参 get_canvas_focus_context。',
    inputSchema: StoryReviewFocusSchema,
    annotations: READ_ONLY,
    run: async (storyReviewFocus) => {
      const { document } = await client.getDomainModel({ includeRules: true });
      return canvasFocus(document, { mode: 'story_review', storyReviewFocus });
    },
  }),
  defineTool({
    name: TOOL_NAMES.runSensors,
    title: '运行质量传感器',
    description:
      '运行一致性和关键数据传感器。检查全图时省略 scope 或传 null；检查指定范围时只传独立上下文的 UUID，不传凭证 ID。includeKeyDataDetails 为 true 时附带同一轮检查的待决项和派生明细。',
    inputSchema: z.strictObject({
      scope: EntityRefSchema.nullish(),
      includeKeyDataDetails: z.boolean().optional(),
    }),
    annotations: READ_ONLY,
    run: async ({ scope, ...input }) =>
      json(
        (
          await client.readModelDiagnostics({
            method: 'run_sensors',
            ...input,
            ...(scope == null
              ? {}
              : { scope: await resolveReadRef(client, scope) }),
          })
        ).value,
      ),
  }),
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
  ...createModelTools({
    loadDocument: async () =>
      (await client.getDomainModel({ includeRules: true })).document,
    commitOperator: (request) => client.commitOperator(request),
    readSensorBlockers: () => readSensorBlockers(client),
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
          text: result.isError
            ? result.text
            : JSON.stringify(result.value, null, 2),
          ...(result.isError ? { isError: true } : {}),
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
        routeId: z.string().min(1).optional(),
        roleRef: EntityRefSchema,
      })
      .strict(),
    annotations: READ_ONLY,
    run: async ({ roleRef, ...input }) =>
      json(
        await client.getApiNetworkNextHops({
          ...input,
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

For the first draft use get_modeling_bootstrap_context with the business brief. For a contract, call grow_contract, then grow_fulfillment, then upsert_stories. For a self-hosted domain, call grow_domain and upsert_stories with domain items. Use model-wide business keys or UUIDs for references, including between new objects in one call. Supply a key, English name and Chinese label at creation. Keep the first draft reviewable in one minute. Submit all objects for a stage together, including known attributes, their sources and supporting evidence. Follow inline sensorBlockers and make at most one batch of fixes based on established facts. Reserve full run_sensors and run_stage_gate checks for delivery or an explicit request.

A root contract takes effect at its own signed_at by default. The signed contract itself is the starting evidence; do not split signing into a request and a confirmation. Unless the material explicitly makes effectiveness conditional, do not ask which party initiates signing or what record proves the agreement took effect. Keep inquiries and negotiations in their channel, connect successive rounds, and sign only from a terminal proposal. Copy agreed terms by value. Pair each claim with the responsible parties and confirmed result. Record confirmed remedies through grow_fulfillment. For What-If branches use the supplied forkSource and actual trigger time. Keep pure service entries at the top level and use the domain subject when the channel is anchored. Use local roles in domain lifecycles. Use roleify_and_invert_dependency only for confirmed variation between real confirmations in different contracts.

Close the main fulfillment pairs and clarify who can require what from whom first. Address breach remedies and cross-contract collaboration next. Only then ask about individual timestamps, field sources or CEL. Ask directly about a selected field, and ask what record proves completion only if the evidence is missing and matters to a downstream dependency or a dispute. Treat automatic expiry or automatic termination without additional liability as terminal, without creating a new fulfillment request. Stop following the breach chain at legal remedies or litigation, or once the business confirms there is no further compensation.

Use get_focus_context without arguments for the current selection or review, or pass an explicit target. Review all supplied comments together. Use upsert_entities and upsert_relationships for graph changes and mutate_rules for CEL and counterexamples. Rehearsal edits use upsert_stories steps.upsert with only the selected IDs and changed asOf, values or narration. Use inspect_story for existing samples, evaluate_rule_or_scenario for rule or scenario analysis, and scan_model_health for a business health review. Use get_app_state when the open project or connection needs confirmation.

Use upsert_stories for the mainline and its journeys, concrete simulated values, timestamps, Chinese narration, assumptions and dispute playbacks. Reuse completed facts through prerequisites. Technical rejections are derived by acceptance. Resolve assumptions after an explicit user decision. Use upsert_dispute_playbacks for the requested field challenge and spawn_variation_story for the selected second example. After a first draft or mainline revision, summarize the business result in two or three sentences and end with two or three actionable business suggestions in a fenced story-suggestions block.

Only typed operators may write. These transactions support undo. Use get_api_topology, preview_openapi_contract or get_api_network_next_hops to inspect delivery; run exported acceptance cases on the backend with evidence test.`;
