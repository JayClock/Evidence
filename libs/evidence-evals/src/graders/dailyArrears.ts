import { replayPrefix, type ReplayFinding } from './replayPrefix.js';
import { shift } from './businessClock.js';
import {
  createDomainGraph,
  resolveStory,
  extractRuleAttributeAccesses,
  type ResolvedStoryStep,
} from '@evidence/model-core';
import {
  isFulfillmentRequest,
  isFulfillmentConfirmation,
  isTimestampText,
  type DomainModelDocument,
} from '@evidence/schema';

const day = 86400000;
const rate = /滞纳金率|费率|日利率|(?:late|daily|penalty).*rate/iu;
const overdueDays = /逾期整?[天日]数|滞纳天数|(?:overdue|late|arrears).*days/iu;
const overdueDuration =
  /逾期时长|逾期时间差|滞纳时长|(?:overdue|late|arrears).*duration/iu;
const partialDay =
  /不足(?:一|1)[天日]|不满(?:一|1)[天日]|零头|非整[天日]|partial day|rounding/iu;
const dayPolicy = /计日方式|取整|尾数天口径/u;
const awaitingChargeTerms =
  /^(?:确认.{1,30}|[^否不无]{1,30}确定)前暂停自动(?:算|计)费$/u;
const settledTerm =
  /已(?:确认|约定|明确|确定)|(?:向上|向下)取整|按(?:一|1)[日天]计|四舍五入/u;
const pending =
  /待确认|待定|待约定|待拍板|待审|未定|未约定|未给|未提供|另议|pending|unknown/iu;
const daily = /按[天日]|每[天日]|per day|daily/iu;
const fee = /滞纳金|逾期费|逾期罚息|late[_ ]fee|late[_ ]charge/iu;
const paymentTime =
  /实收|到账|入账|credited|bank_received|settled_at|paid_at/iu;
const paymentDeadline =
  /(?:付款|还款|月结|核销|结清|结算).{0,10}(?:截止|到期|期限|时限)|到期时[点间]|到期日|due date|payment deadline/iu;
const placeholder = /演练|样[例本]|模拟|暂按|暂用|占位|provisional|example/iu;
const fixedRate =
  /(?:费率|日利率|按[天日]|每[天日]|daily rate)[^。，；0-9]{0,10}[0-9]+(?:[.][0-9]+)? *(?:[%％‰]|元)/iu;
const sampleOnly =
  /仅供演练|未作为正式费率|不作为计费依据|不用于计费|example only/iu;

// Requests require expired_at even when the brief gives no binding cutoff.
// Only an explicit pending decision on each request makes it a sample clock.
function provisionalDeadline(
  document: DomainModelDocument,
  request: ResolvedStoryStep,
) {
  const linked = (document.assumptions ?? []).filter(
    (a) =>
      a.category === 'deadline_and_breach' &&
      a.targetRefs.some(
        (ref) => ref.storyId === request.storyId && ref.stepId === request.id,
      ),
  );
  if (
    linked.some(
      (a) =>
        (a.status === 'user_confirmed' || a.status === 'user_overridden') &&
        paymentDeadline.test(a.summary + ' ' + a.currentChoice),
    )
  )
    return false;
  return linked.some((a) => {
    if (
      a.status !== 'ai_assumed' ||
      a.impact !== 'high' ||
      !placeholder.test(a.currentChoice)
    )
      return false;
    return [a.summary, a.currentChoice, a.rationale].some((text) =>
      text
        .split(/[。；;，,]/u)
        .some(
          (clause) =>
            paymentDeadline.test(clause) &&
            (pending.test(clause) ||
              /未明确|未说明|未指定|未确定|请确认/u.test(clause)),
        ),
    );
  });
}

