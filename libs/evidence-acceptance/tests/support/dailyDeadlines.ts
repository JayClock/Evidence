import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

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
