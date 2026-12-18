import { shift } from './businessClock.js';
import {
  one,
  replayPrefix,
  ReplayViolation,
  type ReplayFinding,
} from './replayPrefix.js';
import type { FulfillmentRuntime } from '@evidence/fulfillment';
import {
  createDomainGraph,
  resolveStory,
  type DomainGraph,
} from '@evidence/model-core';
import {
  isEvidenceEntity,
  isFulfillmentRequest,
  isFulfillmentConfirmation,
  isPartyRole,
  isRoleEntity,
  isTimestampText,
  timeAttributeOf,
  type AttributeAST,
  type DomainModelDocument,
  type DomainStoryAST,
  type EntityAST,
  type EvidenceEntityAST,
} from '@evidence/schema';

function refundBranches(graph: DomainGraph) {
  return graph.document.stories.filter(
    (s) =>
      s.kind === 'breach_branch' &&
      s.forkedFrom &&
      s.steps.some((step) => {
        const entity = graph.getEntity(step.workObjectRef);
        return (
          isFulfillmentRequest(entity) &&
          /退款|退回|refund/iu.test(
            [entity.name, entity.label, entity.fulfillmentAction].join(' '),
          )
        );
      }),
  );
}

function isShippingRequest(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST & { kind: 'fulfillment_request' } {
  return (
    isFulfillmentRequest(entity) &&
    /发货|出库|dispatch|ship/iu.test(
      [entity.name, entity.label, entity.fulfillmentAction].join(' '),
    )
  );
}

function receiptIdentifier(field: AttributeAST) {
  return (
    ['string', 'id'].includes(field.valueType) &&
    /回执(编号|标识|号)|receipt[_-]?(ref|id|number)/iu.test(
      [
        field.name,
        field.label,
        field.source?.kind === 'capability-output' && field.source.output,
      ].join(' '),
    )
  );
}

function paidAmount(field: AttributeAST) {
  return /实付|实收|paid[_-]?amount|amount[_-]?paid/iu.test(
    field.name + ' ' + field.label,
  );
}

function retainsOriginal(
  graph: DomainGraph,
  request: EvidenceEntityAST,
  receipt: AttributeAST,
  amount: AttributeAST,
) {
  return graph.outgoing(request.id).some((edge) => {
    const copy = graph.getEntity(edge.targetRef);
    if (
      edge.kind !== 'references' ||
      !isEvidenceEntity(copy) ||
      copy.kind !== 'other_evidence' ||
      copy.contextRef !== request.contextRef
    )
      return false;
    const title = copy.label + ' ' + copy.name;
    if (
      /退款|签收|refund|delivery receipt/iu.test(title) ||
      !/回执|收款凭证|receipt/iu.test(title)
    )
      return false;
    // Older copies omit source metadata. The shipping request must still
    // bind both fields to declared outputs from the same gateway.
    return graph.attributesOf(copy.id).every((field) => {
      const original = receiptIdentifier(field)
        ? receipt
        : paidAmount(field)
          ? amount
          : undefined;
      if (!original) return true;
      if (field.valueType !== original.valueType) return false;
      const source = field.source;
      if (!source) return field.name === original.name;
      const expected = original.source;
      return (
        source.kind === 'capability-output' &&
        expected?.kind === 'capability-output' &&
        source.roleRef === expected.roleRef &&
        source.operation === expected.operation &&
        source.output === expected.output
      );
    });
  });
}

// A local custodian of other_evidence is not the issuer of a fulfillment confirmation.
export function escrowReceiptFindings(
  document: DomainModelDocument,
): ReplayFinding[] {
  const graph = createDomainGraph(document);
  const findings: ReplayFinding[] = [];
  for (const confirmation of document.entities.filter(
    isFulfillmentConfirmation,
  )) {
    const title = [confirmation.label, confirmation.name].join(' ');
    if (/退款|refund/iu.test(title)) continue;
    const incoming =
      /到账确认|收款确认|托管到账回执|(?:escrow|payment[ _-]?received|deposit)[ _-]?confirmation/iu.test(
        title,
      );
    if (
      !incoming &&
      (!/payment[ _-]?confirmation/iu.test(title) || /付款确认/iu.test(title))
    )
      continue;
    const issuer = graph.getEntity(confirmation.responsibleRoleRef ?? '');
    if (incoming && isPartyRole(issuer))
      findings.push({
        verdict: 'fail',
        reason:
          'escrowReceipt: locally issued payment confirmation ' +
          confirmation.key,
      });
    else if (!isRoleEntity(issuer) || issuer.kind !== 'third_party')
      findings.push({
        verdict: 'uncertain',
        reason:
          'escrowReceipt: unclear payment confirmation or issuer for ' +
          confirmation.key,
      });
  }
  // Use the original branch point. A later signature request can also mention shipping.
  const requests = refundBranches(graph)
    .map(({ forkedFrom }) => {
      const main = document.stories.find((s) => s.id === forkedFrom?.storyId);
      const step = main?.steps.find((s) => s.id === forkedFrom?.stepId);
      return graph.getEntity(step?.workObjectRef ?? '');
    })
    .filter(isShippingRequest);
  if (!requests.length)
    findings.push({
      verdict: 'missing',
      reason: 'escrowReceipt: missing shipping request',
    });
  for (const request of requests) {
    const fields = graph.attributesOf(request.id);
    const receipts = fields.filter(receiptIdentifier);
    const amounts = fields.filter(paidAmount);
    const prefix = 'escrowReceipt: ' + request.key + ' ';
    const [receipt] = receipts;
    const [amount] = amounts;
    if (!receipt || !amount || receipts.length !== 1 || amounts.length !== 1) {
      findings.push({
        verdict: 'uncertain',
        reason: prefix + 'cannot identify one receipt and paid amount',
      });
      continue;
    }
    const source = receipt.source;
    const paid = amount.source;
    if (
      source?.kind !== 'capability-output' ||
      paid?.kind !== 'capability-output'
    ) {
      const local = source?.kind === 'fact' || paid?.kind === 'fact';
      findings.push({
        verdict: local ? 'fail' : 'uncertain',
        reason: prefix + 'receipt or amount lacks gateway provenance',
      });
      continue;
    }
    const provider = graph.getEntity(source.roleRef);
    if (
      !isRoleEntity(provider) ||
      provider.kind !== 'third_party' ||
      source.roleRef !== paid.roleRef ||
      source.operation !== paid.operation
    ) {
      findings.push({
        verdict: 'uncertain',
        reason:
          prefix + 'cannot link receipt and amount to one gateway observation',
      });
      continue;
    }
    const outputs = provider.capabilities?.find(
      (c) => c.name === source.operation,
    )?.outputs;
    if (
      !outputs?.some(
        (o) => o.name === source.output && o.valueType === receipt.valueType,
      ) ||
      !outputs.some(
        (o) => o.name === paid.output && o.valueType === amount.valueType,
      )
    )
      findings.push({
        verdict: 'missing',
        reason: prefix + 'undeclared gateway outputs',
      });

    if (!retainsOriginal(graph, request, receipt, amount))
      findings.push({
        verdict: 'uncertain',
        reason: prefix + 'cannot trace the retained original',
      });
  }
  return findings;
}

function probe(graph: DomainGraph, branch: DomainStoryAST, hours: number) {
  const { document } = graph;
  const fork = branch.forkedFrom;
  if (!fork?.triggerRuleRef) throw new Error('missing breach trigger');
  const rule = graph.getRule(fork.triggerRuleRef);
  const main = resolveStory(document, fork.storyId);
  const request = one(
    main.steps.filter(
      (s) => s.storyId === fork.storyId && s.id === fork.stepId,
    ),
    'original request',
  );
  const entity = graph.getEntity(request.workObjectRef);
  if (
    !isShippingRequest(entity) ||
    rule?.kind !== 'breach' ||
    rule.trigger?.event !== 'on_deadline' ||
    rule.trigger.subjectRef !== entity.id
  )
    throw new Error(
      'expected shipping request and its on_deadline breach rule',
    );
  const local = resolveStory(document, branch.id).steps.filter(
    (s) => s.storyId === branch.id,
  );
  const refund = one(
    local.filter(
      (s) =>
        s.basedOn.includes(request.ref) &&
        document.relationships.some(
          (edge) =>
            edge.flowKind === 'breach_compensation' &&
            edge.breachRuleRef === rule.id &&
            edge.sourceRef === s.workObjectRef &&
            edge.targetRef === entity.id,
        ),
    ),
    'refund tied to the original request and breach rule',
  );
  const remedy = graph.getEntity(refund.workObjectRef);
  if (
    !isFulfillmentRequest(remedy) ||
    !/退款|退回|refund/iu.test(
      [remedy.name, remedy.label, remedy.fulfillmentAction].join(' '),
    ) ||
    /到账|已退|credited|settled|received/iu.test(
      [
        remedy.label,
        remedy.fulfillmentAction,
        ...local.map((s) => graph.getEntity(s.workObjectRef)?.label),
      ].join(' '),
    )
  )
    throw new Error('expected refund initiation, not settlement');

  const attrs = graph.attributesOf(entity.id);
  const receipt = one(
    attrs.filter(
      (a) =>
        a.source?.kind === 'capability-output' &&
        graph.getEntity(a.source.roleRef)?.kind === 'third_party' &&
        receiptIdentifier(a),
    ),
    'gateway receipt identifier',
  );
  const received = one(
    attrs.filter(
      (a) =>
        a.valueType === 'timestamp' &&
        !a.timeRole &&
        /收到|接收|receiv/iu.test(a.label + ' ' + a.name),
    ),
    'receipt reception timestamp',
  );
  const start = request.values[received.name];
  const deadline = timeAttributeOf(entity, 'deadline');
  if (
    !deadline ||
    !isTimestampText(start) ||
    !isTimestampText(request.asOf) ||
    Date.parse(start) > Date.parse(request.asOf) ||
    typeof request.values[receipt.name] !== 'string' ||
    !String(request.values[receipt.name]).trim()
  )
    throw new Error('missing valid receipt, reception clock or deadline');
  const duration = hours * 3600000;
  const due = shift(start, duration);
  if (!isTimestampText(refund.asOf)) throw new Error('missing refund clock');
  if (Date.parse(refund.asOf) < Date.parse(due))
    throw new ReplayViolation(
      'asOf=' +
        refund.asOf +
        ' expected=refund at or after ' +
        due +
        ' actual=missing or premature refund',
    );
  const { at, prefix, emit, command, ids } = replayPrefix(graph, main, request);
  const open = prefix.fork();
  const issued = emit(open, request);
  const id = issued.instanceId;
  // Keep request emission fixed and move only the receipt clock. This catches
  // deadlines calculated from request creation even when both clocks coincide.
  const earlier = shift(start, -1000);
  const shifted = emit(prefix.fork(), request, request.asOf, {
    ...request.values,
    [received.name]: earlier,
  });
  for (const [time, fact] of [
    [start, issued],
    [earlier, shifted],
  ] as const) {
    const actual = fact.values[deadline.name];
    if (!isTimestampText(actual))
      throw new Error('missing observed shipping deadline');
    if (Date.parse(actual) !== Date.parse(time) + duration)
      throw new ReplayViolation(
        'asOf=' +
          time +
          ' expected=' +
          shift(time, duration) +
          ' actual=' +
          String(actual) +
          ' deadline',
      );
  }
  const absent = { ...request.values };
  delete absent[receipt.name];
  const without = prefix.fork();
  without.advanceClock(request.asOf);
  const missing = without.dispatch(command(request, request.asOf, absent));
  if (
    missing.ok ||
    receipt.source?.kind !== 'capability-output' ||
    missing.code !== 'capability.contractViolation' ||
    ![receipt.name, receipt.source.output].some((name) =>
      missing.message.includes("'" + name + "'"),
    )
  )
    throw new (missing.ok ? ReplayViolation : Error)(
      'asOf=' +
        request.asOf +
        ' expected=missing receipt rejected actual=' +
        (missing.ok ? 'request opened' : missing.message),
    );

  const check = (
    runtime: FulfillmentRuntime,
    asOf: string,
    expected: 'open' | 'breached' | 'completed',
  ) => {
    runtime.advanceClock(asOf);
    const current = runtime.get(id);
    const outcome = runtime.lastDecision(id, rule.id);
    const result = runtime.dispatch({
      ...command(refund, asOf),
      expectedBreachRuleRef: rule.id,
    });
    const correct =
      expected === 'breached'
        ? result.ok &&
          current?.matchedRuleRefs?.includes(rule.id) &&
          outcome?.value === true
        : !result.ok &&
          result.code === 'state.conflict' &&
          result.message.includes(
            "request '" + entity.id + '/' + id + "' is " + expected,
          );
    if (outcome?.error) throw new Error(outcome.error);
    if (current?.requestState !== expected || !correct)
      throw new ReplayViolation(
        'asOf=' +
          asOf +
          ' expected=' +
          expected +
          ' actual=' +
          String(current?.requestState) +
          ' matched=' +
          current?.matchedRuleRefs?.join(',') +
          ' ' +
          (result.ok ? 'refund accepted' : result.message),
      );
  };
  check(open.fork(), shift(due, -1), 'open');
  check(open.fork(), due, 'breached');
  check(open.fork(), shift(due, 1), 'breached');
  const shipped = open.fork();
  const dispatch = one(
    main.steps.filter(
      (s) =>
        s.basedOn.includes(request.ref) &&
        graph
          .fulfillmentPair(entity.id)
          ?.confirmations.some((c) => c.id === s.workObjectRef),
    ),
    'dispatch confirmation',
  );
  const signature = one(
    main.steps.filter((s) => {
      const proof = graph.getEntity(s.workObjectRef);
      return (
        isFulfillmentConfirmation(proof) &&
        s.actorRef === request.actorRef &&
        /签收|buyer.*receipt|acknowledg/iu.test(proof.label + ' ' + proof.name)
      );
    }),
    'buyer signature',
  );
  if (
    !dispatch.asOf ||
    Date.parse(dispatch.asOf) > Date.parse(due) ||
    main.steps.indexOf(signature) <= main.steps.indexOf(dispatch)
  )
    throw new Error('unsupported: missing on-time dispatch before signature');
  for (const step of main.steps.slice(at + 1, main.steps.indexOf(signature))) {
    if (!step.asOf || Date.parse(step.asOf) > Date.parse(due))
      throw new Error('unsupported: future prerequisite ' + step.ref);
    emit(shipped, step);
    if (step === dispatch && shipped.get(id)?.requestState !== 'completed')
      throw new Error('dispatch did not complete original request');
  }
  check(shipped.fork(), due, 'completed');
  check(shipped.fork(), shift(due, 1), 'completed');
  if (!isTimestampText(signature.asOf))
    throw new Error('missing signature clock');
  const late =
    Date.parse(signature.asOf) > Date.parse(due)
      ? signature.asOf
      : shift(due, 1);
  const signed = emit(shipped, signature, late);
  if (
    !shipped
      .ancestors(signed.instanceId)
      .some((f) => f.instanceId === ids.get(dispatch.ref))
  )
    throw new Error('signature unrelated to dispatched shipment');
  check(shipped, late, 'completed');
}

export function escrowDeadlineFindings(
  document: DomainModelDocument,
  hours: number,
): ReplayFinding[] {
  const graph = createDomainGraph(document);
  const branches = refundBranches(graph);
  if (!branches.length)
    return [
      {
        verdict: 'missing',
        reason: 'escrowDeadline unsupported: missing refund branch',
      },
    ];
  const candidates = branches.map((branch) => {
    const fork = branch.forkedFrom;
    if (!fork)
      return {
        where: branch.id,
        finding: {
          verdict: 'missing',
          reason: 'missing fork',
        } satisfies ReplayFinding,
      };
    const source = document.stories
      .find((s) => s.id === fork.storyId)
      ?.steps.find((s) => s.id === fork.stepId);
    const where =
      'branch=' +
      branch.id +
      ' storyId=' +
      fork.storyId +
      ' stepId=' +
      fork.stepId +
      ' requestRef=' +
      source?.workObjectRef +
      ' ruleRef=' +
      fork.triggerRuleRef;
    try {
      probe(graph, branch, hours);
      return { where };
    } catch (error) {
      return {
        where,
        finding: {
          verdict: error instanceof ReplayViolation ? 'fail' : 'uncertain',
          reason: error instanceof Error ? error.message : String(error),
        } satisfies ReplayFinding,
      };
    }
  });
  const matched = candidates.filter((c) => !c.finding);
  if (matched.length === 1)
    return candidates.flatMap(({ finding }) =>
      finding?.verdict === 'fail' ? [finding] : [],
    );
  if (matched.length > 1)
    return [
      {
        verdict: 'uncertain',
        reason:
          'escrowDeadline ambiguous: ' + matched.map((c) => c.where).join(', '),
      },
    ];
  return candidates.flatMap(({ where, finding }) =>
    finding
      ? [
          {
            ...finding,
            reason: 'escrowDeadline ' + where + ' ' + finding.reason,
          },
        ]
      : [],
  );
}

export function escrowDeadlineIssues(
  document: DomainModelDocument,
  hours: number,
) {
  return escrowDeadlineFindings(document, hours).map(({ reason }) => reason);
}
