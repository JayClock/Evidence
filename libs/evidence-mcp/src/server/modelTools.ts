import { z } from 'zod';
import type { ToolFailure } from '@evidence/model-session/tool-recovery';
import {
  isContractContext,
  isFulfillmentRequest,
  timeAttributeOf,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  deriveStoryStepInputs,
  isChannelEvidence,
  isDomainParticipant,
  storyStepObservations,
  createDomainGraph,
  deriveContextMapGraph,
  aggregateTree,
  inspectModelHealth,
  matchBusinessPatterns,
  type DomainGraph,
} from '@evidence/model-core';
import {
  EntityRefSchema,
  findEntityByRef,
  operatorContracts,
  type ModelOperatorName,
  type ModelPatchRequest,
  type ModelPatchResult,
  type OperatorCommand,
} from '@evidence/model-session/contracts';
import {
  entitySearchParameters,
  evaluateRuleOrScenario,
  evaluationParameters,
  inspectStory,
  searchModelEntities,
  storyInspectionParameters,
} from './modelQueries.js';
import type { McpOperationEvidence } from '../types.js';
import { McpWriteOutcomeUnknownError } from './operationRecovery.js';
import {
  projectWriteOutcome,
  writtenStoryIds,
  type ModelWriteReceipt,
  type ReceiptSensorResult,
} from '../writeOutcomes.js';
import {
  flowRenamePreviewTool,
  previewFlowRenameToolName,
} from './flowRenameTool.js';
import { caughtToolFailure, toolFailure } from './toolRecovery.js';
import { flowSearchTool, searchModelFlows } from './flowLookup.js';
export type {
  ModelPatchRequest,
  ModelPatchResult,
} from '@evidence/model-session/contracts';

const internalOperators = ['review_dispute', 'rename_ubiquitous_term'] as const;
export type McpModelOperatorName = Exclude<
  ModelOperatorName,
  (typeof internalOperators)[number]
