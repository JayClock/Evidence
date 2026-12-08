import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import {
  DomainIdSchema,
  EntityIdSchema,
  JsonPatchSchema,
} from '@evidence-poc/evidence-schema';
import {
  annotateContractClauses,
  domainNounOf,
  parseBlueprint,
} from '@evidence-poc/evidence-ingestion';
import { canvasFocus } from './canvasFocus.js';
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
  selectedEntity: 'get_selected_entity',
  keyDataAudit: 'get_key_data_audit',
  screenshot: 'get_canvas_screenshot',
  stageGate: 'run_stage_gate',
  runSensors: 'run_sensors',
  getApiDiff: 'get_api_diff',
  syncApiProjection: 'sync_api_projection',
  getCanvasFocusContext: 'get_canvas_focus_context',
  annotateContractClauses: 'annotate_contract_clauses',
  parseServiceBlueprint: 'parse_service_blueprint',
  ...MODEL_TOOL_NAMES,
  contextTopology: 'read_context_topology',
  apiNetworkNextHops: 'get_api_network_next_hops',
  openApiContract: 'export_openapi_contract',
} as const;

const json = (value: unknown): EvidenceToolResult => ({
  text: JSON.stringify(value),
  value,
});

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
      '返回当前 .evidence/model 的完整领域模型（实体、关系、规则），可按上下文过滤。读取用于分析，不要据此直接改写文件。',
    inputSchema: z
      .object({
        contextRef:
          EntityIdSchema.optional().describe('可选：只返回该上下文内的对象。'),
        includeRules: z
          .boolean()
          .optional()
          .describe('是否包含规则，默认包含。'),
      })
      .strict(),
    annotations: READ_ONLY,
    run: async (input) =>
      json(
        await client.getDomainModel({
          ...(typeof input.contextRef === 'string'
            ? { contextRef: input.contextRef }
            : {}),
          ...(typeof input.includeRules === 'boolean'
            ? { includeRules: input.includeRules }
            : {}),
        }),
      ),
  }),
  defineTool({
    name: TOOL_NAMES.selectedEntity,
    title: '读取画布选中的业务对象',
    description:
      '返回选中对象的完整定义、所属上下文、进出关系、派生规则与成对履约结构。边界角色还会返回消费其输出的凭证 UUID、字段与操作名，可直接用于来源绑定。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.getSelectedEntity()),
  }),
  defineTool({
    name: TOOL_NAMES.keyDataAudit,
    title: '读取关键数据台账',
    description:
      '返回关键数据台账：哪些金额、期限、数量与时间差仍缺少提供方或派生规则。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.getKeyDataAudit()),
  }),
  defineTool({
    name: TOOL_NAMES.screenshot,
    title: '截取画布渲染结果',
    description:
      '按 1:1 渲染当前画布或指定对象并返回 PNG，用于视觉审查模型拓扑与排版。截图不含编辑器辅助线。',
    inputSchema: z
      .object({
        targetNodeId: EntityIdSchema.optional().describe(
          '可选：目标对象 ID，缺省为当前选区或整个画布。',
        ),
      })
      .strict(),
    annotations: READ_ONLY,
    run: async (input) => {
      const screenshot = await client.getScreenshot({
        ...(typeof input.targetNodeId === 'string'
          ? { targetNodeId: input.targetNodeId }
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
    title: '读取画布选区的业务上下文',
    description:
      '读取本轮选区的业务上下文、关系和候选算子。读取当前选区时传 {}，也可将 nodeRefs 和 edgeRef 均设为 null。指定节点时只传 nodeRefs: [UUID]，将 edgeRef 省略或设为 null；指定关系时只传 edgeRef，将 nodeRefs 省略或设为 null。选中边界角色可查看操作契约及字段绑定，选中凭证可查看字段来源及派生公式。',
    inputSchema: z
      .object({
        nodeRefs: EntityIdSchema.array()
          .min(1)
          .nullish()
          .describe('节点 UUID，读取关系或当前选区时省略或传 null。'),
        edgeRef: DomainIdSchema.nullish().describe(
          '关系 ID，读取节点或当前选区时省略或传 null。',
        ),
      })
      .strict(),
    annotations: READ_ONLY,
    run: async (input) => {
      if (input.nodeRefs && input.edgeRef)
        throw new Error('请指定节点集合或一条关系。');
      const [{ selection, whatIf }, { document }] = await Promise.all([
        client.getAppState(),
        client.getDomainModel({ includeRules: true }),
      ]);
      return canvasFocus(
        document,
        selection ?? { kind: 'none' },
        {
          nodeRefs: input.nodeRefs ?? undefined,
          edgeRef: input.edgeRef ?? undefined,
        },
        whatIf,
      );
    },
  }),
  defineTool({
    name: TOOL_NAMES.runSensors,
    title: '运行质量传感器',
    description:
      '运行一致性和关键数据传感器，返回阻塞与警告项。提交模型修改后用它核对结果。',
    inputSchema: z.object({ scope: EntityIdSchema.optional() }).strict(),
    annotations: READ_ONLY,
    run: async (input) =>
      json(
        (await client.readModelDiagnostics({ method: 'run_sensors', ...input }))
          .value,
      ),
  }),
  defineTool({
    name: TOOL_NAMES.getApiDiff,
    title: '查看 API 增量',
    description: '只读比对当前画布与会话基线，可试算补丁。',
    inputSchema: z
      .object({ proposedPatches: JsonPatchSchema.optional() })
      .strict(),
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
  defineTool({
    name: TOOL_NAMES.syncApiProjection,
    title: '刷新 API 草稿',
    description: '重新投影当前模型，刷新报告，不写盘或确认 API 变更。',
    inputSchema: z.object({ rationale: z.string().min(1) }).strict(),
    annotations: READ_ONLY,
    run: async () =>
      json(
        (await client.readModelDiagnostics({ method: 'sync_api_projection' }))
          .value,
      ),
  }),
  defineTool({
    name: TOOL_NAMES.annotateContractClauses,
    title: '读一份协议的条款分类',
    description:
      '把协议原文分为业务逻辑、领域逻辑和纯法务条款，并标出可供后续编写派生规则的计算条款。',
    inputSchema: z.object({ text: z.string().min(1) }).strict(),
    annotations: READ_ONLY,
    run: async (params) => {
      const { clauses, issues } = annotateContractClauses(params.text);
      const summary = {
        counts: {
          business: clauses.filter((clause) => clause.category === 'business')
            .length,
          domain: clauses.filter((clause) => clause.category === 'domain')
            .length,
          boilerplate: clauses.filter(
            (clause) => clause.category === 'boilerplate',
          ).length,
        },
        clauses: clauses.map((clause) => ({
          index: clause.index,
          category: clause.category,
          computesValue: clause.computesValue,
          reason: clause.reason,
          text: clause.text,
          computation: clause.computesValue
            ? (domainNounOf(clause.text) ?? null)
            : null,
        })),
        issues,
      };

      return json(summary);
    },
  }),

  defineTool({
    name: TOOL_NAMES.parseServiceBlueprint,
    title: '读一张服务蓝图',
    description:
      '把「阶段 / 活动 / 凭证 / 当事人 / 标的物」的服务蓝图表格读成履约草稿，返回凭证、成对履约与缺口。没有合同可读时，用它把业务流程转成模型骨架。',
    inputSchema: z
      .object({ table: z.string().min(1), modelName: z.string().optional() })
      .strict(),
    annotations: READ_ONLY,
    run: async (params) => {
      const parsed = parseBlueprint(params.table, {
        ...(params.modelName === undefined
          ? {}
          : { modelName: params.modelName }),
        format: 'auto',
      });

      if (!parsed.success) {
        const failure = {
          contexts: [],
          evidences: [],
          pairs: [],
          things: [],
          issues: [
            parsed.error,
            ...parsed.issues.map((issue) => issue.message),
          ],
        };

        return {
          value: failure,
          text: `蓝图读不出来：${parsed.error}`,
          isError: true,
        };
      }

      const summary = {
        contexts: parsed.draft.contexts.map((context) => ({
          id: context.id,
          title: context.label,
          kind: context.kind,
        })),
        evidences: parsed.draft.evidences.map((evidence) => ({
          id: evidence.id,
          title: evidence.label,
          kind: evidence.kind,
          contextRef: evidence.contextRef,
        })),
        pairs: parsed.draft.fulfillmentPairs.map((pair) => pair.label),
        things: parsed.draft.things.map((thing) => thing.label),
        issues: parsed.issues.map((issue) => issue.message),
      };

      return json(summary);
    },
  }),
  ...createModelTools({
    loadDocument: async () =>
      (await client.getDomainModel({ includeRules: true })).document,
    commitOperator: (request) => client.commitOperator(request),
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
    name: TOOL_NAMES.contextTopology,
    title: '读取上下文拓扑',
    description:
      '返回已选接口的上下文归属、业务路径、跨上下文依赖与待完善的能力。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.readContextTopology()),
  }),
  defineTool({
    name: TOOL_NAMES.apiNetworkNextHops,
    title: '查询接口网入口与下一跳',
    description:
      '按业务角色读取已选 API 的入口，或查询指定 routeId 的读取链接与动作模板。返回路径参数、请求字段和已建模的违约条件，运行时根据实例状态决定动作是否可用。',
    inputSchema: z
      .object({
        routeId: z.string().min(1).optional(),
        roleRef: EntityIdSchema,
      })
      .strict(),
    annotations: READ_ONLY,
    run: async (input) => json(await client.getApiNetworkNextHops(input)),
  }),
  defineTool({
    name: TOOL_NAMES.openApiContract,
    title: '导出 OpenAPI 契约',
    description:
      '返回模型投影出的 OpenAPI 3.1 文档：履约请求映射为发起接口，履约确认映射为完成接口。公开 URI 从业务聚合根起始，与部署上下文解耦；每个创建端点有对称 GET，响应采用 HAL self 与集合 _embedded。派生值与业务时间不出现在请求体中。',
    inputSchema: z.object({}).strict(),
    annotations: READ_ONLY,
    run: async () => json(await client.exportOpenApiContract()),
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

export const SERVER_INSTRUCTIONS =
  'Use get_canvas_focus_context directly for the current selection and scan_model_health directly for a model health check. Call get_app_state only when you need to verify which project is open or check the MCP connection or sensor gate status. inspect_context_map_topology is read-only and reports business dependencies, not deployment. When creating entities, provide an English business name in name, a Chinese display name in label, and a unique business key in key. Never supply an entity ID at creation. Reuse and references use the UUID in createdEntities or the model, not the key. Start with known business records using batch_add_evidence_stubs; do not store material citations or excerpts in the model or transaction rationale. Clarify who claims what, who must deliver, and what confirms it. Use link_proposal_to_rfp for confirmed channel responses, not fulfillment. Bind inquiry and proposal responsibilities to Party Roles in their own channel with bind_party_role. Use split_evidence_to_pair for a real request and confirmation, assign_fulfillment_context for their shared contract, bind_party_role for known responsibilities, and identify_subject_matter for the object of the agreement. Use bind_key_data_source as optional enrichment, not a prerequisite. inspect_fulfillment_request is read-only. Use record_breach_outcome for confirmed follow-on fulfillment or remedies; examine compensation as its own obligation and never invent a remedy. Use fork_story for a business breach from its trigger and record the complete remedy. Each primary story needs one contract primaryContextRef. Reuse upstream evidence through prerequisites. Technical rejections are derived by acceptance; use update_rule on counterexamples for CEL boundaries. Use roleify_and_invert_dependency only for a confirmed variation point between real confirmations in distinct contracts. Use create_entities or a more specific typed operator to create entities, and delete_entities to remove them. When renaming a business concept, use rename_entity with label, name, and key together. Its UUID stays the same. Changing key updates derived routes and migrates story pathParameters. Use update_entity for entity metadata and ownership, create_relationship for general references and role-playing, and set_relationship_flow to classify an existing edge. Use set_context_roots for root references, create_contract_context for a contract with two Party Roles and its root Contract, and update_model_manifest for model metadata and entry contexts. Use promote_evidence_to_confirmation for a fact that is a confirmation even when its request is not yet known. Only typed model operators can write. The modeler can undo each write batch; never edit .evidence/model directly. An incomplete graph can be saved. Check get_key_data_audit and run_stage_gate before API delivery; view read_context_topology or export_openapi_contract to inspect delivery. Use get_api_network_next_hops with a business role UUID to discover entrypoints, then follow route IDs to read links and action input templates. Run exported Bruno acceptance cases on a real backend with evidence test.';
