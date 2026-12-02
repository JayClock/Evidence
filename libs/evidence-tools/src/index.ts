import { z } from 'zod';
import {
  DomainIdSchema,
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
  executeOperator,
  inspectModelHealth,
  type ExternalOperatorSource,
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

/** The host owns authorization, static guards, atomic application and undo. */
export interface ModelToolInvocation {
  name: string;
  input: unknown;
}

export interface ModelToolPorts {
  loadDocument: () => Promise<DomainModelDocument>;
  applyModelPatch: (request: ModelPatchRequest) => Promise<ModelPatchResult>;
  applyToolPatch?: (
    request: ModelPatchRequest,
    tool: ModelToolInvocation,
  ) => Promise<ModelPatchResult>;
  prepareOperator?: (command: OperatorCommand) => Promise<OperatorCommand>;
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
  source: ExternalOperatorSource,
): readonly ModelTool[] => {
  const applyPatch = (request: ModelPatchRequest, input: unknown) =>
    ports.applyToolPatch
      ? ports.applyToolPatch(request, { name: request.operator, input })
      : ports.applyModelPatch(request);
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
          const prepared = ports.prepareOperator
            ? await ports.prepareOperator(command)
            : command;
          const executed = executeOperator(document, prepared, { source });
          if (!executed.patches.length) {
            return {
              text: '模型已经包含这些内容。',
              value: { createdIds: [] },
            };
          }
          const result = await applyPatch(
            {
              operator: executed.operator,
              rationale: executed.rationale,
              patches: [
                { op: 'test', path: '', value: document },
                ...executed.patches,
              ],
            },
            input,
          );
          return result.success
            ? {
                text: ['已写入模型。', ...result.createdIds].join(' '),
                value: { ...executed.result, ...result },
              }
            : {
                text: `补丁被拒绝：${result.error}`,
                value: result,
                isError: true,
              };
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
        '把 RFC 6902 JSON Patch 提交给桌面端内存模型，path/from 使用 JSON Pointer（如 /entities/0/label）；支持 add/remove/replace/move/copy/test，整批原子应用且用户可按 Cmd+Z 撤销。不要直接改 .evidence/model 文件。',
      parameters: ModelPatchRequestSchema,
      run: async (input) => {
        const result = await applyPatch(
          {
            operator: RAW_PATCH_OPERATOR,
            ...input,
          },
          input,
        );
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
      parameters: z.object({ requestRef: DomainIdSchema }).strict(),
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
      label: '8X Flow 模型体检',
      description:
        '只读检查当前模型中的权责、异常处置、标的物和跨合同协作。发现项是待澄清的线索，不是合同结论，也不阻塞保存或交付。传入 issueId 可复核指定发现项；未找到表示当前模型已无该提示。',
      parameters: z
        .object({
          issueId: z.string().trim().min(1).optional(),
          limit: z.number().int().min(1).max(100).optional(),
        })
        .strict(),
      readOnly: true,
      run: async ({ issueId, limit = 20 }) => {
        const report = inspectModelHealth(
          createDomainGraph(await ports.loadDocument()),
        );
        const matches =
          issueId === undefined
            ? report.issues
            : report.issues.filter(({ id }) => id === issueId);
        const value = {
          ...report,
          totalIssueCount: report.issues.length,
          matchedIssueCount: matches.length,
          issues: matches.slice(0, limit),
        };
        return { text: JSON.stringify(value), value };
      },
    }),
    ...operatorTools,
  ];
};
