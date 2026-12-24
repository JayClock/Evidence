import { ModelMutationError } from '@evidence/model-session/contracts';
import {
  DomainModelValidationError,
  type ToolFailure,
  type ToolFailureTarget,
} from '@evidence/schema';
import { z } from 'zod';
import { EvidenceMcpError } from '../types.js';

function reasonFor(
  code: string,
  target?: ToolFailureTarget,
): ToolFailure['reason'] {
  if (code === 'request.cancelled') return 'cancelled';
  if (code.startsWith('review.') || code === 'PATCH_REJECTED')
    return 'review_required';
  if (/\.(?:notFound|unknownRef)$/u.test(code) || code === 'NODE_NOT_FOUND')
    return 'not_found';
  if (code.endsWith('.ambiguous')) return 'ambiguous';
  if (
    code.startsWith('relationship.') &&
    (/\.endpoints?$|\.self$/u.test(code) ||
      (code === 'relationship.shape' && target?.kind === 'relationship'))
  )
    return 'invalid_endpoint';
  if (
    code.startsWith('input.') ||
    (code.includes('.') &&
      !code.startsWith('operator.') &&
      !code.startsWith('service.') &&
      !code.startsWith('transaction.'))
  )
    return 'invalid_arguments';
  if (
    /^(?:service\.|transaction\.stale|APP_NOT_RUNNING|NO_ACTIVE_PROJECT|RENDERER_UNAVAILABLE|SCREENSHOT_FAILED)/u.test(
      code,
    )
  )
    return 'temporary_failure';
  return 'unknown';
}

function actionsFor(
  reason: ToolFailure['reason'],
  target: ToolFailureTarget | undefined,
  code: string,
): ToolFailure['actions'] {
  const fix = (instruction: string) => ({
    kind: 'correct_arguments' as const,
    instruction,
  });
  if (
    reason === 'not_found' ||
    reason === 'ambiguous' ||
    reason === 'invalid_endpoint'
  ) {
    const kind = target?.kind ?? code.split('.')[0];
    const instruction =
      reason === 'ambiguous'
        ? '根据候选的类型、标题和所属范围核对目标；仍不唯一时请用户确认。'
        : '从当前模型核对真实标识，再对用户指定的目标重试；不要猜测 ID。';
    if (kind === 'story' || kind === 'journey' || kind === 'flow')
      return [
        {
          kind: 'lookup',
          tool: 'inspect_story',
          arguments: { includeResolvedSteps: false, includeDrift: false },
          instruction: `${instruction} 也可用 search_model_flows（如已提供）按标题和类型缩小范围。`,
        },
      ];
    if (kind === 'relationship' || reason === 'invalid_endpoint') {
      const advice =
        reason === 'invalid_endpoint'
          ? '更新既有关系时保留已保存的类型和两端，可省略这些字段；新建关系时按关系类型选择合法端点。'
          : '更新关系必须使用真实 relationshipId；只有用户明确要求新建时才省略该 ID，并提供合法的 sourceRef、targetRef 和 kind。';
      return [
        {
          kind: 'lookup',
          tool: 'get_domain_model',
          arguments: { includeStories: false, includeRules: false },
          instruction,
        },
        fix(advice),
      ];
    }
    if (kind === 'context')
      return [
        {
          kind: 'lookup',
          tool: 'inspect_context_map',
          arguments: {},
          instruction,
        },
      ];
    if (kind === 'rule')
      return [
        {
          kind: 'lookup',
          tool: 'get_domain_model',
          arguments: { includeRules: true, includeStories: false },
          instruction,
        },
      ];
    return [
      {
        kind: 'lookup',
        tool: 'search_model_entities',
        arguments: {},
        instruction,
      },
    ];
  }
  if (reason === 'invalid_arguments')
    return [fix('按错误指出的字段及工具参数约束修正；不要仅换一个占位值。')];
  if (reason === 'review_required')
    return [
      {
        kind: 'request_review',
        instruction:
          '回到审核台，针对原目标核对本次变更并取得用户授权；不得绕过审核。',
      },
    ];
  if (reason === 'temporary_failure')
    return [
      {
        kind: 'retry_later',
        instruction:
          '先恢复连接或重新读取当前模型；写入结果不明时先核对是否已提交，不要盲目重试。',
      },
    ];
  if (reason === 'cancelled')
    return [{ kind: 'stop', instruction: '停止本次操作，等待用户继续。' }];
  return [
    {
      kind: 'stop',
      instruction:
        '无法判定失败性质；向用户报告，写入结果不明时先核对当前模型。',
    },
  ];
}

export function toolFailure(
  operation: string,
  failure: { error: string; code?: string; target?: ToolFailureTarget },
): ToolFailure {
  const { error: message, code = 'operator.unknownFailure', target } = failure;
  const reason = reasonFor(code, target);
  return {
    code,
    reason,
    operation,
    message,
    ...(target && { target }),
    actions: actionsFor(reason, target, code),
  };
}

export function caughtToolFailure(
  operation: string,
  error: unknown,
): ToolFailure {
  const message = error instanceof Error ? error.message : '未知错误。';
  let code: string | undefined;
  let target: ToolFailureTarget | undefined;
  if (error instanceof ModelMutationError) {
    ({ code, target } = error);
  } else if (error instanceof EvidenceMcpError) {
    code = error.code;
  } else if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    code = 'input.' + (issue?.code ?? 'invalid');
    target = {
      kind: 'argument',
      path: issue?.path.map((part) =>
        typeof part === 'symbol' ? String(part) : part,
      ),
    };
  } else if (error instanceof DomainModelValidationError) {
    const issue = error.issues[0];
    code = issue?.code ?? 'input.invalid';
    if (issue)
      target = {
        kind: 'argument',
        path: issue.path
          .split(/\.|\[|\]/u)
          .filter(Boolean)
          .map((part) => (/^\d+$/u.test(part) ? Number(part) : part)),
      };
  } else if (error instanceof Error) {
    if (error.name === 'AbortError') code = 'request.cancelled';
    if (error.name === 'TimeoutError') code = 'service.timeout';
  }
  return toolFailure(operation, { error: message, code, target });
}

export const failureText = (failure: ToolFailure) =>
  [
    failure.message,
    ...failure.actions.map((action) => action.instruction),
  ].join('\n');
