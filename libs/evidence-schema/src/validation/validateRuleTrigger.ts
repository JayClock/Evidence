import {
  ownerContextOf,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
  type EvidenceEntityAST,
} from '../model/entity.js';
import type { RelationshipAST } from '../model/relationship.js';
import type { RuleAST } from '../model/rule.js';

type ResolveEntity = (id: string) => EntityAST | undefined;
type Outgoing = (sourceRef: string) => readonly RelationshipAST[];

/** A result can be a downstream receipt or the external player of a request's evidence role. */
function confirmsRequest(
  subject: EntityAST,
  request: EvidenceEntityAST,
  outgoing: Outgoing,
  resolve: ResolveEntity,
): boolean {
  const receipts = new Set([subject.id]);
  for (const id of receipts) {
    const local = ownerContextOf(resolve(id)) === request.contextRef;
    for (const edge of outgoing(id)) {
      const target = resolve(edge.targetRef);
      if (
        edge.kind === 'plays_role' &&
        target?.category === 'role' &&
        target.kind === 'evidence' &&
        target.contextRef === request.contextRef &&
        outgoing(request.id).some(
          (ref) =>
            ref.kind === 'references' &&
            (ref.flowKind ?? 'primary') === 'primary' &&
            ref.targetRef === target.id,
        )
      )
        return true;
      if (
        edge.kind !== 'references' ||
        !local ||
        !target ||
        ownerContextOf(target) !== request.contextRef
      )
        continue;
      if (target.id === request.id) return true;
      if (
        (edge.flowKind ?? 'primary') === 'primary' &&
        isFulfillmentConfirmation(target)
      )
        receipts.add(target.id);
    }
  }
  return false;
}

interface TriggerIssue {
  field: 'subjectRef' | 'requestRef';
  code: 'rule.trigger.unresolved' | 'rule.trigger.invalidEvent';
  message: string;
}

export function ruleTriggerIssues(
  rule: RuleAST,
  edges: readonly RelationshipAST[],
  resolve: ResolveEntity,
): Iterable<TriggerIssue> {
  let bySource: Map<string, RelationshipAST[]> | undefined;
  return ruleTriggerIssuesBySource(
    rule,
    (id) =>
      (bySource ??= Map.groupBy(edges, ({ sourceRef }) => sourceRef)).get(id) ??
      [],
    resolve,
  );
}

export function* ruleTriggerIssuesBySource(
  rule: RuleAST,
  outgoing: Outgoing,
  resolve: ResolveEntity,
): Iterable<TriggerIssue> {
  const trigger = rule.trigger;
  if (!trigger) return;
  const { subjectRef, requestRef, event } = trigger;
  const subject = resolve(subjectRef);
  if (event === 'before_write' || event === 'on_write') {
    const context = resolve(rule.contextRef);
    if (
      context?.category !== 'context' ||
      context.kind !== 'domain' ||
      subject?.category !== 'participant' ||
      subject.contextRef !== context.id
    )
      yield {
        field: 'subjectRef',
        code: 'rule.trigger.invalidEvent',
        message:
          'Domain writes require a participant in the same domain context.',
      };
    return;
  }
  if (!subject)
    yield {
      field: 'subjectRef',
      code: 'rule.trigger.unresolved',
      message: `Unknown trigger subject '${subjectRef}'.`,
    };
  else if (
    subject.category !== 'evidence' ||
    (event === 'on_deadline' && !isFulfillmentRequest(subject)) ||
    (requestRef !== undefined && !isFulfillmentConfirmation(subject))
  )
    yield {
      field: 'subjectRef',
      code: 'rule.trigger.invalidEvent',
      message: `Invalid ${subject.kind} subject for ${rule.kind} ${event}.`,
    };
  else if (
    subject.contextRef !== rule.contextRef &&
    !outgoing(subjectRef).some(
      (edge) =>
        edge.kind === 'plays_role' &&
        ownerContextOf(resolve(edge.targetRef)) === rule.contextRef,
    )
  )
    yield {
      field: 'subjectRef',
      code: 'rule.trigger.invalidEvent',
      message:
        'Trigger subject must belong to the rule context or play an evidence role there.',
    };
  if (requestRef === undefined) return;
  const request = resolve(requestRef);
  if (!request)
    yield {
      field: 'requestRef',
      code: 'rule.trigger.unresolved',
      message: `Unknown trigger request '${requestRef}'.`,
    };
  else if (
    !isFulfillmentRequest(request) ||
    request.contextRef !== rule.contextRef ||
    (subject && !confirmsRequest(subject, request, outgoing, resolve))
  )
    yield {
      field: 'requestRef',
      code: 'rule.trigger.invalidEvent',
      message:
        'The subject must confirm this fulfillment request in the rule context.',
    };
}
