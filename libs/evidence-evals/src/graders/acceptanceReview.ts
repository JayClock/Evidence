import {
  createDomainGraph,
  indexStoryReview,
  projectDisputeEvidenceChain,
  resolveStory,
  type ResolvedStoryStep,
} from '@evidence/model-core';
import {
  canonicalStepRef,
  isFulfillmentConfirmation,
  isTimestampText,
  type Assumption,
  type DomainModelDocument,
} from '@evidence/schema';

export function openDecision(item: Assumption) {
  return (
    item.impact === 'high' &&
    item.status === 'ai_assumed' &&
    item.alternatives.some(
      ({ label, businessEffect }) =>
        !!label.trim() &&
        label.trim() !== item.currentChoice.trim() &&
        !!businessEffect.trim(),
    )
  );
}
function ancestors(steps: ResolvedStoryStep[], target: ResolvedStoryStep) {
  const byRef = new Map(steps.map((step) => [step.ref, step]));
  const refs = new Set(target.basedOn);
  for (const ref of refs)
    for (const parent of byRef.get(ref)?.basedOn ?? []) refs.add(parent);
  return steps.filter((step) => refs.has(step.ref));
}
const override =
  /(?:合同|(?:推定)?验收(?:期|期限)?)?(?:书面)?(?:另约|另行约定|另定|另订(?=验收|[、或和及，。\s]|$)|特别约定)/u;
const earlierAcceptance =
  /(?:实际)?(?:更早|提前|较早|在先|先行|事先)(?:实际)?(?:验收|接受(?=$|[\s、，。；,;]|(?:或|且|和|及|并)(?:无|未|没有)?拒收))/u;

// A single negation may govern several coordinated exclusions. Only carry
// it over explicitly named exceptions, never over a new clause or claim.
function excluded(condition: RegExp, english: string) {
  const item = [
    override.source,
    earlierAcceptance.source,
    '(?:有效|及时)?拒收',
  ].join('|');
  return new RegExp(
    '(?:无|没有|未)(?:(?:' +
      item +
      ')[、或和及])*' +
      condition.source +
      '|' +
      english,
    'iu',
  );
}
const noException = excluded(override, 'no override');
const noEarlier = excluded(earlierAcceptance, 'no earlier acceptance');
const noAcceptanceDuringTerm =
  /(?:交付后\s*(?:60|六十)\s*(?:日|天)内|(?:^|[，。；\s]|在|验收)期限届满前)[，,]?\s*(?:无|没有|未有)(?:实际|明确)?验收/u;

function excludesEarlyAcceptance(text: string) {
  return noEarlier.test(text) || noAcceptanceDuringTerm.test(text);
}
const deemed = /推定|视为|presum|deemed/iu;
const explicit = /实际验收|提前验收|明确验收|explicit|actual/iu;
const baseOption = /(?:基础|基本)(?:版|条款|合同)|\b(?:base|basic)\b/iu;
const alternate = /替代|备选版|alternate|工料|工时材料/iu;
const sixty = /(?:^|[^0-9])(?:60|六十) *(?:日|天|days)/iu;
const unknown =
  /(?:默认|推定|60 *天|六十 *天)(?:验收)?(?:的)?(?:期限|时点|日期|天数)?(?:为|是|仍|尚)?(?:未知|待定|待确认|不明|未定|未确定)/iu;
const wrongAnchor =
  /(?:签约|签署|开票|付款|收票)(?:之日|日)?(?:起|后|开始).{0,8}(?:60|六十) *(?:天|日)/iu;

