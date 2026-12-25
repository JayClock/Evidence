import { isRecord } from '@evidence/schema';

type Fields = Record<string, unknown>;

export type SensorOutcome = {
  revision?: number;
  kind: 'blocked' | 'no-blockers' | 'unavailable';
  issues: readonly Fields[];
  blockCount: number;
  unlistedCount: number;
  detail?: string;
};

const checkActions: Readonly<Record<string, string>> = {
  'receipt-not-found': '找不到原写入记录，请检查当前模型。',
  'receipt-superseded': '模型已更新，请重新检查。',
  'revision-mismatch': '检查版本与保存版本不一致，请重查。',
  'unverified-revision': '无法核对检查版本，请重查。',
  'sensors-unavailable': '部分检查未完成，请重查。',
  'blocking-issues-incomplete': '部分检查未完成，请重查。',
};

export function modelRevision(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : undefined;
}

export function readSensorOutcome(
  kind: 'direct' | 'recheck' | 'post-save',
  result: Fields,
  receiptId?: unknown,
): SensorOutcome {
  const direct = kind === 'direct';
  const check = isRecord(result.check) ? result.check : undefined;
  const revision =
    modelRevision(
      direct ? result.documentRevision : result.submittedRevision,
    ) ?? (kind === 'post-save' ? modelRevision(result.revision) : undefined);
  const report = direct
    ? result
    : isRecord(result.sensorBlockers)
      ? result.sensorBlockers
      : undefined;
  const reason = typeof check?.reasonCode === 'string' ? check.reasonCode : '';
  const action = Object.hasOwn(checkActions, reason)
    ? checkActions[reason]
    : undefined;
  const unchecked = (detail = '请重新检查。'): SensorOutcome => ({
    revision,
    kind: 'unavailable',
    issues: [],
    blockCount: 0,
    unlistedCount: 0,
    detail,
  });
  if (
    kind === 'recheck' &&
    typeof receiptId === 'string' &&
    result.receiptId !== receiptId
  )
    return unchecked('找不到对应的写入记录，请检查当前模型。');
  if (reason === 'receipt-superseded' || reason === 'receipt-not-found')
    return unchecked(action);
  if (kind === 'recheck' || (kind === 'post-save' && check)) {
    const checked = modelRevision(check?.checkedRevision);
    if (revision === undefined || checked === undefined)
      return unchecked(action ?? checkActions['unverified-revision']);
    if (revision !== checked)
      return unchecked(checkActions['revision-mismatch']);
  }
  if (result.checkStatus === 'unavailable') return unchecked(action);
  const issues: readonly unknown[] | undefined = Array.isArray(report?.issues)
    ? report.issues
    : undefined;
  const findings: Fields[] = [];
  let blocks = 0;
  let unavailableBlocks = 0;
  let invalid = false;
  let unavailable = false;
  for (const issue of issues ?? []) {
    if (!isRecord(issue)) {
      invalid = true;
      continue;
    }
    const blocking =
      issue.severity === 'block' || (!direct && issue.severity === undefined);
    if (issue.code === 'SENSOR_UNAVAILABLE') {
      unavailable = true;
      if (blocking) unavailableBlocks++;
      continue;
    }
    if (!blocking && issue.severity !== 'warn' && issue.severity !== 'info') {
      invalid = true;
      continue;
    }
    findings.push(issue);
    if (blocking) blocks++;
  }
  const reportedCount = modelRevision(report?.blockCount);
  const reportedBlocks = (reportedCount ?? 0) - unavailableBlocks;
  const blockCount = Math.max(blocks, reportedBlocks);
  const incomplete =
    reason === 'blocking-issues-incomplete' ||
    report?.unavailable === true ||
    (Array.isArray(report?.unavailableSensors) &&
      report.unavailableSensors.length > 0) ||
    unavailable ||
    invalid;
  if (blockCount > 0 || (result.checkStatus === 'blocked' && !incomplete))
    return {
      revision,
      kind: 'blocked',
      issues: findings,
      blockCount,
      unlistedCount: Math.max(0, reportedBlocks - blocks),
      detail: incomplete ? checkActions['sensors-unavailable'] : undefined,
    };
  const hasReport =
    issues !== undefined ||
    (direct && report?.issues === undefined && reportedCount === 0);
  if (
    incomplete ||
    report?.passed === false ||
    ((direct || kind === 'recheck' || check) &&
      (!hasReport || revision === undefined)) ||
    (!direct && result.checkStatus !== 'no-blockers')
  )
    return unchecked(action);
  return {
    revision,
    kind: 'no-blockers',
    issues: findings,
    blockCount,
    unlistedCount: 0,
  };
}