// A draft can defer converting elapsed time into billable days while
// explicitly offering both charging policies for the same payment.
function deferredDayCount(
  decision: NonNullable<DomainModelDocument['assumptions']>[number],
  steps: ResolvedStoryStep[],
) {
  const { summary, currentChoice, alternatives, targetRefs } = decision;
  if (
    decision.category !== 'deadline_and_breach' ||
    decision.impact !== 'high' ||
    !partialDay.test(summary) ||
    !/(?:^|[，,。；;])\s*暂不(?:据此)?(?:折算|计算)计费天数\s*(?:[。；;]|$)/u.test(
      currentChoice,
    ) ||
    !targetRefs.some((ref) =>
      steps.some(
        (step) => step.storyId === ref.storyId && step.id === ref.stepId,
      ),
    )
  )
    return false;
  return (
    alternatives.some(({ label }) =>
      /^每满\s*24\s*小时计一[天日]$/u.test(label),
    ) &&
    alternatives.some(({ label }) =>
      /^每开始\s*24\s*小时计一[天日]$/u.test(label),
    )
  );
}

function reviewTerms(
  document: DomainModelDocument,
  steps: ResolvedStoryStep[],
) {
  const linked = (document.assumptions ?? []).filter((a) =>
    a.targetRefs.some((ref) =>
      steps.some(
        (s) =>
          ref.storyId === s.storyId && (!ref.stepId || s.id === ref.stepId),
      ),
    ),
  );
  const decisions = linked.filter((a) => a.status === 'ai_assumed');
  const terms = decisions.map((a) => a.summary + ' ' + a.currentChoice);
  const unresolved = (topic: RegExp) => {
    let found = false;
    for (const decision of linked) {
      const { summary, currentChoice, status } = decision;
      if (status === 'user_confirmed' || status === 'user_overridden') {
        if (topic.test(summary + ' ' + currentChoice)) return false;
        continue;
      }
      if (status !== 'ai_assumed') continue;
      if (topic === partialDay && deferredDayCount(decision, steps)) {
        if (
          settledTerm.test(currentChoice) ||
          /每(?:满|开始)\s*24\s*小时计一[天日]/u.test(currentChoice)
        )
          return false;
        found = true;
      }
      const clauses = currentChoice
        .split(/[。；;，,]/u)
        .map((c) => c.trim())
        .filter(Boolean);
      for (const clause of clauses) {
        // Resolve shorthand only against its own decision. A pending rate
        // alone cannot mark the partial-day policy as pending, or vice versa.
        const shorthand = topic === partialDay && dayPolicy.test(clause);
        const general =
          clauses.length === 1 && clause.match(pending)?.[0] === clause;
        if (
          !topic.test(clause) &&
          !(topic.test(summary) && (shorthand || general))
        )
          continue;
        if (settledTerm.test(clause)) return false;
        if (pending.test(clause) || awaitingChargeTerms.test(clause))
          found = true;
      }
    }
    return found;
  };
  const dailyTerm = (text: string) =>
    daily.test(text) &&
    fee.test(text) &&
    !/(?:不|取消|免除)按[天日]|不(?:收取|加收|计收)滞纳金/u.test(text);
  const retained =
    terms.some(dailyTerm) ||
    decisions.some(
      ({ summary, rationale, currentChoice }) =>
        fee.test(summary) &&
        !/免除|不(?:再)?(?:收取|加收|计收)|取消/u.test(currentChoice) &&
        /(?:^|[。；，])(?:(?:材料|双方)?(?:约定|明确)按[天日]加收滞纳金|按[天日]加收已经明确)/u.test(
          rationale,
        ),
    ) ||
    document.relationships.some(
      (edge) =>
        steps.some((s) => s.workObjectRef === edge.targetRef) &&
        dailyTerm(edge.notes ?? ''),
    ) ||
    document.stories.some(
      (story) =>
        steps.some((s) => s.storyId === story.id) &&
        story.steps.some((step) =>
          Object.values(step.values).some(
            (v) => typeof v === 'string' && dailyTerm(v),
          ),
        ),
    );
  const missing: string[] = [];
  if (!retained) missing.push('daily late fee obligation');
  if (!unresolved(rate)) missing.push('rate');
  if (!unresolved(partialDay)) missing.push('partial day treatment');
  return missing;
}

