import { z } from 'zod';
import {
  AssignFulfillmentContextInputSchema,
  BatchAddEvidenceInputSchema,
  BindKeyDataSourceInputSchema,
  BindPartyRoleInputSchema,
  CardinalityASTSchema,
  DomainCalculatorIntentSchema,
  DomainIdSchema,
  DomainStoryASTSchema,
  StoryStepASTSchema,
  StoryForkAnchorSchema,
  DomainModelDocumentSchema,
  IdentifySubjectMatterInputSchema,
  LinkProposalToRfpInputSchema,
  ModelPatchRequestSchema,
  RecordBreachOutcomeInputSchema,
  RoleifyConfirmationIntentSchema,
  SplitEvidenceToPairInputSchema,
  timeAttributeOf,
  type DomainModelDocument,
  type JsonPatchOperation,
} from '@evidence-poc/evidence-schema';
import {
  assignFulfillmentContextMutator,
  batchAddEvidenceMutator,
  bindKeyDataSourceMutator,
  bindPartyRoleMutator,
  bindBoundaryRoleMutator,
  expandContextRoleOperator,
  updateRelationshipCardinalityMutator,
  rebindResponsibleRoleMutator,
  linkCrossContextEvidenceMutator,
  createDomainGraph,
  createStory,
  upsertStoryStep,
  forkStory,
  deleteStory,
  createModelPatch,
  deriveContextMapGraph,
  identifySubjectMatterMutator,
  inspectModelHealth,
  isolateDomainCalculatorMutator,
  linkProposalToRfpMutator,
  recordBreachOutcomeMutator,
  roleifyConfirmationMutator,
  splitEvidenceToPairMutator,
  type OperatorResult,
} from '@evidence-poc/evidence-model-core';