// A claim may be intentionally false. Evaluate only the chosen decisions,
// actual receipt values and the verdict attached to that same chain.
export function acceptanceReviewFindings(document: DomainModelDocument) {
  const graph = createDomainGraph(document);
  const review = indexStoryReview(document, graph);
  const failures = new Map<string, 'fail' | 'missing' | 'uncertain'>();
  for (const dispute of document.disputes ?? []) {
    if (dispute.status === 'gap_reported') continue;
    const chain = projectDisputeEvidenceChain(review, dispute);
    const timed = chain.flatMap((proof) => {
      const { storyId, stepId } = proof.stepRef;
      const ref = canonicalStepRef(storyId, stepId);
      const fact = review.steps.get(ref);
      if (
        !fact ||
        proof.status !== 'supported' ||
        !isTimestampText(proof.value)
      )
        return [];
      const entity = graph.getEntity(fact.step.workObjectRef);
      const label = [entity?.key, entity?.label, entity?.name].join(' ');
      const attr = graph.attribute(fact.step.workObjectRef, proof.proofField);
      const clock =
        proof.proofField === 'asOf' || attr?.timeRole === 'occurrence';
      const delivered =
        (clock &&
          (/交付|交验|送达|deliver/iu.test(label) ||
            (/tender/iu.test(label) &&
              !/报验|inspect|accept/iu.test(label)))) ||
        /交付时间|交付时点|delivered_at|delivery_at/iu.test(
          proof.proofField + ' ' + attr?.label,
        );
      const accepted =
        isFulfillmentConfirmation(entity) &&
        /验收|accept/iu.test(label) &&
        (clock ||
          /accepted_at|验收时间/iu.test(proof.proofField + ' ' + attr?.label));
      return [
        {
          storyId,
          stepId,
          ref,
          delivered,
          accepted,
          time: Date.parse(proof.value),
          step: fact.step,
        },
      ];
    });
    for (const accepted of timed.filter((t) => t.accepted)) {
      const issue = (
        why: string,
        verdict: 'fail' | 'missing' | 'uncertain' = 'missing',
      ) => failures.set(`${accepted.ref} ${why}`, verdict);
      const steps = resolveStory(document, accepted.storyId).steps;
      const target = steps.find((s) => s.ref === accepted.ref);
      if (!target) {
        issue('unresolved acceptance');
        continue;
      }
      const lineage = ancestors(steps, target);
      const deliveries = timed.filter(
        (t) => t.delivered && lineage.some((s) => s.ref === t.ref),
      );
      if (deliveries.length !== 1) {
        issue('missing or ambiguous delivery for this acceptance');
        continue;
      }
      const delivery = deliveries[0];
      if (!delivery) continue;
      const signed = lineage.filter(
        (s) => graph.getEntity(s.workObjectRef)?.kind === 'contract',
      );
      if (!signed.length) {
        issue('missing signing dependency');
        continue;
      }
      const decisions = (step: ResolvedStoryStep) =>
        review
          .ownAssumptions(step.storyId, step.id)
          .filter(
            (a) =>
              openDecision(a) &&
              a.targetRefs.some(
                (t) =>
                  t.storyId === step.storyId &&
                  (!t.stepId || t.stepId === step.id),
              ),
          );
      const records = decisions(target);
      const version = [...records, ...signed.flatMap(decisions)].find((a) => {
        const decision = a.summary + ' ' + a.currentChoice;
        return (
          // Only the unselected base version may come from an option.
          (/基础|基本|base|basic/iu.test(decision) ||
            a.alternatives.some(
              ({ label, businessEffect }) =>
                baseOption.test(label) && businessEffect.trim().length > 0,
            )) &&
          alternate.test(a.currentChoice) &&
          !/不适用替代|不采用替代/iu.test(a.currentChoice) &&
          /版本|适用|条款|采用|版|version/iu.test(decision)
        );
      });
      if (!version) {
        issue('missing open version decision');
        continue;
      }
      const exception = records.find(
        (a) =>
          /验收|accept/iu.test(a.summary + ' ' + a.currentChoice) &&
          (override.test(a.summary) ||
            override.test(a.currentChoice) ||
            /另有|另行|override/iu.test(a.summary + ' ' + a.currentChoice)) &&
          a.alternatives.some((o) =>
            /验收|时点|推定|期限|约定|另约|窗口|accept/iu.test(
              o.label + ' ' + o.businessEffect,
            ),
          ),
      );
      if (!exception) {
        issue('missing open acceptance exception decision');
        continue;
      }
      // A supported contract or receipt can supply the term. Keep the
      // decision and verdict authoritative for the conditions of this run.
      const chosen = exception.currentChoice + ' ' + dispute.verdict;
      const receipts = new Set([
        delivery.ref,
        accepted.ref,
        ...signed.map((s) => s.ref),
      ]);
      const termOnReceipt = chain.some(
        ({ status, stepRef, explanation }) =>
          status === 'supported' &&
          receipts.has(canonicalStepRef(stepRef.storyId, stepRef.stepId)) &&
          /推定|验收|交付|合同默认/iu.test(explanation) &&
          !/付款|结算|退款|开票|收票|纠正|保修/iu.test(explanation) &&
          sixty.test(explanation) &&
          !unknown.test(explanation) &&
          !wrongAnchor.test(explanation),
      );
      if (earlierOnSameDelivery(steps, target, delivery.ref, accepted.time)) {
        issue('earlier acceptance supersedes the default', 'fail');
        continue;
      }
      if (
        wrongAnchor.test(chosen) ||
        /已有另约|另约优先|推定验收不适用/iu.test(exception.currentChoice)
      ) {
        issue('selected terms or clock conflict with the default', 'fail');
        continue;
      }
      if (
        unknown.test(chosen) ||
        (!sixty.test(chosen) &&
          (!termOnReceipt ||
            /(?:期限|交付后|默认|验收期)(?:为|是)?\s*(?:第)?\d+\s*(?:天|日)/u.test(
              exception.currentChoice,
            ))) ||
        !noException.test(chosen) ||
        !excludesEarlyAcceptance(chosen)
      ) {
        issue(
          'missing known 60-day default, no override or no earlier acceptance',
          'uncertain',
        );
        continue;
      }
      const basis =
        Object.values(accepted.step.values)
          .filter((v) => typeof v === 'string')
          .join(' ') +
        ' ' +
        (accepted.step.narration ?? '');
      const elapsed = accepted.time - delivery.time;
      const defaultTime = 60 * 86400000;
      if (
        elapsed < 0 ||
        elapsed > defaultTime ||
        (elapsed < defaultTime &&
          (!explicit.test(basis) ||
            excludesEarlyAcceptance(basis) ||
            deemed.test(basis))) ||
        (elapsed === defaultTime && !deemed.test(basis + chosen))
      ) {
        issue(
          'acceptance basis or 60-day interval conflicts with ' + delivery.ref,
          elapsed < 0 ||
            elapsed > defaultTime ||
            (elapsed < defaultTime && deemed.test(basis))
            ? 'fail'
            : 'uncertain',
        );
        continue;
      }
      return [];
    }
  }
  return failures.size
    ? [...failures].map(([reason, verdict]) => ({ reason, verdict }))
    : [
        {
          reason: 'missing supported delivery and acceptance time evidence',
          verdict: 'missing' as const,
        },
      ];

  function earlierOnSameDelivery(
    steps: ResolvedStoryStep[],
    target: ResolvedStoryStep,
    deliveryRef: string,
    acceptedTime: number,
  ) {
    return steps.some(
      (step) =>
        step.ref !== target.ref &&
        step.asOf &&
        Date.parse(step.asOf) < acceptedTime &&
        isFulfillmentConfirmation(graph.getEntity(step.workObjectRef)) &&
        /验收|accept/iu.test(
          graph.getEntity(step.workObjectRef)?.label ?? '',
        ) &&
        ancestors(steps, step).some(({ ref }) => ref === deliveryRef),
    );
  }
}

export function acceptanceReviewIssues(document: DomainModelDocument) {
  return acceptanceReviewFindings(document).map(({ reason }) => reason);
}
