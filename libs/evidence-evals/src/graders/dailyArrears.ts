import { replayPrefix, type ReplayFinding } from './replayPrefix.js';
import { shift } from './businessClock.js';
import {
  createDomainGraph,
  resolveStory,
  extractRuleAttributeAccesses,
} from '@evidence/model-core';
import {
  isFulfillmentRequest,
  isFulfillmentConfirmation,
  isTimestampText,
  type DomainModelDocument,
} from '@evidence/schema';

const day = 86400000;
const rate = /滞纳金率|费率|日利率|(?:late|daily|penalty).*rate/iu;
const overdueDays =
  /逾期天数|滞纳天数|逾期日数|(?:overdue|late|arrears).*days/iu;

// Simulate settlement at different instants. Use whole days so the probe does
// not decide whether a partial billing day rounds up or down.
export function dailyArrearsFindings(
  document: DomainModelDocument,
): ReplayFinding[] {
  const graph = createDomainGraph(document);
  const issues: ReplayFinding[] = [];
  const issue = (
    reason: string,
    verdict: ReplayFinding['verdict'] = 'uncertain',
  ) => issues.push({ reason, verdict });
  const pending = document.assumptions?.some(
    (a) =>
      a.status === 'ai_assumed' &&
      rate.test(a.summary + ' ' + a.currentChoice) &&
      /待|未定|未约定|未给|未提供|另议|pending|unknown/iu.test(a.currentChoice),
  );
  if (!pending)
    issue(
      'dailyArrears: unspecified daily rate must remain under review',
      'missing',
    );
  if (
    document.rules.some(
      (rule) =>
        rule.kind === 'derivation' &&
        rule.target &&
        rate.test(rule.target.attribute + ' ' + rule.label) &&
        !Object.keys(rule.bindings).length,
    ) ||
    document.stories.some((s) =>
      s.steps.some((t) => Object.keys(t.values).some((k) => rate.test(k))),
    )
  )
    issue('dailyArrears: unsupported fixed rate', 'fail');
  let tested = 0;
  for (const story of document.stories) {
    const main = resolveStory(document, story.id);
    const { steps } = main;
    for (const [index, step] of steps.entries()) {
      const receipt = graph.getEntity(step.workObjectRef);
      if (!isFulfillmentConfirmation(receipt) || step.storyId !== story.id)
        continue;
      const rules = document.rules.filter(
        (r) =>
          r.kind === 'derivation' &&
          r.target?.entityRef === receipt.id &&
          overdueDays.test(
            [
              r.target.attribute,
              r.label,
              graph.attribute(receipt.id, r.target.attribute)?.label,
            ].join(' '),
          ),
      );
      if (!rules.length) continue;
      const where = 'dailyArrears storyId=' + story.id + ' stepId=' + step.id;
      if (rules.length !== 1) {
        issue(where + ' ambiguous rules ' + rules.map((r) => r.id).join(','));
        continue;
      }
      const [rule] = rules;
      if (!rule?.target) continue;
      const target = rule.target.attribute;
      const accesses = extractRuleAttributeAccesses(rule).accesses;
      const parents = steps
        .slice(0, index)
        .filter(
          (s) =>
            step.basedOn.includes(s.ref) &&
            isFulfillmentRequest(graph.getEntity(s.workObjectRef)) &&
            accesses.some(
              (a) =>
                a.entityRef === s.workObjectRef &&
                graph.attribute(a.entityRef, a.attribute)?.timeRole ===
                  'deadline',
            ),
        );
      const prefix =
        where +
        ' ruleRef=' +
        rule.id +
        ' requestRef=' +
        parents.map((s) => s.ref).join(',');
      if (!parents.length) {
        issue(prefix + ' no bound due date', 'missing');
        continue;
      }
      tested++;
      try {
        const {
          prefix: runtime,
          command,
          ids,
        } = replayPrefix(graph, main, step);
        const prior = steps.slice(0, index);
        const requests = parents.map((p) => {
          const fact = runtime.get(ids.get(p.ref) ?? '');
          const attrs = graph.attributesOf(p.workObjectRef);
          const due =
            fact?.values[
              attrs.find((a) => a.timeRole === 'deadline')?.name ?? ''
            ];
          const amounts = attrs
            .filter((a) =>
              /应付|待核销|请求金额|未结清|申请金额|amount|balance|requested_minor/iu.test(
                a.name + ' ' + a.label,
              ),
            )
            .map((a) => fact?.values[a.name]);
          if (
            fact?.requestState !== 'open' ||
            !isTimestampText(due) ||
            !amounts.some((v) => {
              const amount =
                v && typeof v === 'object' && 'minorUnits' in v
                  ? v.minorUnits
                  : v;
              return typeof amount === 'number' && amount > 0;
            })
          )
            throw new Error('missing open balance or deadline ' + p.ref);
          return { id: fact.instanceId, due };
        });
        const due = requests[0]?.due;
        if (!due || requests.some((r) => r.due !== due))
          throw new Error('unsupported mixed deadlines');

        const clocks = accesses.filter(
          ({ entityRef, attribute }) =>
            entityRef === receipt.id &&
            graph.attribute(entityRef, attribute)?.valueType === 'timestamp' &&
            Object.hasOwn(step.values, attribute),
        );
        if (clocks.length > 1)
          throw new Error('ambiguous settlement timestamp');
        const clock = clocks[0]?.attribute;
        for (const [offset, expected] of [
          [-1, 0],
          [0, 0],
          [day, 1],
          [2 * day, 2],
        ] as const) {
          const asOf = shift(due, offset);
          if (prior.some((s) => Date.parse(s.asOf ?? '') > Date.parse(asOf)))
            throw new Error('future evidence at ' + asOf);
          const branch = runtime.fork();
          branch.advanceClock(asOf);
          const values = clock
            ? { ...step.values, [clock]: asOf }
            : step.values;
          const result = branch.dispatch(command(step, asOf, values));
          const actual = result.ok
            ? result.instance.values[target]
            : result.message;
          const detail =
            prefix +
            ' asOf=' +
            asOf +
            ' expected=' +
            expected +
            ' actual=' +
            String(actual);
          if (
            !result.ok ||
            actual !== expected ||
            !result.ruleOutcomes.some(
              (r) => r.ruleRef === rule.id && r.value === expected,
            )
          ) {
            issue(
              detail,
              result.ok && typeof actual === 'number' ? 'fail' : 'uncertain',
            );
            continue;
          }
          branch.advanceClock(shift(asOf, day));
          if (
            requests.some(
              (r) => branch.get(r.id)?.requestState !== 'completed',
            ) ||
            branch.get(result.instance.instanceId)?.values[target] !== expected
          )
            issue(
              detail + ' settlement did not close the same balance',
              'fail',
            );
        }
      } catch (error) {
        issue(
          prefix +
            ' ' +
            (error instanceof Error ? error.message : String(error)),
        );
      }
    }
  }
  if (!tested)
    issue(
      'dailyArrears: unsupported or missing settlement with derived overdue days',
      'missing',
    );
  return issues;
}

export function dailyArrearsIssues(document: DomainModelDocument) {
  return dailyArrearsFindings(document).map(({ reason }) => reason);
}