export const MODEL_TOOL_NAMES = {
  inspectContextMapTopology: 'inspect_context_map_topology',
  applyModelPatch: 'apply_model_patch',
  createStory: 'create_story',
  upsertStoryStep: 'upsert_story_step',
  forkStory: 'fork_story',
  deleteStory: 'delete_story',
  batchAddEvidence: 'batch_add_evidence_stubs',
  splitEvidenceToPair: 'split_evidence_to_pair',
  linkProposalToRfp: 'link_proposal_to_rfp',
  identifySubjectMatter: 'identify_subject_matter',
  bindPartyRole: 'bind_party_role',
  expandContextRole: 'expand_context_role',
  updateRelationshipCardinality: 'update_relationship_cardinality',
  rebindResponsibleRole: 'rebind_responsible_role',
  linkCrossContextEvidence: 'link_cross_context_evidence',
  bindBoundaryRole: 'bind_boundary_role',
  bindKeyDataSource: 'bind_key_data_source',
  assignFulfillmentContext: 'assign_fulfillment_context',
  inspectFulfillmentRequest: 'inspect_fulfillment_request',
  recordBreachOutcome: 'record_breach_outcome',
  roleifyAndInvertDependency: 'roleify_and_invert_dependency',
  isolateDomainCalculator: 'isolate_domain_calculator',
  scanModelHealth: 'scan_model_health',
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

export interface ModelPatchRequest {
  rationale: string;
  patches: readonly JsonPatchOperation[];
}
export type ModelPatchResult =
  | { success: true; appliedCommands: readonly string[] }
  | { success: false; error: string };

/** The host owns authorization, static guards, atomic application and undo. */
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
  const runOperator = async (
    rationale: string,
    build: (document: DomainModelDocument) => OperatorResult,
  ): Promise<ModelToolResult> => {
    let patch: ReturnType<typeof createModelPatch<OperatorResult>>;
    let document: DomainModelDocument;
    try {
      document = await ports.loadDocument();
      patch = createModelPatch(document, (draft) => {
        const result = build(draft);
        DomainModelDocumentSchema.parse(draft);
        return result;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : '未知原因';
      return {
        text: `算子未执行：${message}`,
        value: { error: message },
        isError: true,
      };
    }
    if (patch.patches.length === 0) {
      return { text: '模型已经包含这些内容。', value: { createdIds: [] } };
    }
    const result = await ports.applyModelPatch({
      rationale,
      patches: [{ op: 'test', path: '', value: document }, ...patch.patches],
    });
    return result.success
      ? {
          text: ['已写入模型。', ...patch.result.createdIds].join(' '),
          value: { ...result, createdIds: patch.result.createdIds },
        }
      : { text: `补丁被拒绝：${result.error}`, value: result, isError: true };
  };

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
        const result = await ports.applyModelPatch(input);
        return result.success
          ? {
              value: result,
              text: `补丁已应用（${input.patches.map(({ op }) => op).join(', ')}）：${input.rationale}`,
            }
          : {
              value: result,
              text: `补丁被拒绝：${result.error}`,
              isError: true,
            };
      },
    }),
    define({
      name: MODEL_TOOL_NAMES.createStory,
      label: '创建领域故事',
      description: '将已确认的角色、动作、工作对象及事实写为一个完整故事。',
      parameters: z.object({ story: DomainStoryASTSchema }).strict(),
      run: ({ story }) =>
        runOperator('创建领域故事', (draft) => {
          createStory(draft, story);
          return { createdIds: [story.id] };
        }),
    }),
    define({
      name: MODEL_TOOL_NAMES.upsertStoryStep,
      label: '更新故事步骤',
      description: '按故事和步骤 ID 新增或更新一个本地步骤。',
      parameters: z
        .object({ storyId: DomainIdSchema, step: StoryStepASTSchema })
        .strict(),
      run: ({ storyId, step }) =>
        runOperator('更新故事步骤', (draft) => {
          upsertStoryStep(draft, storyId, step);
          return { createdIds: [] };
        }),
    }),
    define({
      name: MODEL_TOOL_NAMES.forkStory,
      label: '创建故事分支',
      description: '从父故事的指定步骤继承前缀，写入分支自己的步骤。',
      parameters: DomainStoryASTSchema.innerType()
        .omit({ type: true, kind: true })
        .extend({ forkedFrom: StoryForkAnchorSchema })
        .strict(),
      run: (input) =>
        runOperator('创建故事分支', (draft) => {
          forkStory(draft, input);
          return { createdIds: [input.id] };
        }),
    }),
    define({
      name: MODEL_TOOL_NAMES.deleteStory,
      label: '删除故事',
      description: '删除指定故事，仍有子故事引用时拒绝删除。',
      parameters: z.object({ storyId: DomainIdSchema }).strict(),
      run: ({ storyId }) =>
        runOperator('删除故事', (draft) => {
          deleteStory(draft, storyId);
          return { createdIds: [] };
        }),
    }),
    define({
      name: MODEL_TOOL_NAMES.batchAddEvidence,
      label: '铺设凭证',
      description:
        '按邀请投标、投标、合同、履约批量写入已识别的凭证。每个实体的 name 填英文业务名，label 填纯中文业务名。不要求合同、角色或时标齐全，不生成样例事实。',
      parameters: BatchAddEvidenceInputSchema,
      run: (input) =>
        runOperator('铺设业务凭证', (draft) =>
          batchAddEvidenceMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.splitEvidenceToPair,
      label: '从凭证形成履约对',
      description:
        '复用原凭证 ID 作为确认；只有业务确实有对应的履约主张时才新建或复用请求。填报项只绑定实际传递的字段，两端保持同一合同归属。',
      parameters: SplitEvidenceToPairInputSchema,
      run: (input) =>
        runOperator(`补齐履约请求：${input.evidenceRef}`, (draft) =>
          splitEvidenceToPairMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.linkProposalToRfp,
      label: '关联报价与询价',
      description:
        '记录已确认的报价响应哪张询价；两者须同属一个前期上下文或都没有归属，不产生履约或违约项。',
      parameters: LinkProposalToRfpInputSchema,
      run: (input) =>
        runOperator(`关联报价与询价：${input.proposalRef}`, (draft) =>
          linkProposalToRfpMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.identifySubjectMatter,
      label: '关联标的物',
      description:
        '记录凭证涉及的已确认标的物。复用已有标的物，或在已存在的领域上下文中创建；不把标的物当作当事人。',
      parameters: IdentifySubjectMatterInputSchema,
      run: (input) =>
        runOperator('关联凭证与标的物', (draft) =>
          identifySubjectMatterMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.bindPartyRole,
      label: '绑定合同当事人角色',
      description:
        '在已存在的合同上下文中创建或复用已知的当事人角色，可关联已有参与方和本合同中由其负责的凭证。不推断或覆盖已有责任。',
      parameters: BindPartyRoleInputSchema,
      run: (input) =>
        runOperator(`绑定合同当事人：${input.contextRef}`, (draft) =>
          bindPartyRoleMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.expandContextRole,
      label: '创建合约上下文',
      description: '展开未绑定的上下文角色，创建合同、双方当事人和扮演关系。',
      parameters: z
        .object({
          contextRoleId: DomainIdSchema,
          newContextId: DomainIdSchema,
          contractName: z.string().trim().min(1),
          contractLabel: z.string().trim().min(1),
        })
        .strict(),
      run: (input) =>
        runOperator('创建合约上下文', (draft) =>
          expandContextRoleOperator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.updateRelationshipCardinality,
      label: '调整引用基数',
      description:
        '设置引用关系一端的数量约束，省略 cardinality 可清除该端约束。',
      parameters: z
        .object({
          relationshipId: DomainIdSchema,
          end: z.enum(['source', 'target']),
          cardinality: CardinalityASTSchema.optional(),
        })
        .strict(),
      run: (input) =>
        runOperator('调整引用基数', (draft) =>
          updateRelationshipCardinalityMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.rebindResponsibleRole,
      label: '切换责任角色',
      description:
        '把凭证的责任角色切换至所属合同的当事人，省略 responsibleRoleRef 可清除绑定。',
      parameters: z
        .object({
          evidenceRef: DomainIdSchema,
          responsibleRoleRef: DomainIdSchema.optional(),
        })
        .strict(),
      run: (input) =>
        runOperator('切换责任角色', (draft) =>
          rebindResponsibleRoleMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.linkCrossContextEvidence,
      label: '建立跨合同直连',
      description: '从来源凭证引用另一合同内的目标凭证，可指定两端基数。',
      parameters: z
        .object({
          sourceRef: DomainIdSchema,
          targetRef: DomainIdSchema,
          label: z.string().trim().min(1).optional(),
          sourceCardinality: CardinalityASTSchema.optional(),
          targetCardinality: CardinalityASTSchema.optional(),
        })
        .strict(),
      run: (input) =>
        runOperator('建立跨合同凭证引用', (draft) =>
          linkCrossContextEvidenceMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.bindBoundaryRole,
      label: '绑定边界角色',
      description: '让凭证引用同一上下文内的领域、第三方或上下文角色。',
      parameters: z
        .object({
          evidenceRef: DomainIdSchema,
          boundaryRoleRef: DomainIdSchema,
          label: z.string().trim().min(1).optional(),
        })
        .strict(),
      run: (input) =>
        runOperator('绑定边界角色', (draft) =>
          bindBoundaryRoleMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.bindKeyDataSource,
      label: '补充关键数据来源',
      description:
        '按需补充已确认的业务字段来源：本身产出、申请输入、合同参数、领域属性、前序凭证或可验证的 CEL 规则。不是节点澄清的默认起点；来源未知不妨碍继续建模。',
      parameters: BindKeyDataSourceInputSchema,
      run: (input) =>
        runOperator(`追溯 ${input.evidenceRef}#${input.attribute}`, (draft) =>
          bindKeyDataSourceMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.assignFulfillmentContext,
      label: '为整组履约关联同一合同',
      description:
        '将请求、确认及同合同的补偿分支一并挂到已存在的合同上下文。不覆盖另一份合同的归属。',
      parameters: AssignFulfillmentContextInputSchema,
      run: (input) =>
        runOperator(`确定履约归属：${input.requestRef}`, (draft) =>
          assignFulfillmentContextMutator(draft, input),
        ),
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
      name: MODEL_TOOL_NAMES.recordBreachOutcome,
      label: '记录违约处理',
      description:
        '为已确认的触发条件记录补偿履约对或争议移交边界。原请求也可以是补偿请求；不写入假设或杜撰 CEL。',
      parameters: RecordBreachOutcomeInputSchema,
      run: (input) =>
        runOperator(`违约处理：${input.condition}`, (draft) =>
          recordBreachOutcomeMutator(draft, input),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.roleifyAndInvertDependency,
      label: '反转依赖并隔离变化点',
      description:
        '为核心确认建立或复用能力角色，让另一合同中已有的确认扮演该角色，替换两者之间直接的普通引用。不创建支撑合同或填造履约凭证。',
      parameters: RoleifyConfirmationIntentSchema,
      run: (intent) =>
        runOperator(
          `反转依赖：${intent.targetConfirmationRef} ⇢ ${intent.providerConfirmationRef}`,
          (document) => roleifyConfirmationMutator(document, intent),
        ),
    }),
    define({
      name: MODEL_TOOL_NAMES.isolateDomainCalculator,
      label: '抽出领域计算器',
      description:
        '把合同里「按比例算、按阶梯算、按条件判定」的部分抽成领域上下文里的计算器或检查器，并同时写入读取它的派生规则。计价、折扣、等级、有效期、资格校验都走这条路径，不要把它们留成合同参数或前端入参。',
      parameters: DomainCalculatorIntentSchema,
      run: (intent) =>
        runOperator(`抽出领域计算：${intent.calculator.label}`, (document) =>
          isolateDomainCalculatorMutator(document, intent),
        ),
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
  ];
};