>;
export const MCP_MODEL_OPERATOR_NAMES = (
  Object.keys(operatorContracts) as ModelOperatorName[]
).filter(
  (name): name is McpModelOperatorName =>
    !(internalOperators as readonly string[]).includes(name),
);
const operatorDefinitions = MCP_MODEL_OPERATOR_NAMES.map(
  (name) => operatorContracts[name],
);
export const MODEL_TOOL_NAMES = {
  matchBusinessArchetype: 'match_business_archetype',
  inspectContextMap: 'inspect_context_map',
  inspectFulfillmentRequest: 'inspect_fulfillment_request',
  scanModelHealth: 'scan_model_health',
  searchModelEntities: 'search_model_entities',
  getAggregateTree: 'get_aggregate_tree',
  listDomainStories: 'list_domain_stories',
  searchModelFlows: flowSearchTool.name,
  inspectStory: 'inspect_story',
  evaluateRuleOrScenario: 'evaluate_rule_or_scenario',
  previewFlowRename: previewFlowRenameToolName,
  ...(Object.fromEntries(
    operatorDefinitions.map(({ name }) => [name, name]),
  ) as {
    [Name in McpModelOperatorName]: Name;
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
  readSensorBlockers?: (receiptId?: string) => Promise<ReceiptSensorResult>;
  commitOperator: (request: ModelPatchRequest) => Promise<
    ModelPatchResult & {
      revision?: number;
      operation?: McpOperationEvidence;
      receipt?: ModelWriteReceipt;
    }
  >;
}
const frontierIssue = z.object({
  code: z.literal('STORY_ACCEPTANCE_FRONTIER'),
  message: z.string(),
  targetNodeId: z.unknown().optional(),
});
function channelFixture(graph: DomainGraph, evidenceId: string) {
  const id = graph.channelEntryHost(evidenceId);
  const host = id && graph.getEntity(id);
  if (!host) return;
  return {
    key: host.key,
    workObjectRef: host.id,
    requiredValues: graph
      .attributesOf(host.id)
      .filter(({ required }) => required)
      .map(({ name, valueType }) => ({ name, valueType })),
    hint: '在渠道入口所在故事的 fixtures 中提供该标的实例，入口步骤 basedOn 引用 fixture 的 id。已有前置实例可沿用。缺少标的实例无需修改角色。',
  };
}
const closedRequestHint =
  '该请求已被前序确认的 completionRule 关闭。核对确认的 tracesTo 是否把已闭环的另一履约对接入确认链。调整 basedOn 顺序不会改变模型关系。先后两段独立义务请拆成独立履约对，并将违约挂到尚未关闭的后续请求。同一请求的链式确认只在终态确认保留 completionRule。';
const remedyHint =
  '原请求违约后即关闭。若约定补偿，保留违约规则和补偿关联，补偿请求引用触发违约的原请求，补偿签收、复验等后续确认沿补偿请求出具。检查 tracesTo 和故事 basedOn，避免复用原请求的确认链。';
const receiptClockHint =
  '约定从收到回执起算时，单列实际接收时刻 received_at（必填 timestamp，无 timeRole），用它派生 expired_at，勿用请求发起时刻 started_at 或 asOf 代替。';
const deadlineHint =
  '按约定核对截止前、恰好截止、截止后三个时点。届满仍未履约时，声明 bindings.asOf = {"type":"timestamp"}，用 asOf >= request.expired_at 并排除截至该时刻已履约的同单凭证。严格超过期限时用 >。核对约定动作的实际时标。';

function withRehearsalHints<T extends { issues: readonly unknown[] }>(
  report: T,
  document: DomainModelDocument,
) {
  let graph: DomainGraph | undefined;
  return {
    ...report,
    issues: report.issues.map((issue) => {
      const parsed = frontierIssue.safeParse(issue);
      if (!parsed.success) return issue;
      const { message, targetNodeId } = parsed.data;
      if (
        message.includes('Missing domain participant.') &&
        typeof targetNodeId === 'string'
      ) {
        graph ??= createDomainGraph(document);
        const fixture = channelFixture(graph, targetNodeId);
        if (fixture)
          return { ...(issue as object), requiredChannelFixture: fixture };
      }
      if (
        message.includes('Role cannot emit ') &&
        typeof targetNodeId === 'string'
      ) {
        graph ??= createDomainGraph(document);
        const channel = graph.getEntity(targetNodeId);
        if (isChannelEvidence(channel))
          return {
            ...(issue as object),
            repairHint:
              '核对签约前凭证 ' +
              channel.key +
              ' 的出具方。对方确认不能再次签发原凭证，应引用原实例并按真实答复建模。不要扩大角色权限。',
          };
      }
      if (
        message.includes('Request is already closed.') &&
        message.includes('(breached;')
      )
        return { ...(issue as object), repairHint: remedyHint };
      const repairHint = message.includes('Request is already closed.')
        ? closedRequestHint
        : /decision failed:|Rule evaluation failed:/.test(message)
          ? '按诊断补齐同一请求的前置事实、角色或模拟能力输出；不要把求值错误当成违约。'
          : /requires a breached request|did not cause (?:this )?request|after deadline|Ambiguous remedy/.test(
                message,
              )
            ? '核对补救步骤引用的请求和实际触发规则。确认型须先有有效确认。到期型默认在超过截止时触发。' +
              deadlineHint
            : message.includes('Rule not satisfied:')
              ? '核对这一步的业务守卫及其同单凭证；保留业务拒绝，勿通过改时点或造事实绕过守卫。'
              : undefined;
      return repairHint ? { ...(issue as object), repairHint } : issue;
    }),
  };
}

function stepRequirementsFor(
  graph: DomainGraph,
  createdIds: readonly string[],
) {
  const { document } = graph;
  const entities = { get: graph.getEntity };
  const channelFixtures = new Map<
    string,
    NonNullable<ReturnType<typeof channelFixture>>
  >();
  const entries = createdIds.flatMap((id) => {
    const entity = graph.getEntity(id);
    if (
      entity?.category !== 'evidence' &&
      !(isDomainParticipant(entity, entities) && entity.kind === 'thing')
    )
      return [];
    const fixture = channelFixture(graph, id);
    if (fixture) channelFixtures.set(entity.key, fixture);
    // seedDomainFact validates the complete fixture, including any declared id.
    const inputs =
      entity.category === 'evidence'
        ? deriveStoryStepInputs(
            entity,
            graph.rules(),
            graph.outgoing(id),
            entities,
          )
        : graph.attributesOf(id);
    const fields = inputs
      .filter(({ required }) => required)
      .map(({ name, valueType }) => ({ name, valueType }));
    return [
      {
        key: entity.key,
        fields,
        observations:
          entity.category === 'evidence'
            ? storyStepObservations(entity, graph.rules(), graph).filter(
                ({ required }) => required,
              )
            : undefined,
      },
    ];
  });
  const created = new Set(createdIds);
  const deadlineDerivations = document.rules.flatMap((rule) => {
    if (rule.kind !== 'derivation' || !rule.target || !created.has(rule.id))
      return [];
    const request = graph.getEntity(rule.target.entityRef);
    if (!isFulfillmentRequest(request)) return [];
    const deadline = timeAttributeOf(request, 'deadline');
    if (deadline?.name !== rule.target.attribute) return [];
    return [
      {
        requestRef: request.key,
        meaning: deadline.meaning,
        ruleRef: rule.id,
        expression: rule.expression,
      },
    ];
  });
  const remedyPairs = document.relationships.flatMap((edge) => {
    if (edge.flowKind !== 'breach_compensation' || !created.has(edge.id))
      return [];
    const pair = graph.fulfillmentPair(edge.sourceRef);
    if (!pair) return [];
    return [
      {
        requestRef: graph.getEntity(edge.targetRef)?.key,
        breachRuleRef: edge.breachRuleRef,
        remedyRequestRef: pair.request.key,
        remedyConfirmationRefs: pair.confirmations.map(({ key }) => key),
      },
    ];
  });
  return {
    ...(deadlineDerivations.length && {
      deadlineDerivations,
      receiptClockHint,
    }),
    ...(remedyPairs.length && { remedyPairs, remedyHint }),
    ...(channelFixtures.size && {
      requiredChannelFixtures: Object.fromEntries(channelFixtures),
    }),
    requiredStepInputs: Object.fromEntries(
      entries.map(({ key, fields }) => [key, fields]),
    ),
    requiredStepObservations: Object.fromEntries(
      entries.flatMap(({ key, observations }) =>
        observations ? [[key, observations]] : [],
      ),
    ),
  };
}

const storyFollowUpConclusion = '原故事尚未演练这些新凭证。';

const storyFollowUpActions = {
  story_step:
    '若该业务动作属于目标故事，沿用现有凭证、tracesTo 和角色，核对步骤的 basedOn、时点和必填输入后再补演练。',
  supporting_reference:
    '普通旁证不能作为独立步骤。按业务关系保留为引用，或在相关确认步骤中记录实际观察。不要为补演练而新造请求或确认配对。',
  terminal_handoff:
    '这是已建模的违约移交。若要补演练，先核对现有违约分支、原请求及分叉锚点。',
} as const;

function storyFollowUpFor(
  graph: DomainGraph,
  contextId: string,
  createdEntities: Extract<
    ModelPatchResult,
    { success: true }
  >['createdEntities'],
) {
  const uncoveredIds = new Set<string>();
  for (const { id } of createdEntities) uncoveredIds.add(id);
  const candidateStoryIds: string[] = [];
  for (const story of graph.document.stories) {
    if (story.primaryContextRef === contextId) candidateStoryIds.push(story.id);
    // An authored step is evidence of inclusion. Model links and story inputs
    // alone do not show that the new evidence has a rehearsal step.
    for (const { workObjectRef } of story.steps)
      uncoveredIds.delete(workObjectRef);
  }
  if (!candidateStoryIds.length) return undefined;

  const unrehearsedEvidence = [];
  for (const evidenceId of uncoveredIds) {
    const evidence = graph.getEntity(evidenceId);
    if (evidence?.category !== 'evidence' || evidence.contextRef !== contextId)
      continue;
    let usage: keyof typeof storyFollowUpActions = 'story_step';
    if (evidence.kind === 'other_evidence') {
      const terminal = graph
        .outgoing(evidenceId)
        .some(
          (edge) =>
            edge.kind === 'references' &&
            graph.classifyRelationshipSemantic(edge) === 'terminalRemedy' &&
            isFulfillmentRequest(graph.getEntity(edge.targetRef)),
        );
      usage = terminal ? 'terminal_handoff' : 'supporting_reference';
    }
    unrehearsedEvidence.push({
      evidenceId,
      evidenceKey: evidence.key,
      kind: evidence.kind,
      usage,
      nextStep: storyFollowUpActions[usage],
    });
  }
  if (!unrehearsedEvidence.length) return undefined;
  return {
    candidateStoryIds: candidateStoryIds.sort(),
    unrehearsedEvidence,
    hint: `${storyFollowUpConclusion}需要补演练时，用 inspect_story 核对候选故事，按各凭证的 nextStep 处理。`,
  };
}

function pendingReviewFor(document: DomainModelDocument) {
  const assumptions = (document.assumptions ?? [])
    .filter(({ status }) => status === 'ai_assumed')
    .map(({ id, summary, currentChoice }) => ({
      id,
      topic: summary,
      currentChoice,
    }));
  const disputes = (document.disputes ?? [])
    .filter(({ status }) => status !== 'accepted')
    .map(({ id, title }) => ({ id, summary: title }));
  return assumptions.length || disputes.length
    ? { assumptions, disputes }
    : undefined;
}

export interface ModelToolResult {
  text: string;
  value: unknown;
  isError?: boolean;
  failure?: ToolFailure;
}
export interface ModelTool {
  name: (typeof MODEL_TOOL_NAMES)[keyof typeof MODEL_TOOL_NAMES];
  label: string;
  description: string;
  parameters: z.ZodObject;
  annotations: typeof MODEL_WRITE_ANNOTATIONS | typeof MODEL_READ_ANNOTATIONS;
  /** Validates before touching any host port, including in-process callers. */
  run: (input: unknown) => Promise<ModelToolResult>;
}

const define = <Schema extends z.ZodObject>(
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

const domainContextGuidance =
  '先用 inspect_context_map 获取领域上下文的 key/id 作为 contextRef；查看全部时省略 contextRef，不要猜测 key。';

function fulfillmentRepairHint(
  document: DomainModelDocument,
  failure: Extract<ModelPatchResult, { success: false }>,
) {
  if (
    failure.code === 'relationship.fulfillment.sameResponsibleRole' ||
    /different responsible Party Roles|必须由合同双方分别负责|请选用本合同上下文内的凭证角色|Only a fulfillment request may declare a fulfillment action|Callback roles are unique third-party/u.test(
      failure.error,
    )
  )
    return '同组 partyRoleRefs 中，请求与确认由合同双方分别负责。内嵌履约对先填 result.responsibleRoleRef，省略 request.responsibleRoleRef 可反推对端。fulfillmentAction 仅填请求。callbackRoleRefs 仅供同上下文第三方回调，勿填合同双方。';
  if (
    /a breach trigger must identify the request|Invalid fulfillment_request subject for breach on_emit/u.test(
      failure.error,
    )
  )
    return 'on_emit 的 subjectRef 指向判定违约的确认，trigger.requestRef 及外层 requestRef 均指向这条确认链所属的原请求。到期判定用 on_deadline。';
  if (/Unknown story |请在 expired_at 填写经业务确认/u.test(failure.error))
    return 'forkSource 只用于已保存的故事。尚无故事时先保留 breachRule 和 outcome，省略 forkSource。已有故事的补偿分支按实际约定填写 forkSource.values.expired_at。';
  if (
    failure.code === 'context.notContract' ||
    failure.code === 'context.notFound' ||
    /is not a (?:Contract )?Context[.]/u.test(failure.error)
  ) {
    const contexts = document.entities
      .filter(isContractContext)
      .map((c) => c.key);
    return (
      'contractContextRef 须填合同上下文的 key 或 UUID。' +
      (contexts.length
        ? '按根合同选取：' +
          JSON.stringify(contexts.slice(0, 8)) +
          (contexts.length > 8 ? '，其余见 inspect_context_map。' : '')
        : '尚未建立合同上下文。')
    );
  }
  if (
    failure.code === 'rule.trigger.requestForbidden' ||
    failure.error.includes('This trigger cannot declare a requestRef')
  )
    return 'before_emit 和 on_deadline 的 trigger 只填 event、subjectRef。on_deadline 用 subjectRef 指向请求，外层 breachOutcomes[].requestRef 仍须保留。';
  const clock = /Unknown variable: (now|asOf)\b/u.exec(failure.error)?.[1];
  if (clock || /Timestamp (?:!=|==) null/u.test(failure.error))
    return (
      (clock
        ? '在规则上声明 bindings.' + clock + ' = {"type":"timestamp"}。'
        : '') + '直接比较时间戳，勿与 null 比较。保留原有时间边界和核验条件。'
    );
  if (
    /no such overload: fm\.Entity\d+|Unknown variable: |no matching overload for 'exists\(/u.test(
      failure.error,
    )
  )
    return 'bindings 中的 ref 指向对象，须用 别名.字段 取值。completionRule 默认绑定 request 和集合 confirmations，例如 confirmations.exists(c, c.confirmed_at <= request.expired_at)。all、exists 用集合方法。自定义 bindings 须列出全部别名，集合填 cardinality:"many"。';
  return undefined;
}

function queryDomainContexts(
  operation: string,
  document: DomainModelDocument,
  ref: string | undefined,
  select: (id?: string) => unknown,
): ModelToolResult {
  const context =
    ref === undefined ? undefined : findEntityByRef(document, ref);
  if (
    ref !== undefined &&
    !(context?.category === 'context' && context.kind === 'domain')
  ) {
    const error = `未找到领域上下文「${ref}」。请先调用 inspect_context_map 定位，或从 availableDomainContexts 选取 key/id 重试；查看全部时请省略 contextRef。`;
    const availableDomainContexts = document.entities
      .filter(
        (entity) => entity.category === 'context' && entity.kind === 'domain',
      )
      .map(({ id, key, label }) => ({ id, key, label }));
    const value = { error, availableDomainContexts };
    return {
      text: JSON.stringify(value, null, 2),
      value,
      isError: true,
      failure: toolFailure(operation, {
        error,
        code: 'context.notFound',
        target: { kind: 'context', reference: ref, path: ['contextRef'] },
      }),
    };
  }
  const value = select(context?.id);
  return { text: JSON.stringify(value, null, 2), value };
}

/** Internal registry for MCP model tools; independent of the transport and SDK. */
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
          const result = await ports.commitOperator({
            operator: def.name,
            rationale: def.label,
            command,
            baseline: document,
          });
          if (!result.success) {
            if (result.operation && result.operation.status !== 'rejected')
              return {
                text: `${result.error}\n${JSON.stringify(result.operation)}`,
                value: result,
                isError: true,
                failure: toolFailure(def.name, {
                  ...result,
                  code:
                    result.operation.status === 'cancelled'
                      ? 'request.cancelled'
                      : result.code,
                }),
              };
            const repairHint =
              command.operator === 'grow_fulfillment'
                ? fulfillmentRepairHint(document, result)
                : undefined;
            return {
              text:
                `算子提交被拒绝：${result.error}` +
                (result.diagnostic
                  ? '\n' + JSON.stringify(result.diagnostic)
                  : '') +
                (repairHint ? '\n' + repairHint : ''),
              value: repairHint ? { ...result, repairHint } : result,
              isError: true,
              failure: toolFailure(def.name, result),
            };
          }
          if (result.operation?.status === 'unknown') {
            // A local session receipt is not proof of a durable write.
            const { operatorResult, receipt, ...pending } = result;
            const staged = result.operation.reason === 'STAGED';
            const value = {
              ...operatorResult,
              ...pending,
              ...projectWriteOutcome(
                staged && receipt
                  ? { ...receipt, saveStatus: 'staged' }
                  : undefined,
                'post-save',
                undefined,
              ),
              saveStatus: staged ? 'staged' : 'unknown',
            };
            return { text: JSON.stringify(value), value };
          }
          const { operatorResult, receipt, ...commit } = result;
          const changed = commit.appliedCommands.length > 0;
          const save: ModelWriteReceipt = {
            ...(receipt ?? {
              modelId: document.manifest.id,
              operator: command.operator,
              submittedRevision: commit.revision ?? null,
              targetStoryIds: changed ? writtenStoryIds(command) : [],
            }),
            saveStatus: changed
              ? (receipt?.saveStatus ?? 'saved')
              : 'unchanged',
          };
          const growth =
            def.name === 'grow_contract' || def.name === 'grow_fulfillment';
          const anchor =
            command.operator === 'trace_evidence'
              ? findEntityByRef(document, command.input.anchorEvidenceRef)?.id
              : undefined;
          const storyWrite =
            def.name === 'upsert_stories' ||
            def.name === 'spawn_variation_story';
          const check = async (): Promise<ReceiptSensorResult | undefined> => {
            try {
              const report = await ports.readSensorBlockers?.(save.receiptId);
              return storyWrite && report && 'issues' in report
                ? withRehearsalHints(report, document)
                : report;
            } catch {
              return { unavailableReason: 'check-error' };
            }
          };
          const [sensorBlockers, rehearsalDetails, pendingReview] =
            await Promise.all([
              check(),
              anchor || (growth && commit.createdIds.length)
                ? ports
                    .loadDocument()
                    .then((after) => {
                      const graph = createDomainGraph(after);
                      const contextId =
                        command.operator === 'grow_fulfillment' &&
                        save.saveStatus === 'saved' &&
                        commit.createdEntities.length
                          ? findEntityByRef(
                              document,
                              command.input.contractContextRef,
                            )?.id
                          : undefined;
                      const storyFollowUp =
                        contextId &&
                        document.stories.some(
                          (story) => story.primaryContextRef === contextId,
                        )
                          ? storyFollowUpFor(
                              graph,
                              contextId,
                              commit.createdEntities,
                            )
                          : undefined;
                      return {
                        ...stepRequirementsFor(
                          graph,
                          anchor ? [anchor] : commit.createdIds,
                        ),
                        ...(storyFollowUp && { storyFollowUp }),
                      };
                    })
                    .catch(() => undefined)
                : undefined,
              storyWrite
                ? ports
                    .loadDocument()
                    .then(pendingReviewFor)
                    .catch(() => undefined)
                : undefined,
            ]);
          const outcome = projectWriteOutcome(
            save,
            'post-save',
            sensorBlockers,
          );
          const value = {
            ...operatorResult,
            ...commit,
            ...outcome,
            ...(rehearsalDetails?.storyFollowUp && {
              agentConclusion: `${outcome.agentConclusion}${storyFollowUpConclusion}`,
            }),
            ...(def.name === 'grow_contract' && {
              fulfillmentHint:
                '从 fulfillmentRefs 选取同组 partyRoleRefs，按 contractContextRef 分组，每组一次 grow_fulfillment。独立请求放入 fulfillmentPairs，违约处置放入同级 breachOutcomes。请求与确认由双方分别负责。fulfillmentAction 仅填请求，callbackRoleRefs 仅供第三方回调。completionRule 默认绑定 request 和集合 confirmations。使用单条确认别名时声明完整 bindings，ref 指向确认 key。确认之间的 tracesTo 会形成确认链，独立义务的前置核验用规则绑定同笔上游凭证。' +
                '一张确认核销多笔申请时，确认指向申请的 tracesTo 用 cardinality.max="many"，反向才用 sourceCardinality。逾期仍须清偿的本金不得用 on_deadline 关闭。同截止日按天计逾期时，给该履约对填 settlementClock（确认上必填的实收时间字段）和逐笔核销的 completionRule。' +
                receiptClockHint,
            }),
            ...(command.operator === 'grow_fulfillment' &&
              command.input.breachOutcomes?.some(
                ({ breachRule }) => breachRule?.trigger.event === 'on_deadline',
              ) && { deadlineHint }),
            ...((growth || anchor) &&
              (rehearsalDetails ?? {
                requiredStepInputs: {},
                requiredStepObservations: {},
              })),
            ...(pendingReview && { pendingReview }),
          };
          return { text: JSON.stringify(value, null, 2), value };
        } catch (error) {
          if (error instanceof McpWriteOutcomeUnknownError) {
            const value = { error: error.message, operationStatus: 'unknown' };
            return { text: JSON.stringify(value), value, isError: true };
          }
          const failure = caughtToolFailure(def.name, error);
          return {
            text: `未取得算子结果：${failure.message}`,
            value: { error: failure.message, code: failure.code },
            isError: true,
            failure,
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
      name: MODEL_TOOL_NAMES.matchBusinessArchetype,
      label: '匹配业务范式与履约模式',
      description:
        '仅根据 summary 返回内置业务范式、履约模式、命中依据与待确认问题。此工具不读取工作区。',
      parameters: z.strictObject({ summary: z.string().trim().min(1) }),
      readOnly: true,
      run: async ({ summary }) => json(matchBusinessPatterns(summary)),
    }),
    define({
      name: MODEL_TOOL_NAMES.inspectContextMap,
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
      name: MODEL_TOOL_NAMES.inspectFulfillmentRequest,
      label: '查看履约请求与处置约定',
      description:
        '只读查看履约请求（可尚未配对）的时限、已建确认和多级处置分支。',
      readOnly: true,
      parameters: z.object({ requestRef: EntityRefSchema }).strict(),
      run: async ({ requestRef: ref }) => {
        const model = await ports.loadDocument();
        const graph = createDomainGraph(model);
        const requestRef = findEntityByRef(model, ref)?.id ?? ref;
        const pair = graph.fulfillmentPair(requestRef);
        if (pair === undefined) {
          const error = '没有找到该履约请求。';
          return {
            text: error,
            value: { error },
            isError: true,
            failure: toolFailure(MODEL_TOOL_NAMES.inspectFulfillmentRequest, {
              error,
              code: 'entity.notFound',
              target: { kind: 'entity', reference: ref, path: ['requestRef'] },
            }),
          };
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
    define({
      name: MODEL_TOOL_NAMES.searchModelEntities,
      label: '检索模型实体',
      description:
        '按业务 key、英文 name 或中文 label 模糊查找实体 UUID，也可按类别、种类和上下文筛选。默认最多返回 20 条，不返回完整模型。',
      parameters: entitySearchParameters,
      readOnly: true,
      run: async (input) =>
        json(searchModelEntities(await ports.loadDocument(), input)),
    }),
    define({
      name: MODEL_TOOL_NAMES.getAggregateTree,
      label: '查看领域聚合树',
      description: `读取领域根、父子路径、归属角色、全局角色与写权限。${domainContextGuidance}`,
      parameters: z.strictObject({ contextRef: EntityRefSchema.optional() }),
      readOnly: true,
      run: async ({ contextRef }) => {
        const document = await ports.loadDocument();
        return queryDomainContexts(
          MODEL_TOOL_NAMES.getAggregateTree,
          document,
          contextRef,
          (id) => [...aggregateTree(document, id).values()],
        );
      },
    }),
    define({
      name: MODEL_TOOL_NAMES.listDomainStories,
      label: '列出领域生命周期',
      description: `查看领域故事及其操作步骤。${domainContextGuidance}`,
      parameters: z.strictObject({ contextRef: EntityRefSchema.optional() }),
      readOnly: true,
      run: async ({ contextRef }) => {
        const document = await ports.loadDocument();
        return queryDomainContexts(
          MODEL_TOOL_NAMES.listDomainStories,
          document,
          contextRef,
          (id) =>
            (document.domainStories ?? []).filter(
              (story) => !id || story.contextRef === id,
            ),
        );
      },
    }),
    define({
      ...flowSearchTool,
      run: async (input) =>
        json(searchModelFlows(await ports.loadDocument(), input)),
    }),
    define({
      name: MODEL_TOOL_NAMES.inspectStory,
      label: '查看故事或旅程',
      description:
        '用 storyId 和 type 精确读取；领域故事和查阅故事返回原始记录。兼容仅用 storyId 查看履约故事或旅程，以及省略 storyId 返回原目录、分叉树和当前问题计数。可关闭解析或诊断。只有名称或 ID 未命中时，改用 search_model_flows 按业务标题检索或列目录，不猜 ID。',
      parameters: storyInspectionParameters,
      readOnly: true,
      run: async (input) =>
        json(inspectStory(await ports.loadDocument(), input)),
    }),
    define({
      name: MODEL_TOOL_NAMES.evaluateRuleOrScenario,
      label: '查看规则或试算场景',
      description:
        'rule 模式通过 ruleId 查看 CEL 规则与字段溯源，可传按绑定别名组织的 inputs 试算。scenario 模式通过 storyId 回放履约故事、旅程或领域故事，不写入模型。',
      parameters: evaluationParameters,
      readOnly: true,
      run: async (input) =>
        json(evaluateRuleOrScenario(await ports.loadDocument(), input)),
    }),
    define(flowRenamePreviewTool(ports)),
    ...operatorTools,
  ];
};
