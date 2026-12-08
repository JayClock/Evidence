import type { RouteNegativeCase } from '@evidence-poc/desktop-contracts/delivery';
import { equalJsonData } from '@evidence-poc/evidence-schema';
import {
  parseResponsePath,
  readResponseField,
} from '@evidence-poc/evidence-fulfillment';

interface NegativeSpecRow {
  label: '调用身份' | '入参变异' | '前置状态' | '拒收结果';
  field?: string;
  value: string;
  note?: string;
}

type RequestBody = Readonly<Record<string, unknown>>;

function responseField(item: RouteNegativeCase, field: string) {
  const direct = readResponseField(item.responseBody, field);
  const details = readResponseField(
    readResponseField(item.responseBody, 'details'),
    field,
  );
  if (direct != null || details != null) return direct ?? details;
  let nested: unknown;
  for (const [path, value] of Object.entries(item.assertions ?? {})) {
    const keys = parseResponsePath(path);
    if (keys.length === 1 && keys[0] === field) return value;
    if (keys.length === 2 && keys[0] === 'details' && keys[1] === field)
      nested = value;
  }
  return nested;
}

function inlineValue(value: unknown): string {
  if (Array.isArray(value))
    return value.map(inlineValue).join('、') || '空列表';
  if (value && typeof value === 'object')
    return (
      Object.entries(value)
        .map(([key, entry]) => `${key}: ${inlineValue(entry)}`)
        .join('；') || '空对象'
    );
  if (value === '') return '空字符串';
  return String(value);
}

export function buildNegativeSpecRows(
  item: RouteNegativeCase,
  baselineRequest?: RequestBody,
  allowedRoles: readonly string[] = [],
): NegativeSpecRow[] {
  const derivation = item.origin === 'derived' ? item.derivation : undefined;
  const rule = derivation?.rule;
  const rows: NegativeSpecRow[] = [];
  if (item.actingRoleLabel || (item.status === 403 && allowedRoles.length))
    rows.push({
      label: '调用身份',
      field: 'X-Acting-Role',
      value: item.actingRoleLabel ?? '未声明模拟角色',
      note:
        item.status === 403 && allowedRoles.length
          ? `契约仅允许：${allowedRoles.join('、')}`
          : undefined,
    });

  if (
    derivation &&
    (rule === 'input.missing_required' || rule === 'input.forbidden_field')
  ) {
    const field = derivation.distinguishingKey;
    const missing = rule === 'input.missing_required';
    rows.push({
      label: '入参变异',
      field,
      value: missing
        ? '(已移除)'
        : inlineValue(readResponseField(item.requestBody, field)),
      note: missing ? '契约要求必填' : '禁止客户端传入服务端字段',
    });
  } else if (item.requestBody && baselineRequest) {
    const fields = new Set([
      ...Object.keys(baselineRequest),
      ...Object.keys(item.requestBody),
    ]);
    for (const field of fields) {
      const before = readResponseField(baselineRequest, field);
      const after = readResponseField(item.requestBody, field);
      if (equalJsonData(before, after)) continue;
      rows.push({
        label: '入参变异',
        field,
        value: after === undefined ? '(已移除)' : inlineValue(after),
        note: before === undefined ? undefined : `正例：${inlineValue(before)}`,
      });
    }
  }

  const currentState = responseField(item, 'current_state');
  if (
    rule === 'state.duplicate_singleton' ||
    rule === 'state.breach_not_open'
  ) {
    rows.push({
      label: '前置状态',
      value:
        rule === 'state.duplicate_singleton'
          ? '同一业务请求已提交'
          : '违约处置尚未开放',
    });
  } else if (item.status === 409 && currentState === undefined) {
    rows.push({ label: '前置状态', value: '存在业务状态冲突' });
  } else if (item.reusedSteps && item.reusedSteps.length > 0) {
    rows.push({
      label: '前置状态',
      value: `复用 ${item.reusedSteps.length} 个前置步骤`,
    });
  }

  const resultFields = [
    'field',
    'missing',
    'current_state',
    'failedRuleRef',
  ].flatMap((field) => {
    const value =
      field === 'current_state' ? currentState : responseField(item, field);
    return value === undefined ? [] : [{ field, value: inlineValue(value) }];
  });
  if (resultFields.length > 0) {
    rows.push(
      ...resultFields.map((result) => ({
        label: '拒收结果' as const,
        ...result,
      })),
    );
  } else {
    rows.push({
      label: '拒收结果',
      value:
        item.status === 403
          ? '拒绝调用，不执行写入'
          : item.status === 422
            ? '请求未通过校验'
            : item.status === 409
              ? '阻止冲突写入'
              : '请求被拒收',
    });
  }
  return rows;
}
