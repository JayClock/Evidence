import type {
  AgentTurnFocus,
  InquiryFocus,
  RehearsalScope,
  WhatIfFocus,
} from '@evidence/desktop-contracts/agentIpc';
import { roleificationIntent } from '@evidence/desktop-contracts/canvas';
import {
  relationshipCapabilities,
  rehearsalPrefixPrompt,
  rehearsalRangeOf,
  type BusinessStoryProjection,
  type StoryScene,
  type DomainGraph,
} from '@evidence/model-core';
import {
  selectionOperators,
  type SelectionOperator,
} from '@evidence/model-session/view';
import {
  isRoleEntity,
  isContractContext,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
} from '@evidence/schema';

type IntentSuggestion = {
  title: string;
  prompt: string;
  focus?: AgentTurnFocus;
  readOnly?: true;
  rehearsal?: RehearsalScope;
};
const roleificationSuggestion = {
  title: roleificationIntent.label,
  prompt: roleificationIntent.prompt,
};

function selectionSuggestion(
  command: SelectionOperator,
  graph: DomainGraph,
): IntentSuggestion {
  if (command.operator === 'roleify_and_invert_dependency')
    return roleificationSuggestion;
  if (command.operator === 'upsert_entities') {
    const target = command.input.entities[0]?.references?.[0]?.targetRef;
    return target && graph.getEntity(target)?.category === 'role'
      ? { title: '澄清边界职责', prompt: '请澄清所选凭证与边界角色间的职责。' }
      : { title: '澄清标的物属性', prompt: '请核对所选凭证涉及的标的物属性。' };
  }
  const edge = command.input.relationships[0];
  if (edge?.kind === 'signs')
    return {
      title: '签约创建合同',
      prompt:
        '请用 upsert_relationships 将选中的终局提案指向合同。签约条款按值写入合同，保留渠道内的协商记录。',
    };
  if (
    edge?.sourceRef &&
    graph.getEntity(edge.sourceRef)?.kind === 'fulfillment_confirmation'
  )
    return {
      title: '澄清跨合同履约关系',
      prompt:
        '请核对所选履约确认间的业务依赖、提供方和引用方向，确认双方约定后再补齐跨合同履约关系。',
    };
  return {
    title: '澄清本轮协商条款',
    prompt: '请核对选中的报价或反要约回应了上一轮的哪些条款。',
  };
}
const multiSelectionSuggestion: IntentSuggestion = {
  title: '检查关系一致性',
  prompt: '请核对所选对象之间的业务关系与约束，并指出需要澄清的地方。',
};
const entitySuggestion: IntentSuggestion = {
  title: '澄清对象职责',
  prompt: '请读取所选对象，与我核对它在业务中的职责和关联。',
};
const fulfillmentPairSuggestion: IntentSuggestion = {
  title: '建立履约关系',
  prompt:
    '请核对所选履约请求和确认的业务含义、合同归属与完成条件，确认后再补齐履约关系。',
};
const expandContextSuggestion: IntentSuggestion = {
  title: '展开合约上下文',
  prompt:
    '请核对这个合约角色对应的外部协作约定，确认后再展开合约上下文并补齐核心合同与履约对。',
};
const whatIfSuggestions: readonly IntentSuggestion[] = [
  {
    title: '补齐违约补救分支',
    prompt:
      '请和我核对当前异常发生后谁向谁提出补救要求、如何确认完成，达成共识后再固化违约分支。',
  },
  {
    title: '质疑当前判定规则',
    prompt:
      '请和我核对当前判定是否符合双方实际约定。先澄清放行依据与确认凭据，获授权后再修订规则。',
  },
  {
    title: '探索违约与变化点',
    prompt: '请结合当前异常，核对违约约定、跨合同协作与可替换的确认方式。',
  },
];
const whatIfTriggerLabels = {
  missing_confirmation: '到期未交',
  late_confirmation: '超时确认',
  deficit: '量额不足',
  quality_failed: '结果不达标',
  missing_proof: '缺少佐证',
} satisfies Record<NonNullable<WhatIfFocus['triggerKind']>, string>;