// Whole elapsed days and raw duration are facts. Billing a partial day requires a decision.
export function dailyArrearsFindings(
  document: DomainModelDocument,
): ReplayFinding[] {
  const graph = createDomainGraph(document);
  const issues: ReplayFinding[] = [];
  const issue = (
    reason: string,
    verdict: ReplayFinding['verdict'] = 'uncertain',
  ) => issues.push({ reason, verdict });
  if (
    document.rules.some((rule) => {
      if (rule.kind !== 'derivation' || !rule.target) return false;
      const { attribute, entityRef } = rule.target;
      const target = [
        attribute,
        graph.attribute(entityRef, attribute)?.label,
      ].join(' ');
      return (
        rate.test(target + ' ' + rule.label) ||
        (fee.test(target) &&
          rule.resultType !== 'duration' &&
          !overdueDays.test(target))
      );
    }) ||
    document.stories.some((s) =>
      s.steps.some((t) => Object.keys(t.values).some((k) => rate.test(k))),
    ) ||
    document.assumptions?.some(
      (a) =>
        a.status === 'ai_assumed' &&
        fee.test(a.summary + ' ' + a.currentChoice) &&
        fixedRate.test(a.currentChoice) &&
        !sampleOnly.test(a.currentChoice),
    )
  )
    issue('dailyArrears: automatic charge or fixed rate before review', 'fail');
  let tested = false;
  for (const story of document.stories) {
    const main = resolveStory(document, story.id);
    const { steps } = main;
    for (const [index, step] of steps.entries()) {
      const receipt = graph.getEntity(step.workObjectRef);
      if (!isFulfillmentConfirmation(receipt) || step.storyId !== story.id)
        continue;
      const rules = document.rules.flatMap((rule) => {
        if (rule.kind !== 'derivation' || rule.target?.entityRef !== receipt.id)
          return [];
        const target = rule.target.attribute;
        const field = graph.attribute(receipt.id, target);
        const title = [target, rule.label, field?.label].join(' ');
        const duration =
          field?.valueType === 'duration' && overdueDuration.test(title);
        if (!duration && !overdueDays.test(title)) return [];
        return [
          {
            rule,
            target,
            duration,
            accesses: extractRuleAttributeAccesses(rule).accesses,
          },
        ];
      });
      const inputs = graph
        .attributesOf(receipt.id)
        .filter(
          (a) =>
            a.valueType === 'timestamp' && Object.hasOwn(step.values, a.name),
        );
      const clocks = inputs.filter((a) =>
        paymentTime.test(a.name + ' ' + a.label + ' ' + a.meaning),
      );
      // Probe late write-off even if a model omitted the elapsed-time derivation.
      if (!rules.length && !clocks.length) continue;
      const prior = steps.slice(0, index);
      const parents = prior.filter(
        (s) =>
          step.basedOn.includes(s.ref) &&
          isFulfillmentRequest(graph.getEntity(s.workObjectRef)),
      );
      const prefix =
        'dailyArrears storyId=' +
        story.id +
        ' stepId=' +
        step.id +
        ' requestRef=' +
        parents.map((s) => s.ref).join(',');
      if (!parents.length) {
        issue(prefix + ' no bound request', 'missing');
        continue;
      }
      const missing = reviewTerms(document, [...parents, step]);
      if (missing.length)
        issue(
          prefix + ' missing terms under review: ' + missing.join(', '),
          'missing',
        );
      for (const { rule, accesses } of rules) {
        if (
          !parents.every((s) =>
            accesses.some(
              (a) =>
                a.entityRef === s.workObjectRef &&
                graph.attribute(a.entityRef, a.attribute)?.timeRole ===
                  'deadline',
            ),
          )
        )
          issue(
            prefix + ' ruleRef=' + rule.id + ' no bound due date',
            'missing',
          );
      }
      tested = true;
      if (!rules.length) {
        const field = clocks[0];
        const paid = field && step.values[field.name];
        if (
          !isTimestampText(paid) ||
          !isTimestampText(step.asOf) ||
          Date.parse(paid) > Date.parse(step.asOf)
        )
          issue(prefix + ' missing or future actual payment time', 'missing');
        if (!parents.every((p) => provisionalDeadline(document, p)))
          issue(
            prefix + ' missing derived overdue duration or days',
            'missing',
          );
      }
      try {
        const {
          prefix: runtime,
          command,
          ids,
        } = replayPrefix(graph, main, step);
        const requests = parents.map((p) => {
          const fact = runtime.get(ids.get(p.ref) ?? '');
          const attrs = graph.attributesOf(p.workObjectRef);
          const due =
            fact?.values[
              attrs.find((a) => a.timeRole === 'deadline')?.name ?? ''
            ];
          const amounts = attrs
            .filter((a) =>
              /应付|待核销|应核销本金|请求金额|未结清|申请.*金额|amount|balance|^principal |requested_minor|applied_minor/iu.test(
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

        const candidates = clocks.length
          ? clocks
          : inputs.filter((a) =>
              rules.some(({ accesses }) =>
                accesses.some(
                  (access) =>
                    access.entityRef === receipt.id &&
                    access.attribute === a.name,
                ),
              ),
            );
        if (candidates.length > 1)
          throw new Error('ambiguous settlement timestamp');
        const clock = candidates[0]?.name;
        const probes = [-1, 0, day, day + 3600000, 2 * day].map((offset) => ({
          offset,
          delay: 0,
        }));
        if (clock) probes.push({ offset: day, delay: 2 * day });
        for (const { offset, delay } of probes) {
          const received = shift(due, offset);
          const asOf = shift(due, offset + delay);
          if (
            prior.some((s) => Date.parse(s.asOf ?? '') > Date.parse(received))
          )
            throw new Error('future evidence at ' + received);
          const branch = runtime.fork();
          branch.advanceClock(asOf);
          const values = clock
            ? { ...step.values, [clock]: received }
            : step.values;
          const result = branch.dispatch(command(step, asOf, values));
          const detail = prefix + ' received=' + received + ' asOf=' + asOf;
          if (!result.ok) {
            const closed = requests.some(
              (r) => branch.get(r.id)?.requestState === 'breached',
            );
            const reason = closed
              ? ' principal closed before settlement: '
              : ' settlement rejected: ';
            issue(detail + reason + result.code, closed ? 'fail' : 'uncertain');
            continue;
          }
          branch.advanceClock(shift(asOf, day));
          if (
            requests.some((r) => branch.get(r.id)?.requestState !== 'completed')
          )
            issue(
              detail + ' settlement did not close the same balance',
              'fail',
            );
          for (const { rule, target, duration } of rules) {
            const elapsed = Math.max(0, offset);
            const expected = duration
              ? String(elapsed / 1000) + 's'
              : Math.floor(elapsed / day);
            const actual = result.instance.values[target];
            if (
              actual !== expected ||
              !result.ruleOutcomes.some(
                (r) => r.ruleRef === rule.id && r.value === expected,
              ) ||
              branch.get(result.instance.instanceId)?.values[target] !==
                expected
            )
              issue(
                detail +
                  ' ruleRef=' +
                  rule.id +
                  ' expected=' +
                  expected +
                  ' actual=' +
                  String(actual),
                actual == null ? 'missing' : 'fail',
              );
          }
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
    issue('dailyArrears: missing derived overdue duration or days', 'missing');
  return issues;
}

export function dailyArrearsIssues(document: DomainModelDocument) {
  return dailyArrearsFindings(document).map(({ reason }) => reason);
}
