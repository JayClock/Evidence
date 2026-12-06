import { z } from 'zod';
import {
  EntityIdSchema,
  DomainModelValidationError,
  ModelPatchRequestSchema,
  timeAttributeOf,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  MODEL_OPERATORS,
  ModelMutationError,
  RAW_PATCH_OPERATOR,
  createDomainGraph,
  deriveContextMapGraph,
  inspectModelHealth,
  type ModelOperatorName,
  type ModelPatchRequest,
  type ModelPatchResult,
  type OperatorCommand,
} from '@evidence-poc/evidence-model-core';
export type {
  ModelPatchRequest,
  ModelPatchResult,
} from '@evidence-poc/evidence-model-core';

const operatorDefinitions = Object.values(MODEL_OPERATORS);
export const MODEL_TOOL_NAMES = {
  inspectContextMapTopology: 'inspect_context_map_topology',
  applyModelPatch: RAW_PATCH_OPERATOR,
  inspectFulfillmentRequest: 'inspect_fulfillment_request',
  scanModelHealth: 'scan_model_health',
  ...(Object.fromEntries(
    operatorDefinitions.map(({ name }) => [name, name]),
  ) as {
    [Name in ModelOperatorName]: Name;
  }),
} as const;

/** Mutations are not idempotent; neither adapter may advertise them as reads. */
export const MODEL_WRITE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
} as const;

const MODEL_READ_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export interface ModelToolPorts {
  loadDocument: () => Promise<DomainModelDocument>;
  applyModelPatch: (request: ModelPatchRequest) => Promise<ModelPatchResult>;
}
export interface ModelToolResult {
  text: string;
  value: unknown;
  isError?: boolean;
}
export interface ModelTool {
  name: (typeof MODEL_TOOL_NAMES)[keyof typeof MODEL_TOOL_NAMES];
  label: string;
  description: string;
  parameters: z.AnyZodObject;
  annotations: typeof MODEL_WRITE_ANNOTATIONS | typeof MODEL_READ_ANNOTATIONS;
  /** Validates before touching any host port, including in-process callers. */
  run: (input: unknown) => Promise<ModelToolResult>;
}

const define = <Schema extends z.AnyZodObject>(
  definition: Omit<ModelTool, 'run' | 'parameters' | 'annotations'> & {
    parameters: Schema;
    readOnly?: boolean;
    run: (input: z.infer<Schema>) => Promise<ModelToolResult>;
  },
): ModelTool => {
  const { readOnly, ...tool } = definition;
  return {
    ...tool,
    annotations: readOnly ? MODEL_READ_ANNOTATIONS : MODEL_WRITE_ANNOTATIONS,
    run: async (input) => definition.run(definition.parameters.parse(input)),
  };
};

