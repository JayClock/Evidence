export type FlowGapKind =
  | 'missing_role'
  | 'missing_confirmation'
  | 'missing_as_of'
  | 'missing_data_source'
  | 'missing_required_value'
  | 'missing_breach';

export interface FlowGapSlot {
  readonly slotId: string;
  readonly stepSequence: number;
  readonly entityId: string;
  readonly kind: FlowGapKind;
  readonly label: string;
  readonly suggestedPrompt: string;
}

export type FlowStepStatus = 'compiled' | 'frontier' | 'waiting_upstream';
export interface FlowPrefixProgress {
  readonly compiledCount: number;
  readonly totalCount: number;
  readonly frontierStepSequence?: number;
}

/** Downstream compilers may supply their exact result without creating a reverse dependency. */
export interface FlowReadinessInput {
  readonly storyId: string;
  readonly compiledPrefixLength: number;
  readonly frontierStepSequence?: number;
  readonly steps: readonly {
    readonly stepSequence: number;
    readonly status: FlowStepStatus;
    readonly ownGaps: readonly {
      readonly kind: string;
      readonly message: string;
      readonly fieldName?: string;
    }[];
  }[];
}

const labels: Record<FlowGapKind, string> = {
  missing_role: '补齐经办角色',
  missing_confirmation: '补齐确认凭证',
  missing_as_of: '补齐业务时点',
  missing_data_source: '澄清数据来源或前置依据',
  missing_required_value: '补齐验收示例字段',
  missing_breach: '澄清违约处置',
};

export function flowGapSlot(
  flowId: string,
  step: { sequence: number; entityId: string; entityLabel: string },
  kind: FlowGapKind,
  detail: string,
  fieldName?: string,
): FlowGapSlot {
  const subject = fieldName ? `${labels[kind]} · ${fieldName}` : labels[kind];
  return {
    slotId: `${flowId}:${step.sequence}:${kind}:${fieldName ?? detail}`,
    stepSequence: step.sequence,
    entityId: step.entityId,
    kind,
    label: subject,
    suggestedPrompt: `请围绕第 ${step.sequence} 步《${step.entityLabel}》${subject}：${detail}。先确认缺失的业务事实，不要猜测或擅自补写。`,
  };
}

export function acceptanceGapKind(kind: string): FlowGapKind {
  switch (kind) {
    case 'missing_as_of':
      return 'missing_as_of';
    case 'missing_required_input':
    case 'invalid_example_attribute':
      return 'missing_required_value';
    default:
      return 'missing_data_source';
  }
}
