import type { StepHardeningStatus } from './storyReview.js';

export type FlowGapKind =
  | 'assumption'
  | 'delivery_hardening'
  | 'missing_role'
  | 'missing_confirmation'
  | 'missing_time_attribute'
  | 'missing_as_of'
  | 'missing_data_source'
  | 'missing_required_value'
  | 'invalid_example_attribute'
  | 'missing_breach'
  | 'unbound_route'
  | 'missing_causal_dependency'
  | 'unresolvable_derivation';

export type FlowGapCategory =
  | 'modeling'
  | 'example'
  | 'assumption'
  | 'hardening';

export interface FlowGapSlot {
  readonly slotId: string;
  readonly stepSequence: number;
  readonly entityId: string;
  readonly kind: FlowGapKind;
  readonly category: FlowGapCategory;
  readonly label: string;
  readonly suggestedPrompt: string;
}

export type FlowStepStatus =
  | 'compiled'
  | 'fragment'
  | 'frontier'
  | 'waiting_upstream';
export interface FlowPrefixProgress {
  readonly compiledCount: number;
  readonly totalCount: number;
  readonly frontierStepSequence?: number;
  readonly frontierCategory?: FlowGapCategory;
  readonly modelingReadyPrefixLength?: number;
  readonly rehearsalRange?: { fromStep: number; toStep: number };
}

/** Downstream compilers may supply their exact result without creating a reverse dependency. */
export interface FlowReadinessInput {
  readonly storyId: string;
  readonly compiledPrefixLength: number;
  readonly frontierStepSequence?: number;
  readonly frontierCategory?: FlowGapCategory;
  readonly modelingReadyPrefixLength: number;
  readonly steps: readonly {
    readonly stepSequence: number;
    readonly status: FlowStepStatus;
    readonly hardeningStatus?: StepHardeningStatus;
    readonly ownGaps: readonly {
      readonly kind: string;
      readonly category: FlowGapCategory;
      readonly message: string;
      readonly fieldName?: string;
    }[];
  }[];
}

const labels: Record<FlowGapKind, string> = {
  assumption: '确认业务假设',
  delivery_hardening: '等待契约校验',
  missing_role: '补齐经办角色',
  missing_confirmation: '补齐确认凭证',
  missing_time_attribute: '补齐标准时间属性',
  missing_as_of: '设定演练时点',
  missing_data_source: '澄清数据来源或前置依据',
  missing_required_value: '拟定演练示例值',
  invalid_example_attribute: '修正演练示例值',
  missing_breach: '澄清违约处置',
  unbound_route: '澄清交付路由',
  missing_causal_dependency: '澄清前置凭证依据',
  unresolvable_derivation: '澄清派生规则',
};

export function modelingGapKind(gap: string): FlowGapKind {
  if (
    /responsibleRoleRef|two distinct Party Roles|责任角色|当事方角色/u.test(gap)
  )
    return 'missing_role';
  if (
    /associated with at least one Fulfillment Confirmation|必须通过引用关联履约确认/u.test(
      gap,
    )
  )
    return 'missing_confirmation';
  if (/business time role|必须声明业务时标/u.test(gap))
    return 'missing_time_attribute';
  if (/breach flow|compensation|escalation|违约补偿|争议升级/u.test(gap))
    return 'missing_breach';
  return 'missing_data_source';
}

export function flowGapSlot(
  flowId: string,
  step: { sequence: number; entityId: string; entityLabel: string },
  kind: FlowGapKind,
  detail: string,
  fieldName?: string,
): FlowGapSlot {
  const subject = fieldName ? `${labels[kind]} · ${fieldName}` : labels[kind];
  const category =
    kind === 'assumption'
      ? 'assumption'
      : kind === 'delivery_hardening'
        ? 'hardening'
        : kind === 'missing_as_of' ||
            kind === 'missing_required_value' ||
            kind === 'invalid_example_attribute'
          ? 'example'
          : 'modeling';
  return {
    slotId: `${flowId}:${step.sequence}:${kind}:${fieldName ?? detail}`,
    stepSequence: step.sequence,
    entityId: step.entityId,
    kind,
    category,
    label: subject,
    suggestedPrompt:
      category === 'assumption' || category === 'hardening'
        ? ''
        : category === 'example'
          ? `请基于当前模型规范，为第 ${step.sequence} 步《${step.entityLabel}》拟定模拟演练数据（${subject}：${detail}），通过 upsert_story_step 暂存供我审阅。标注为模拟演练样本，不得修改模型规范或新增规则。`
          : `请围绕第 ${step.sequence} 步《${step.entityLabel}》${subject}：${detail}。只读澄清缺失的模型规范，请业务方确认，不要猜测或擅自补写。`,
  };
}

export function acceptanceGapKind(kind: string): FlowGapKind {
  switch (kind) {
    case 'assumption':
    case 'delivery_hardening':
    case 'missing_as_of':
    case 'invalid_example_attribute':
    case 'unbound_route':
    case 'missing_causal_dependency':
    case 'unresolvable_derivation':
      return kind;
    case 'missing_required_input':
      return 'missing_required_value';
    default:
      return 'missing_data_source';
  }
}

export function rehearsalRangeOf(progress: FlowPrefixProgress | undefined) {
  return progress?.rehearsalRange;
}

export function rehearsalPrefixPrompt(
  flowId: string,
  fromStep: number,
  toStep: number,
): string {
  const range =
    fromStep === toStep ? `${fromStep}` : `${fromStep} 至 ${toStep}`;
  return `请读取业务流 ${JSON.stringify(flowId)}，为第 ${range} 步补齐自洽的模拟演练数据。核对前置凭证与现有规则，按故事顺序补齐 ISO 演练时点（asOf）、必填 values 和相应旁白，保留已有有效数据。使用 upsert_story_step 更新原始故事步骤，标注为模拟演练样本。`;
}
