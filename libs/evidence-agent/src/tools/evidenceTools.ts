import {
  createModelTools,
  MODEL_TOOL_NAMES,
  type ModelPatchRequest,
  type ModelPatchResult,
} from '@evidence-poc/evidence-tools';
export type {
  ModelPatchRequest,
  ModelPatchResult,
} from '@evidence-poc/evidence-tools';
import type {
  ExtensionAPI,
  ToolDefinition,
} from '@earendil-works/pi-coding-agent';
import {
  DomainIdSchema,
  evidenceStageOf,
  isEvidenceEntity,
  isParticipantEntity,
  JsonPatchSchema,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  applyModelPatches,
  buildKeyDataLedger,
  createDomainGraph,
  selectedNodeIdsOf,
  selectedEdgeIdOf,
  type ModelSelection,
} from '@evidence-poc/evidence-model-core';
import {
  annotateContractClauses,
  domainNounOf,
  parseBlueprint,
} from '@evidence-poc/evidence-ingestion';
import { z } from 'zod';
import {
  focusedMultiNodeContext,
  focusedEdgeContext,
} from './focusedSelectionContext.js';
import { focusedBusinessContext } from './focusedBusinessContext.js';
import { registerZodTool } from './registerZodTool.js';
import type { WhatIfFocusContext } from '../story/whatIfFocusContext.js';

import {
  checkNativeApiSensor,
  type SensorReport,
} from '@evidence-poc/evidence-agent-sensors';

const nonEmptyText = (description?: string) =>
  (description === undefined
    ? z.string()
    : z.string().describe(description)
  ).min(1);

const apiDiffParameters = z
  .object({
    proposedPatches: JsonPatchSchema.optional(),
  })
  .strict();
const syncApiParameters = z.object({ rationale: nonEmptyText() }).strict();
const sensorParameters = z
  .object({
    scope: DomainIdSchema.describe(
      '可选的上下文 ID；省略则只做一致性检查。',
    ).optional(),
  })
  .strict();
const focusedParameters = z
  .object({
    nodeRefs: DomainIdSchema.array().min(1).optional(),
    edgeRef: DomainIdSchema.optional(),
  })
  .strict()
  .refine(
    (input) => !(input.edgeRef && input.nodeRefs),
    '请指定节点集合或一条关系。',
  );
const clauseParameters = z
  .object({
    text: nonEmptyText('协议或合同原文，整段粘贴，不需要预先分句。'),
  })
  .strict();
const blueprintParameters = z
  .object({
    table: nonEmptyText(
      'Markdown 表格或 CSV，表头至少包含「业务凭证 / 凭证」列。',
    ),
    modelName: z.string().describe('模型名称。').optional(),
  })
  .strict();
/** What the canvas is showing right now, for selection-aware answers. */
export interface CanvasContext {
  projectRoot: string;
  modelId?: string;
  selection: ModelSelection;
  selectedEntities: readonly {
    nodeId: string;
    label: string;
    category: string;
    kind: string;
    contextRef?: string;
  }[];
  selectedRelationship?: {
    edgeId: string;
    kind: string;
    label: string;
    sourceRef: string;
    targetRef: string;
  };
}

export interface EvidenceToolsHandlers {
  /** Runs the sensors and returns their verdict. */
  runSensors: (input: {
    modelRoot: string;
    scope?: string;
    signal?: AbortSignal;
  }) => Promise<SensorReport>;
  /** Submits a patch to the host's atomic model writer. */
  applyModelPatch: (patch: ModelPatchRequest) => Promise<ModelPatchResult>;
  /** Reads the current selection from the canvas. */
  getCanvasContext: () => Promise<CanvasContext>;
  /** The verified story hypothesis pinned to the current interview turn. */
  getWhatIfContext?: () => WhatIfFocusContext | undefined;
  /**
   * Reads the model the operators resolve references against.
   *
   * An operator names the root contract or the breached request itself, so it
   * needs the current tree rather than a guessed id.
   */
  loadBaseDocument?: () => Promise<DomainModelDocument | undefined>;
  refreshApi?: () => Promise<void>;
  loadDocument: () => Promise<DomainModelDocument>;
  /** Absolute path of `.evidence/model` for this project. */
  modelRoot: string;
}

export const TOOL_NAMES = {
  getApiDiff: 'get_api_diff',
  syncApiProjection: 'sync_api_projection',
  runSensors: 'run_sensors',
  ...MODEL_TOOL_NAMES,
  getCanvasFocusContext: 'get_canvas_focus_context',
  annotateContractClauses: 'annotate_contract_clauses',
  readServiceBlueprint: 'read_service_blueprint',
} as const;

