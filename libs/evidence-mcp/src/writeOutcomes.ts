import type {
  ModelOperatorName,
  OperatorCommand,
} from '@evidence/model-session/contracts';

export type SaveStatus = 'saved' | 'unchanged' | 'staged';

export interface ModelWriteReceipt {
  readonly receiptId?: string;
  readonly modelId: string;
  readonly operator: ModelOperatorName;
  readonly submittedRevision: number | null;
  readonly targetStoryIds: readonly string[];
  readonly saveStatus: SaveStatus;
}

export interface StoryReplayEvidence {
  readonly storyId: string;
  readonly compiledPrefixLength: number;
  readonly totalSteps: number;
}

const checkReasons = {
  'missing-report': { message: '没有收到检查报告。', retryable: true },
  'check-error': { message: '检查未能执行，请稍后只重查。', retryable: true },
  'invalid-report': { message: '检查报告格式无效。', retryable: true },
  'unverified-revision': {
    message: '无法确认检查对应提交修订。',
    retryable: true,
  },
  'revision-mismatch': {
    message: '检查报告与提交修订不一致。',
    retryable: true,
  },
  'sensors-unavailable': { message: '有检查项未能执行。', retryable: true },
  'receipt-not-found': {
    message: '当前会话没有此写入回执。',
    retryable: false,
  },
  'receipt-superseded': {
    message: '当前模型已不在该回执的提交修订。',
    retryable: false,
  },
  'blocking-issues': { message: '检查发现阻断。', retryable: false },
  'blocking-issues-incomplete': {
    message: '检查发现阻断，且还有检查项未能执行。',
    retryable: true,
  },
} as const;

type CheckReason = keyof typeof checkReasons;
export type CheckFailure = Exclude<
  CheckReason,
  'blocking-issues' | 'blocking-issues-incomplete'
>;

export type ReceiptSensorResult =
  | { unavailableReason: CheckFailure; documentRevision?: number }
  | {
      blockCount: number;
      issues: readonly unknown[];
      documentRevision?: number;
      unavailable?: boolean;
      storyRehearsals?: readonly StoryReplayEvidence[];
    };

export function writtenStoryIds(command: OperatorCommand): readonly string[] {
  if (command.operator === 'spawn_variation_story')
    return [
      command.input.story.id,
      ...(command.input.journey ? [command.input.journey.id] : []),
    ];
  if (command.operator === 'rename_flow') {
    const { rename } = command.input;
    return [rename.mode === 'id' ? rename.newId : rename.source.id];
  }
  if (command.operator !== 'upsert_stories') return [];
  const ids = new Set<string>();
  for (const item of command.input.stories ?? []) {
    const id =
      item.story?.id ??
      (item.kind === 'fulfillment' ? item.storyId : undefined);
    if (id !== undefined) ids.add(id);
  }
  for (const { id } of command.input.journeys ?? []) ids.add(id);
  for (const { id } of command.input.descriptions ?? []) ids.add(id);
  return [...ids];
}

export function projectWriteOutcome(
  receipt: ModelWriteReceipt | undefined,
  stage: 'post-save' | 'recheck',
  inspection: ReceiptSensorResult | undefined,
) {
  const checkedRevision = inspection?.documentRevision ?? null;
  const submittedRevision = receipt?.submittedRevision ?? null;
  const report =
    inspection && 'blockCount' in inspection ? inspection : undefined;
  const mismatch: CheckFailure | undefined =
    inspection && 'unavailableReason' in inspection
      ? inspection.unavailableReason
      : !report
        ? 'missing-report'
        : submittedRevision === null || checkedRevision === null
          ? 'unverified-revision'
          : checkedRevision !== submittedRevision
            ? 'revision-mismatch'
            : undefined;
  const matchingReport = mismatch ? undefined : report;
  const blocked = (matchingReport?.blockCount ?? 0) > 0;
  const reasonCode: CheckReason | undefined =
    mismatch ??
    (blocked
      ? matchingReport?.unavailable
        ? 'blocking-issues-incomplete'
        : 'blocking-issues'
      : matchingReport?.unavailable
        ? 'sensors-unavailable'
        : undefined);
  const checkStatus = blocked
    ? 'blocked'
    : reasonCode
      ? 'unavailable'
      : 'no-blockers';
  const reason = reasonCode && checkReasons[reasonCode];

  const ids = receipt?.targetStoryIds ?? [];
  const evidence = new Map<string, StoryReplayEvidence | null | undefined>();
  if (ids.length && matchingReport?.storyRehearsals?.length) {
    for (const id of ids) evidence.set(id, undefined);
    for (const item of matchingReport.storyRehearsals) {
      if (!evidence.has(item.storyId)) continue;
      const previous = evidence.get(item.storyId);
      if (previous === undefined) evidence.set(item.storyId, item);
      // Exact repeats are idempotent; conflicting copies are not proof.
      else if (
        previous &&
        (previous.totalSteps !== item.totalSteps ||
          previous.compiledPrefixLength !== item.compiledPrefixLength)
      )
        evidence.set(item.storyId, null);
    }
  }
  const targets = ids.map((storyId) => {
    const item = evidence.get(storyId);
    if (
      !item ||
      item.totalSteps <= 0 ||
      item.compiledPrefixLength > item.totalSteps
    )
      return { storyId, status: 'unverified' as const };
    const { compiledPrefixLength, totalSteps } = item;
    return {
      storyId,
      status:
        compiledPrefixLength === totalSteps
          ? ('passed' as const)
          : compiledPrefixLength > 0
            ? ('partial' as const)
            : ('unverified' as const),
      compiledPrefixLength,
      totalSteps,
    };
  });
  const rehearsals =
    checkedRevision === null
      ? []
      : targets.flatMap((target) =>
          target.status === 'passed'
            ? [
                {
                  storyId: target.storyId,
                  totalSteps: target.totalSteps,
                  documentRevision: checkedRevision,
                  kind: 'offline-replay' as const,
                },
              ]
            : [],
        );
  const replayStatus = !receipt
    ? 'unverified'
    : !targets.length
      ? 'not-applicable'
      : rehearsals.length === targets.length
        ? 'passed'
        : rehearsals.length ||
            targets.some(({ status }) => status === 'partial')
          ? 'partial'
          : 'unverified';
  const saveText =
    receipt?.saveStatus === 'saved'
      ? reason
        ? '改动已保存。'
        : ''
      : receipt?.saveStatus === 'unchanged'
        ? '没有模型变更。'
        : receipt?.saveStatus === 'staged'
          ? '改动已暂存，尚未确认保存。'
          : '本次写入结果尚未确认。';
  const replayText =
    replayStatus === 'passed'
      ? `${targets.length} 个目标故事已完成离线回放。`
      : replayStatus === 'partial'
        ? `目标故事回放不完整（${rehearsals.length}/${targets.length} 个完成）。`
        : targets.length
          ? '目标故事的完整回放尚未核实。'
          : '';
  return {
    ...receipt,
    checkStatus,
    check: {
      stage,
      checkedRevision,
      ...(reason && { reasonCode, reason: reason.message }),
      retryable: reason?.retryable ?? false,
    },
    sensorBlockers: matchingReport
      ? {
          blockCount: matchingReport.blockCount,
          issues: matchingReport.issues,
          ...(matchingReport.unavailable && { unavailable: true }),
        }
      : { unavailable: true },
    replay: { status: replayStatus, targets },
    ...(rehearsals.length > 0 && { rehearsals }),
    agentConclusion: saveText + (reason?.message ?? '') + replayText,
  };
}
