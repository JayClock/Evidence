import { analyzeCelExpression } from '@evidence/cel';
import {
  createDomainGraph,
  resolveStory,
  type DomainGraph,
  type ResolvedStoryStep,
} from '@evidence/model-core';
import {
  isContractEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isTimestampText,
  type DomainModelDocument,
} from '@evidence/schema';
import { replayPrefix, type ReplayFinding } from './replayPrefix.js';

function parents(step: ResolvedStoryStep) {
  return new Set([
    ...step.basedOn,
    ...Object.values(step.pathParameters ?? {}).map((p) => p.stepRef),
  ]);
}

// Compare signed instances even when the activation traces back to the
// contract only through the payment request and confirmation.
function contracts(
  graph: DomainGraph,
  steps: Map<string, ResolvedStoryStep>,
  target: ResolvedStoryStep,
) {
  const signed = new Set<string>();
  const pending = parents(target);
  for (const ref of pending) {
    const step = steps.get(ref);
    if (!step) continue;
    if (isContractEntity(graph.getEntity(step.workObjectRef))) signed.add(ref);
    else for (const parent of parents(step)) pending.add(parent);
  }
  return signed;
}

function checkActivation(
  graph: DomainGraph,
  main: ReturnType<typeof resolveStory>,
  request: ResolvedStoryStep,
): ReplayFinding[] {
  const reason = 'activationReceipt: ' + request.ref + ' ';
  const steps = new Map(main.steps.map((step) => [step.ref, step]));
  const activation = graph.getEntity(request.workObjectRef);
  const basis = parents(request);
  const receipts = main.steps.filter((step) => {
    if (!basis.has(step.ref)) return false;
    const entity = graph.getEntity(step.workObjectRef);
    if (
      !isFulfillmentRequest(activation) ||
      !isFulfillmentConfirmation(entity) ||
      entity.contextRef !== activation.contextRef
    )
      return false;
    const title = entity.label + ' ' + entity.name;
    return (
      /到账|入账|收款|payment[ _-]?(receipt|received|confirmation)|funds[ _-]?received/iu.test(
        title,
      ) && !/截图|退款|退回|screenshot|refund/iu.test(title)
    );
  });
  if (!receipts.length)
    return [
      { verdict: 'missing', reason: reason + 'no payment receipt parent' },
    ];
  if (!isTimestampText(request.asOf))
    return [
      { verdict: 'missing', reason: reason + 'missing activation clock' },
    ];
  const signed = contracts(graph, steps, request);
  for (const receipt of receipts) {
    if (signed.size !== 1 || contracts(graph, steps, receipt).size !== 1)
      return [
        {
          verdict: 'fail',
          reason:
            reason + 'payment and activation must trace to one signed contract',
        },
      ];
    if (!isTimestampText(receipt.asOf))
      return [{ verdict: 'missing', reason: reason + 'missing receipt clock' }];
    if (
      main.steps.indexOf(receipt) >= main.steps.indexOf(request) ||
      Date.parse(receipt.asOf) > Date.parse(request.asOf)
    )
      return [
        { verdict: 'fail', reason: reason + 'receipt must precede activation' },
      ];
    const guarded = graph.document.rules.some(
      (rule) =>
        rule.kind === 'precondition' &&
        rule.trigger.event === 'before_emit' &&
        rule.trigger.subjectRef === request.workObjectRef &&
        Object.entries(rule.bindings).some(
          ([name, binding]) =>
            'ref' in binding &&
            binding.ref === receipt.workObjectRef &&
            analyzeCelExpression({
              expression: rule.expression,
              candidates: [],
            }).identifiers.includes(name),
        ),
    );
    if (!guarded)
      return [
        {
          verdict: 'fail',
          reason: reason + 'no receipt precondition on activation',
        },
      ];
  }
  const { prefix, emit, command, ids } = replayPrefix(graph, main, request);
  const without = prefix.fork();
  emit(prefix, request);
  const attempt = command(request, request.asOf);
  const omitted = new Set(receipts.map((r) => ids.get(r.ref)));
  attempt.parentInstanceIds = attempt.parentInstanceIds.filter(
    (id) => !omitted.has(id),
  );
  without.advanceClock(request.asOf);
  if (without.dispatch(attempt).ok)
    return [
      {
        verdict: 'fail',
        reason: reason + 'activation accepted without payment receipt',
      },
    ];
  return [];
}

export function activationReceiptFindings(
  document: DomainModelDocument,
): ReplayFinding[] {
  const graph = createDomainGraph(document);
  const findings: ReplayFinding[] = [];
  let found = false;
  for (const story of document.stories) {
    if (story.kind !== 'primary') continue;
    try {
      const main = resolveStory(document, story.id);
      for (const step of main.steps) {
        const entity = graph.getEntity(step.workObjectRef);
        if (!isFulfillmentRequest(entity)) continue;
        const title = [
          entity.name,
          entity.label,
          entity.fulfillmentAction,
        ].join(' ');
        if (
          !/开通|激活|activat|provision/iu.test(title) ||
          /退款|退回|refund|deactivat/iu.test(title)
        )
          continue;
        found = true;
        findings.push(...checkActivation(graph, main, step));
      }
    } catch (error) {
      findings.push({
        verdict: 'uncertain',
        reason: 'activationReceipt: ' + story.id + ' ' + String(error),
      });
    }
  }
  if (!found)
    findings.push({
      verdict: 'missing',
      reason: 'activationReceipt: no activation request in primary stories',
    });
  return findings;
}
