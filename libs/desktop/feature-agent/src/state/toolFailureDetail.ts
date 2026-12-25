import { isRecord } from '@evidence/schema';

const failureActions: Readonly<Record<string, string>> = {
  ambiguous: '有多个匹配对象，请确认目标。',
  invalid_arguments: '请核对填写内容后重试。',
  invalid_endpoint: '请核对关系两端的业务对象。',
  not_found: '在当前模型中找不到目标，请重新选择。',
  review_required: '这项变更需要先审阅。',
};

export function toolFailureDetail(
  result: Record<string, unknown>,
  write: boolean,
) {
  if (result.stale === true) return '原定位已失效，请重新选择。';
  if (result.resolutionError) return '请核对业务对象后重试。';
  const failure = isRecord(result.error) ? result.error : result;
  const { reason, code } = failure;
  if (typeof reason === 'string' && Object.hasOwn(failureActions, reason))
    return failureActions[reason];
  if (typeof code === 'string') {
    if (/\.(?:notFound|sourceNotFound|unknownRef)$/u.test(code))
      return failureActions.not_found;
    if (code.endsWith('.ambiguous')) return failureActions.ambiguous;
    if (code.startsWith('review.') || code === 'PATCH_REJECTED')
      return failureActions.review_required;
    if (code.startsWith('input.')) return failureActions.invalid_arguments;
  }
  return write ? '请先核对当前模型，再重试。' : '请稍后重试。';
}