/** A shared registry of model operations; no Pi, MCP, Node or renderer imports. */
export const createModelTools = (
  ports: ModelToolPorts,
): readonly ModelTool[] => {
  const operatorTools = operatorDefinitions.map((def) =>
    define({
      name: def.name,
      label: def.label,
      description: def.description,
      parameters: def.inputSchema,
      run: async (input) => {
        try {
          const document = await ports.loadDocument();
          // The tool validated this payload against the definition for its name.
          const command = { operator: def.name, input } as OperatorCommand;
          const result = await ports.applyModelPatch({
            operator: def.name,
            rationale: def.label,
            command,
            patches: [{ op: 'test', path: '', value: document }],
          });
          if (!result.success)
            return {
              text: `补丁被拒绝：${result.error}`,
              value: result,
              isError: true,
            };
          const { operatorResult, ...commit } = result;
          const value = { ...operatorResult, ...commit };
          return { text: JSON.stringify(value, null, 2), value };
        } catch (error) {
          const message = error instanceof Error ? error.message : '未知原因';
          const issue =
            error instanceof z.ZodError ? error.issues[0] : undefined;
          const code =
            error instanceof ModelMutationError
              ? error.code
              : error instanceof DomainModelValidationError
                ? error.issues[0]?.code
                : issue?.code === 'custom'
                  ? (issue.params?.['validationCode'] ?? issue.code)
                  : issue?.code;
          return {
            text: `算子未执行：${message}`,
            value: { error: message, code },
            isError: true,
          };
        }
      },
    }),
  );

  const json = (value: unknown): ModelToolResult => ({
    value,
    text: JSON.stringify(value, null, 2),
  });

  return [
    define({
      name: MODEL_TOOL_NAMES.inspectContextMapTopology,
      label: '读取业务上下文地图',
      description:
        '只读查看当前模型的合同、领域、渠道与跨上下文依赖。边指向提供方；不代表服务部署拓扑。',
      parameters: z.object({}).strict(),
      readOnly: true,
      run: async () =>
        json(
          deriveContextMapGraph(createDomainGraph(await ports.loadDocument())),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.applyModelPatch,
      label: '应用模型补丁',
      description:
        '把 RFC 6902 JSON Patch 提交给桌面端内存模型，path/from 使用 JSON Pointer（如 /entities/0/label）；支持 add/remove/replace/move/copy/test，整批原子应用且用户可按 Cmd+Z 撤销。新增或修改故事步骤时附上 narration，用中文交代有依据的经办方、动作、凭证和接续安排。预期拒绝应写成尝试与不予受理。规则变更用 create_rule / update_rule / delete_rule，实体属性变更用 add_attribute / update_attribute / remove_attribute，来源变更用 bind_key_data_source。角色能力契约用 define_role_capability / remove_role_capability。补丁不能修改规则或实体属性，也不能增删实体或修改 id/key。不要直接改 .evidence/model 文件。',
      parameters: ModelPatchRequestSchema,
      run: async (input) => {
        const result = await ports.applyModelPatch({
          operator: RAW_PATCH_OPERATOR,
          ...input,
        });
        return result.success
          ? {
              value: result,
              text: `补丁已应用：${input.rationale}`,
            }
          : {
              value: result,
              text: `补丁被拒绝：${result.error}`,
              isError: true,
            };
      },
    }),
    define({
      name: MODEL_TOOL_NAMES.inspectFulfillmentRequest,
      label: '查看履约请求与处置约定',
      description:
        '只读查看履约请求（可尚未配对）的时限、已建确认和多级处置分支。',
      readOnly: true,
      parameters: z.object({ requestRef: EntityIdSchema }).strict(),
      run: async ({ requestRef }) => {
        const model = await ports.loadDocument();
        const graph = createDomainGraph(model);
        const pair = graph.fulfillmentPair(requestRef);
        if (pair === undefined) {
          const error = '没有找到该履约请求。';
          return { text: error, value: { error }, isError: true };
        }
        const deadline = timeAttributeOf(pair.request, 'deadline');
        const value = {
          requestRef,
          label: pair.request.label,
          contextRef: pair.request.contextRef,
          deadline,
          confirmations: pair.confirmations.map(({ id, label }) => ({
            id,
            label,
          })),
          breachChain: graph.breachChainsOf(requestRef).map((node) => ({
            requestRef: node.requestId,
            branches: node.branches.map((branch) => {
              const condition = branch.edge.notes;
              return branch.kind === 'compensation_pair'
                ? {
                    kind: branch.kind,
                    condition,
                    requestRef: branch.compensation.request.id,
                    label: branch.compensation.request.label,
                  }
                : {
                    kind: branch.kind,
                    condition,
                    remedyKind: branch.remedyKind,
                    handoffRef: branch.handoff.id,
                    label: branch.handoff.label,
                  };
            }),
          })),
          breachRules: pair.breachRules,
        };
        return { text: JSON.stringify(value), value };
      },
    }),
    define({
      name: MODEL_TOOL_NAMES.scanModelHealth,
      label: '履约建模法体检',
      description:
        '只读检查当前模型中的权责、异常处置、负向故事覆盖、标的物和跨合同协作。发现项是待澄清的线索，不是合同结论，也不阻塞保存或交付。全量体检请省略 issueId 或传 null；传入具体发现项 ID 可复核该项。',
      parameters: z
        .object({
          issueId: z
            .string()
            .trim()
            .min(1)
            .nullish()
            .describe(
              '可选：仅复核单个具体发现项 ID 时传入；全量体检请省略或传 null，不要传 all 或通配符。',
            ),
          limit: z
            .number()
            .int()
            .min(1)
            .max(100)
            .nullish()
            .describe('可选：最多返回的发现项条数，默认 20。'),
        })
        .strict(),
      readOnly: true,
      run: async ({ issueId, limit }) => {
        const report = inspectModelHealth(
          createDomainGraph(await ports.loadDocument()),
        );
        const matches =
          issueId == null
            ? report.issues
            : report.issues.filter(({ id }) => id === issueId);
        const value = {
          ...report,
          totalIssueCount: report.issues.length,
          matchedIssueCount: matches.length,
          issues: matches.slice(0, limit ?? 20),
          ...(issueId != null &&
          matches.length === 0 &&
          report.issues.length > 0
            ? {
                hint: '未找到指定 issueId；如需查看全部发现项，请不传 issueId（或传 null）重新调用。',
              }
            : {}),
        };
        return { text: JSON.stringify(value), value };
      },
    }),
    ...operatorTools,
  ];
};
