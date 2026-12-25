import { isRecord } from '@evidence/schema';

export function scenarioOutcome(result: Record<string, unknown>) {
  if (result.mode === 'rule') {
    const execution = isRecord(result.execution) ? result.execution : undefined;
    if (execution?.error || execution?.bindingError)
      return { label: '规则试算未完成', detail: '请核对规则输入和取值依据。' };
    if (
      Array.isArray(result.traceabilityErrors) &&
      result.traceabilityErrors.length
    )
      return { label: '规则依据待核对', detail: '请检查规则引用的业务字段。' };
    if (execution) return { label: '规则试算完成' };
    if (isRecord(result.rule)) return { label: '已查阅规则' };
  } else if (result.mode === 'scenario' && Array.isArray(result.steps)) {
    if (!result.steps.length)
      return {
        label: '暂无可推演步骤',
        detail: '请核对故事的步骤及业务时点。',
      };
    let count = 0;
    const differences = new Set<string>();
    for (const step of result.steps) {
      if (!isRecord(step) || typeof step.status !== 'number')
        return { label: '推演结果不可用', detail: '请重新推演。' };
      const gaps: readonly unknown[] = Array.isArray(step.gaps)
        ? step.gaps
        : [];
      if (gaps.length || step.status >= 400) {
        count++;
        for (const gap of gaps) {
          if (typeof gap === 'string' && gap.endsWith('与填写的预期值不一致。'))
            differences.add(gap);
        }
      }
    }
    if (count)
      return {
        label: `${count} 个推演步骤待核对`,
        detail: differences.size
          ? [...differences].join(' ')
          : '请核对步骤的业务条件和样本。',
      };
    return { label: '推演完成' };
  }
  return { label: '推演结果不可用', detail: '请重新推演。' };
}