const textResult = <T>(value: T, text: string) => ({
  content: [{ type: 'text' as const, text }],
  details: value,
});

/**
 * Builds the tools that turn the desktop into the agent's hands and eyes.
 *
 * They are registered as Pi extension factories so the model can call them
 * mid-conversation: read the canvas, run the sensors, then patch the model
 * through the same transactional session a human edit uses.
 */
export const createEvidenceToolsExtension =
  (handlers: EvidenceToolsHandlers) =>
  (pi: ExtensionAPI): void => {
    for (const tool of createModelTools(handlers, 'agent')) {
      registerZodTool(pi, {
        name: tool.name,
        label: tool.label,
        description: tool.description,
        parameters: tool.parameters,
        executionMode: tool.annotations.readOnlyHint
          ? 'parallel'
          : 'sequential',
        execute: async (_id, input) => {
          const whatIf = handlers.getWhatIfContext?.();
          if (
            tool.name === TOOL_NAMES.record_breach_outcome &&
            whatIf &&
            input.requestRef === whatIf.request.id
          ) {
            const anchor = input.forkSource;
            if (
              anchor &&
              (anchor.storyId !== whatIf.forkSource.storyId ||
                anchor.stepId !== whatIf.forkSource.stepId)
            ) {
              const error = '违约分支的起点与当前推演步骤不一致。';
              return { ...textResult({ error }, error), isError: true };
            }
            input = { ...input, forkSource: whatIf.forkSource };
          }
          const result = await tool.run(input);
          return {
            ...textResult(result.value, result.text),
            ...(result.isError ? { isError: true } : {}),
          };
        },
      });
    }

    registerZodTool(pi, {
      name: TOOL_NAMES.getApiDiff,
      label: '查看 API 增量',
      description:
        '只读比对当前画布与会话基线；可试算补丁，不修改模型或发布基线。',
      parameters: apiDiffParameters,
      execute: async (_id, params) => {
        const current = await handlers.loadDocument();
        const proposed = applyModelPatches(
          current,
          params.proposedPatches ?? [],
        );
        const base =
          params.proposedPatches === undefined
            ? await handlers.loadBaseDocument?.()
            : current;
        const outcome = await checkNativeApiSensor({
          currentDocument: proposed,
          ...(base === undefined ? {} : { baseDocument: base }),
        });
        return textResult(
          outcome,
          outcome.diff === null
            ? '当前没有比较基线；仅返回当前 API 检查结果。'
            : outcome.diff.changelog,
        );
      },
    });
    registerZodTool(pi, {
      name: TOOL_NAMES.syncApiProjection,
      label: '刷新 API 草稿',
      description:
        '重新投影当前模型并刷新诊断；不写盘、不补造接口、不确认破坏性变更。',
      parameters: syncApiParameters,
      execute: async (_id, params) => {
        await handlers.refreshApi?.();
        const current = await handlers.loadDocument();
        const base = await handlers.loadBaseDocument?.();
        const outcome = await checkNativeApiSensor({
          currentDocument: current,
          ...(base === undefined ? {} : { baseDocument: base }),
        });
        return textResult(
          outcome,
          `${params.rationale}\n${JSON.stringify(outcome.summary)}`,
        );
      },
    });
    registerZodTool(pi, {
      name: TOOL_NAMES.runSensors,
      label: '运行质量传感器',
      description:
        '运行质量传感器（一致性、关键数据台账）并返回阻塞与警告项。修改模型后必须调用它确认没有留下虚假胜利。',
      parameters: sensorParameters,
      execute: async (_toolCallId, params, signal) => {
        const report = await handlers.runSensors({
          modelRoot: handlers.modelRoot,
          ...(params.scope === undefined ? {} : { scope: params.scope }),
          ...(signal === undefined ? {} : { signal }),
        });

        return textResult(
          report,
          JSON.stringify(
            {
              passed: report.passed,
              isStageGateReady: report.isStageGateReady,
              blockCount: report.blockCount,
              warnCount: report.warnCount,
              decisionOwed: report.keyDataSummary.decisionOwedCount,
              issues: report.issues,
            },
            null,
            2,
          ),
        );
      },
    });

    registerZodTool(pi, {
      name: TOOL_NAMES.getCanvasFocusContext,
      label: '读取画布选区的业务上下文',
      description:
        '读取本轮选区，或指定 nodeRefs / edgeRef。单节点返回深度业务诊断，多节点返回直连边、合同归属及候选算子，关系返回两端、基数与反转依赖建议。异常推演返回当前请求的触发情境、判定及故事分支起点。',
      parameters: focusedParameters,
      execute: async (_id, { nodeRefs, edgeRef }) => {
        const [canvas, document] = await Promise.all([
          handlers.getCanvasContext(),
          handlers.loadDocument(),
        ]);
        const graph = createDomainGraph(document);
        const edgeId =
          edgeRef ?? (nodeRefs ? null : selectedEdgeIdOf(canvas.selection));
        const missing = (ref: string) => ({
          ...textResult(
            { ref, missing: true },
            `选区对象 ${ref} 已不存在，请重新选择。`,
          ),
          isError: true,
        });
        if (edgeId) {
          const edge = graph.getRelationship(edgeId);
          if (!edge) return missing(edgeId);
          const context = {
            selection: canvas.selection,
            ...focusedEdgeContext(graph, edge),
          };
          return textResult<unknown>(context, JSON.stringify(context));
        }
        const refs = [
          ...new Set(nodeRefs ?? selectedNodeIdsOf(canvas.selection)),
        ];
        const entities = [];
        for (const id of refs) {
          const entity = graph.getEntity(id);
          if (!entity) return missing(id);
          entities.push(entity);
        }
        if (entities.length > 1) {
          const context = {
            selection: canvas.selection,
            ...focusedMultiNodeContext(graph, entities),
          };
          return textResult<unknown>(context, JSON.stringify(context));
        }
        const entity = entities[0];
        const ref = entity?.id ?? null;
        const whatIf = handlers.getWhatIfContext?.();
        const context = {
          selection: canvas.selection,
          ...(whatIf?.request.id === ref && { whatIf }),
          entity:
            entity === undefined
              ? null
              : {
                  id: entity.id,
                  label: entity.label,
                  category: entity.category,
                  kind: entity.kind,
                  attributes: entity.attributes,
                  ...('contextRef' in entity
                    ? { contextRef: entity.contextRef }
                    : {}),
                  ...(isEvidenceEntity(entity)
                    ? { responsibleRoleRef: entity.responsibleRoleRef }
                    : {}),
                },
          flowReadiness: isEvidenceEntity(entity)
            ? focusedBusinessContext(graph, entity)
            : null,
          keyData:
            ref === null
              ? []
              : buildKeyDataLedger(document).entries.filter(
                  (entry) => entry.entityRef === ref,
                ),
          evidences: document.entities
            .filter(isEvidenceEntity)
            .map((evidence) => ({
              id: evidence.id,
              label: evidence.label,
              stage: evidenceStageOf(evidence),
            })),
          participants: document.entities
            .filter(isParticipantEntity)
            .map(({ id, label, kind, contextRef }) => ({
              id,
              label,
              kind,
              contextRef,
            })),
          contexts: document.entities
            .filter((entity) => entity.category === 'context')
            .map(({ id, label, kind }) => ({ id, label, kind })),
        };
        return textResult<unknown>(context, JSON.stringify(context));
      },
    });

    registerZodTool(pi, {
      name: TOOL_NAMES.annotateContractClauses,
      label: '读一份协议的条款分类',
      description:
        '把协议原文分为业务逻辑、领域逻辑和纯法务条款，并标出可供后续编写派生规则的计算条款。',
      parameters: clauseParameters,
      execute: async (_toolCallId, params) => {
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

        return textResult(summary, JSON.stringify(summary, null, 2));
      },
    });

    registerZodTool(pi, {
      name: TOOL_NAMES.readServiceBlueprint,
      label: '读一张服务蓝图',
      description:
        '把「阶段 / 活动 / 凭证 / 当事人 / 标的物」的服务蓝图表格读成履约草稿，返回凭证、成对履约与缺口。没有合同可读时，用它把业务流程转成模型骨架。',
      parameters: blueprintParameters,
      execute: async (_toolCallId, params) => {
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
            ...textResult(failure, `蓝图读不出来：${parsed.error}`),
            isError: true,
          };
        }

        const summary = {
          contexts: parsed.draft.contexts.map((context) => ({
            id: context.id,
            label: context.label,
            kind: context.kind,
          })),
          evidences: parsed.draft.evidences.map((evidence) => ({
            id: evidence.id,
            label: evidence.label,
            kind: evidence.kind,
            contextRef: evidence.contextRef,
          })),
          pairs: parsed.draft.fulfillmentPairs.map((pair) => pair.label),
          things: parsed.draft.things.map((thing) => thing.label),
          issues: parsed.issues.map((issue) => issue.message),
        };

        return textResult(summary, JSON.stringify(summary, null, 2));
      },
    });
  };

/** The tool definitions the extension registers, for list-based registration. */
export const evidenceToolNames: readonly string[] = Object.values(TOOL_NAMES);

export type EvidenceToolDefinition = ToolDefinition;