function businessSuggestion(
  graph: DomainGraph,
  entity: EntityAST,
): IntentSuggestion | undefined {
  if (!isEvidenceEntity(entity)) return undefined;
  if (entity.kind === 'fulfillment_confirmation')
    return {
      title: '探索违约与变化点',
      prompt: '请核对这项履约的违约约定、跨合同协作与可替换的确认方式。',
    };
  if (
    entity.kind === 'other_evidence' &&
    graph.evidenceStageOf(entity) === 'fulfillment' &&
    (!entity.contextRef ||
      isContractContext(graph.getEntity(entity.contextRef))) &&
    !graph
      .outgoing(entity.id)
      .some(
        (edge) =>
          edge.terminalRemedyKind ||
          graph.getEntity(edge.targetRef)?.kind === 'fulfillment_request',
      )
  )
    return {
      title: '拆分为履约对',
      prompt:
        '请确认这张凭证对应的业务请求和交付事实，再用 upsert_entities 的 split_to_pair 形成履约对。',
    };
  return {
    title: '澄清权责与时限',
    prompt:
      '请先读取所选凭证，核对谁向谁主张什么、交付什么、何时算完成。本轮只提问，不修改模型。',
  };
}

function suggestionsFor(
  graph: DomainGraph,
  focus: InquiryFocus,
  engineeringLens: boolean,
): readonly IntentSuggestion[] {
  if (focus.kind === 'relationship') {
    const edge = graph.getRelationship(focus.edgeId);
    if (!edge) return [];
    return engineeringLens && relationshipCapabilities(graph, edge).canRoleify
      ? [roleificationSuggestion]
      : [
          {
            title: '澄清关系约束',
            prompt: '请根据所选关系的起止对象和业务约定，与我核对关系约束。',
          },
        ];
  }
  const entities = focus.nodeIds.flatMap((id) => graph.getEntity(id) ?? []);
  if (entities.length > 1) {
    const suggestions = selectionOperators(graph, entities).map((command) =>
      selectionSuggestion(command, graph),
    );
    if (suggestions.length) return suggestions;
    return entities.length === 2 &&
      entities.some(isFulfillmentRequest) &&
      entities.some(isFulfillmentConfirmation)
      ? [fulfillmentPairSuggestion]
      : [multiSelectionSuggestion];
  }
  const entity = entities[0];
  if (!entity) return [];
  if (
    isRoleEntity(entity) &&
    entity.kind === 'context' &&
    !graph
      .incoming(entity.id)
      .some(
        (edge) =>
          edge.kind === 'plays_role' &&
          isContractContext(graph.getEntity(edge.sourceRef)),
      )
  )
    return [expandContextSuggestion];
  const business = businessSuggestion(graph, entity);
  const suggestions = business ? [business] : [];
  if (
    engineeringLens &&
    entity.attributes?.some((attr) => attr.derivedByRuleRef)
  )
    suggestions.push({
      title: '抽离领域计算器',
      prompt:
        '请核对所选对象的派生字段、输入和计算规则。请将确认过的计算职责抽离为领域角色，记录输入、结果与推导规则。',
    });
  else if (engineeringLens && entity.kind === 'fulfillment_confirmation')
    suggestions.push({
      title: '补齐关键数据来源',
      prompt: '请核对这张确认中的关键字段和可验证的数据来源。',
    });
  return suggestions.length ? suggestions : [entitySuggestion];
}

