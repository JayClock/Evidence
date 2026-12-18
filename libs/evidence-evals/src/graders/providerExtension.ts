import { isDeepStrictEqual } from 'node:util';
import { evaluateScenario } from '@evidence/fulfillment';
import type { DomainModelDocument } from '@evidence/schema';

/** A delegated payment provider may extend the graph. Every original record and path must survive. */
export function providerExtensionIssues(
  before: DomainModelDocument,
  after: DomainModelDocument,
  root: string,
  anchorKey: string,
) {
  const issues: string[] = [];
  for (const key of [
    'entities',
    'relationships',
    'rules',
    'stories',
    'journeys',
  ] as const) {
    for (const original of before[key]) {
      if (
        !isDeepStrictEqual(
          original,
          after[key].find((item) => item.id === original.id),
        )
      )
        issues.push('variationOf: changed ' + key + ' ' + original.id);
    }
  }
  const old = new Set(before.entities.map((e) => e.id));
  const anchor = before.entities.find((e) => e.key === anchorKey);
  const posting = after.stories
    .find((s) => s.id === root)
    ?.steps.find((t) => t.workObjectRef === anchor?.id);
  if (!posting || anchor?.category !== 'evidence')
    return [...issues, 'variationOf: missing original posting'];
  if (
    after.entities.some(
      (e) =>
        !old.has(e.id) &&
        'contextRef' in e &&
        e.contextRef === anchor.contextRef,
    ) ||
    after.rules.some(
      (r) =>
        r.contextRef === anchor.contextRef &&
        !before.rules.some((old) => old.id === r.id),
    ) ||
    after.relationships.some(
      (edge) =>
        old.has(edge.sourceRef) &&
        !(
          edge.kind === 'plays_role' &&
          !old.has(edge.targetRef) &&
          before.entities.some(
            (e) =>
              e.id === edge.sourceRef &&
              e.category === 'participant' &&
              e.kind === 'party',
          )
        ) &&
        !before.relationships.some((old) => old.id === edge.id),
    )
  )
    issues.push('variationOf: changed original obligations');
  const paths = after.journeys.filter((j) => j.rootStoryId === root);
  if (!paths.some((j) => !before.journeys.some((old) => old.id === j.id)))
    issues.push('variationOf: missing new journey');
  for (const journey of paths) {
    const replay = evaluateScenario(after, journey.id);
    const at = replay.findIndex((s) => s.ref === root + '#' + posting.id);
    const received = replay[at];
    const provider = journey.roleBindings.find((b) =>
      replay.some(
        (s) =>
          s.ref.endsWith('/' + b.providerStoryId + '#' + b.returnStepId) &&
          s.values.id === received?.values.receipt_id,
      ),
    );
    if (
      !provider ||
      !received ||
      received.values.paid_minor !== 3900 ||
      replay.some((s) => s.status >= 400 || s.gaps.length) ||
      at === replay.length - 1
    ) {
      issues.push('variationOf: incomplete payment ' + journey.id);
      continue;
    }
    for (const wrongBill of [true, false]) {
      const copy = structuredClone(after);
      const story = copy.stories.find(
        (s) => s.id === provider.providerStoryId,
      )!;
      for (const step of story.steps) {
        for (const [field, value] of Object.entries(step.values)) {
          if (wrongBill && field === 'bill_id')
            step.values[field] = 'other-bill';
          if (!wrongBill && value === 3900 && /minor/.test(field))
            step.values[field] = 3899;
        }
      }
      const trial = evaluateScenario(copy, journey.id);
      const proof = trial.find((s) =>
        s.ref.endsWith(
          '/' + provider.providerStoryId + '#' + provider.returnStepId,
        ),
      );
      const changed = wrongBill
        ? proof?.values.bill_id === 'other-bill'
        : proof?.values.paid_minor === 3899;
      if (!changed) {
        issues.push(
          'variationOf: inconclusive probe ' +
            journey.id +
            (wrongBill ? ' wrong bill' : ' short payment'),
        );
        continue;
      }
      if (
        trial[at]?.status !== 409 ||
        trial.slice(at + 1).some((s) => s.status < 400)
      )
        issues.push(
          'variationOf: missing rejection ' +
            journey.id +
            (wrongBill ? ' wrong bill' : ' short payment'),
        );
    }
  }
  return issues;
}
