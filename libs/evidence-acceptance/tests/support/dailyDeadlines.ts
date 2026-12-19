import type { DomainModelDocument } from '@evidence/schema';

/** Match the 24-hour windows of the reference HTTP service. */
export function modelDailyDeadlines(model: DomainModelDocument) {
  for (const entity of model.entities) {
    const deadline = entity.attributes?.find((a) => a.timeRole === 'deadline');
    if (
      entity.category !== 'evidence' ||
      !entity.contextRef ||
      !deadline ||
      deadline.derivedByRuleRef
    )
      continue;
    deadline.derivedByRuleRef = `rule.${entity.key}-deadline`;
    // After derivation the deadline is a response expectation, not an input.
    for (const { steps } of model.stories)
      for (const step of steps) {
        if (step.workObjectRef !== entity.id || !(deadline.name in step.values))
          continue;
        step.expect = {
          ...step.expect,
          ['$.' + deadline.name]: step.values[deadline.name],
        };
        delete step.values[deadline.name];
      }
    model.rules.push({
      type: 'rule',
      kind: 'derivation',
      id: deadline.derivedByRuleRef,
      label: '截止时间',
      description: '发出后 24 小时截止',
      contextRef: entity.contextRef,
      bindings: { now: { type: 'timestamp' } },
      expression: 'now + duration("24h")',
      target: { entityRef: entity.id, attribute: deadline.name },
      resultType: 'timestamp',
    });
  }
}