function followupSuggestionsFor(
  graph: DomainGraph,
  focus: AgentTurnFocus,
  engineeringLens: boolean,
  story?: BusinessStoryProjection,
  scene?: StoryScene,
): readonly IntentSuggestion[] {
  if (focus.kind === 'what_if') return whatIfSuggestions;
  const progress = story?.prefixProgress;
  const rehearsal = rehearsalRangeOf(progress);
  const onReceipt =
    focus.kind === 'entities' &&
    focus.nodeIds.length === 1 &&
    focus.nodeIds[0] === scene?.activity.workObject.entityId;
  if (focus.kind !== 'canvas') {
    const spatial = suggestionsFor(graph, focus, engineeringLens);
    const slot = onReceipt
      ? scene?.gapSlots?.find(
          ({ category }) => engineeringLens || category === 'example',
        )
      : undefined;
    if (!story || !slot) return spatial.slice(0, 2);
    const suggestion = {
      title: slot.label,
      prompt: gapSlotPrompt(story.flowId, slot),
    };
    if (slot.category === 'modeling')
      return [{ ...suggestion, readOnly: true }, ...spatial.slice(0, 1)];
    if (
      rehearsal &&
      slot.stepSequence >= rehearsal.fromStep &&
      slot.stepSequence <= rehearsal.toStep
    )
      return [
        {
          ...suggestion,
          prompt:
            slot.stepSequence === rehearsal.fromStep
              ? suggestion.prompt
              : rehearsalPrefixPrompt(
                  story.flowId,
                  rehearsal.fromStep,
                  slot.stepSequence,
                ),
          rehearsal: {
            flowId: story.flowId,
            fromStep: rehearsal.fromStep,
            toStep: slot.stepSequence,
          },
        },
        ...spatial.slice(0, 1),
      ];
    return spatial.slice(0, 2);
  }
  if (graph.document.entities.length > 0 && !graph.document.stories.length)
    return [
      {
        title: '把当前骨架固化为首条业务流',
        prompt:
          '请按现有主线凭证及已知角色顺序调用 upsert_stories，为故事步骤补齐自洽的模拟时点、实例值和旁白。',
      },
      {
        title: '按自动推导流程逐项填平缺口',
        prompt:
          '请沿自动推导流程核对权责、确认凭证和数据来源，先澄清一个最影响业务闭环的缺口。',
      },
    ];
  if (story && rehearsal)
    return [
      {
        title: `为前 ${rehearsal.toStep} 步拟定模拟演练数据`,
        prompt: rehearsalPrefixPrompt(
          story.flowId,
          rehearsal.fromStep,
          rehearsal.toStep,
        ),
        rehearsal: { flowId: story.flowId, ...rehearsal },
      },
    ];
  const frontier = progress?.frontierStepSequence;
  if (
    story &&
    engineeringLens &&
    progress?.frontierCategory === 'modeling' &&
    frontier !== undefined
  ) {
    const slot = story.gapSlots.find(
      ({ stepSequence, category }) =>
        stepSequence === frontier && category === 'modeling',
    );
    return [
      {
        title: `澄清第 ${frontier} 步规范缺口`,
        prompt: slot
          ? gapSlotPrompt(story.flowId, slot)
          : `请只读核对当前业务流第 ${frontier} 步的模型规范缺口，不猜测或擅自补写。`,
        readOnly: true,
      },
    ];
  }
  return graph.document.entities.length === 0
    ? [
        {
          title: '描述业务流程起草',
          prompt:
            '请引导我描述这项业务的流转过程，先核对参与角色、关键凭证与主要履约闭环。',
        },
        {
          title: '导入业务文档自动成图与故事',
          prompt:
            '请引导我提供业务资料，根据原文起草可审阅的故事或旅程，配上模拟演练数据。',
        },
      ]
    : [
        {
          title: '全图一致性体检',
          prompt: '请对当前画布运行一致性体检，指出缺失的履约闭环。',
        },
        {
          title: '探索违约与异常分支',
          prompt: '请和我核对当前模型中未覆盖的违约与异常场景。',
        },
      ];
}

export function canvasSuggestionsFor(
  graph: DomainGraph,
  focus: AgentTurnFocus,
  engineeringLens: boolean,
  story?: BusinessStoryProjection,
  scene?: StoryScene,
): readonly IntentSuggestion[] {
  const suggestions = followupSuggestionsFor(
    graph,
    focus,
    engineeringLens,
    story,
    scene,
  );
  if (engineeringLens || story?.source !== 'authored' || !story.scenes.length)
    return suggestions;
  return [
    ...suggestions,
    {
      title: '探索第二例子',
      focus: { kind: 'canvas' },
      prompt: `请为业务流「${story.storyTitle}」（ID：${story.flowId}）探索第二个业务例子。先和我核对适合加入签约前协商，还是换一种履约方式，确认变化点后另写一个例子。`,
    },
  ];
}

export function gapSlotPrompt(
  flowId: string,
  {
    stepSequence,
    entityId,
    kind,
    suggestedPrompt,
  }: BusinessStoryProjection['gapSlots'][number],
) {
  const focus = {
    target: {
      kind: 'gap_slot',
      gapSlotFocus: { flowId, stepSequence, entityId, kind },
    },
  };
  return `请先调用 get_focus_context，传入 ${JSON.stringify(focus)}，读取目标步骤和当前缺口。${suggestedPrompt}`;
}

export function canvasFocusLabel(graph: DomainGraph, focus: AgentTurnFocus) {
  if (focus.kind === 'canvas') return '全局画布';
  if (focus.kind === 'what_if') {
    const label = graph.getEntity(focus.entityId)?.label ?? focus.entityId;
    const trigger = focus.triggerKind && whatIfTriggerLabels[focus.triggerKind];
    return `异常推演 · ${label}${trigger ? `（${trigger}）` : ''}`;
  }
  if (focus.kind === 'relationship')
    return graph.getRelationship(focus.edgeId)?.label ?? focus.edgeId;
  return focus.nodeIds.length === 1
    ? (graph.getEntity(focus.nodeIds[0])?.label ?? focus.nodeIds[0])
    : `已选 ${focus.nodeIds.length} 个对象`;
}
