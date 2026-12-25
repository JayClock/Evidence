import { z } from 'zod';
import {
  type CardinalityAST,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type RelationshipAST,
  type RuleAST,
  decisionRequestRef,
  sameBreachDecision,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
} from '@evidence/schema';
import { completionExpressionFor } from '@evidence/cel';
import { createDomainGraph } from '@evidence/model-core';

import {
  fail,
  requireContractContext,
  requireEntity,
  requirePartyRole,
} from './guards.js';
import { RuleCommonDraftSchema, mutateRules } from './batchRules.js';
import { entityIdOf } from './resolveRef.js';
import { assertMandatoryTime } from './derivationMutations.js';
import { createRelationshipMutator } from './relationshipMutations.js';
import { assertRelationshipValid } from './relationshipGuards.js';
import { createRuleMutator } from './ruleMutations.js';

export function oppositeContractRole(
  draft: DomainModelDocument,
  contextRef: string,
  roleRef: string,
  evidenceKey?: string,
): string {
  const roles = createDomainGraph(draft).rootContractOf(contextRef)?.roleRefs;
  const other = roles?.find((ref) => ref !== roleRef);
  if (roles?.length !== 2 || !roles.includes(roleRef) || !other)
    fail(
      'context.responsibility',
      '请使用根合同的双方当事方角色确定履约责任。',
      [],
      evidenceKey === undefined
        ? undefined
        : {
            objectRef: evidenceKey,
            field: ['responsibleRoleRef'],
            contextRef,
            candidates: roles?.flatMap((ref) => {
              const role = draft.entities.find(({ id }) => id === ref);
              return role ? [role.key] : [];
            }),
          },
    );
  return other;
}

type PairCardinalities = {
  sourceCardinality?: CardinalityAST;
  targetCardinality?: CardinalityAST;
};
const one = { min: 1, max: 1 } as const;

export interface PairFulfillmentInput extends PairCardinalities {
  /** Request whose result side is being paired. */
  requestRef: string;
  /** Confirmation that decides the request; it must belong to the same Context. */
  confirmationRef: string;
  ruleId?: string;
  label?: string;
  description?: string;
  expression?: string;
  /** Reference id; the pair is one confirmation referencing one request. */
  referenceId?: string;
}

export interface PairFulfillmentResult {
  request: EvidenceEntityAST;
  confirmation: EvidenceEntityAST;
  rule: RuleAST;
  /** `null` when the confirmation already referenced the request. */
  reference: RelationshipAST | null;
}

const requirePairMembers = (
  document: DomainModelDocument,
  input: Pick<PairFulfillmentInput, 'requestRef' | 'confirmationRef'>,
): {
  request: EvidenceEntityAST;
  confirmation: EvidenceEntityAST;
  contextRef: string;
} => {
  const request = requireEntity(document, input.requestRef);
  const confirmation = requireEntity(document, input.confirmationRef);

  if (!isFulfillmentRequest(request)) {
    fail(
      'context.responsibility',
      `'${request.id}' is not a fulfillment request.`,
    );
  }

  if (!isFulfillmentConfirmation(confirmation)) {
    fail(
      'context.responsibility',
      `'${confirmation.id}' is not a fulfillment confirmation; a supporting proof cannot close a request.`,
    );
  }

  if (
    request.contextRef === undefined ||
    request.contextRef !== confirmation.contextRef
  ) {
    fail(
      'context.responsibility',
      'request and confirmation must belong to the same Contract Context.',
      [request.id, confirmation.id],
    );
  }

  requireContractContext(document, request.contextRef);

  return { request, confirmation, contextRef: request.contextRef };
};

/** Links the result to its request without implying a completion rule. */
export const linkFulfillmentConfirmationMutator = (
  draft: DomainModelDocument,
  request: EvidenceEntityAST,
  confirmation: EvidenceEntityAST,
  options?: PairCardinalities & { referenceId?: string; singleton?: boolean },
): RelationshipAST | null => {
  if (
    !isFulfillmentRequest(request) ||
    !isFulfillmentConfirmation(confirmation) ||
    request.contextRef !== confirmation.contextRef
  )
    fail(
      'context.responsibility',
      '履约请求和确认必须同属一个合同上下文，或同时尚无归属。',
    );
  if (request.contextRef !== undefined)
    requireContractContext(draft, request.contextRef);
  const existing = draft.relationships.find(
    (edge) =>
      edge.kind === 'references' &&
      (edge.flowKind === undefined || edge.flowKind === 'primary') &&
      edge.sourceRef === confirmation.id &&
      edge.targetRef === request.id,
  );
  if (existing) {
    assertRelationshipValid(draft, existing);
    return null;
  }
  const sourceCardinality =
    options?.sourceCardinality ?? (options?.singleton ? one : undefined);
  return createRelationshipMutator(draft, {
    type: 'relationship',
    id:
      options?.referenceId ??
      `relation.${confirmation.key}-references-${request.key}`,
    kind: 'references',
    sourceRef: confirmation.id,
    targetRef: request.id,
    label: '确认引用所属请求',
    ...(sourceCardinality && { sourceCardinality }),
    targetCardinality: options?.targetCardinality ?? one,
  });
};

/** True when a rule already decides this request's completion. */
export const completionRuleOf = (
  document: DomainModelDocument,
  requestRef: string,
): RuleAST | undefined =>
  document.rules.find(
    (rule) =>
      rule.kind === 'completion' && decisionRequestRef(rule) === requestRef,
  );

export const pairFulfillmentMutator = (
  draft: DomainModelDocument,
  input: PairFulfillmentInput,
): PairFulfillmentResult => {
  const { request, confirmation, contextRef } = requirePairMembers(
    draft,
    input,
  );
  const existingRule = completionRuleOf(draft, request.id);

  if (existingRule !== undefined) {
    fail(
      'rule.duplicate',
      `request '${request.id}' is already decided by rule '${existingRule.id}'.`,
      [existingRule.id],
    );
  }

  if (input.expression === undefined) {
    assertMandatoryTime('request', request);
    assertMandatoryTime('confirmation', confirmation);
  }
  const expression =
    input.expression ?? completionExpressionFor(request, confirmation);
  if (expression === undefined)
    fail(
      'attribute.time.missing',
      'A default completion rule needs the request window and confirmation time.',
    );
  const rule: RuleAST = {
    type: 'rule',
    id: input.ruleId ?? `rule.${request.key}-completed`,
    kind: 'completion',
    trigger: {
      event: 'on_emit',
      subjectRef: confirmation.id,
      requestRef: request.id,
    },
    label: input.label ?? `${request.label}完成判断`,
    description:
      input.description ??
      `${confirmation.label}在请求有效期内形成时，${request.label}履约完成。`,
    contextRef,
    bindings: {
      request: { ref: request.id },
      confirmations: { ref: confirmation.id, cardinality: 'many' },
    },
    expression,
    resultType: 'bool',
  };
  const reference = linkFulfillmentConfirmationMutator(
    draft,
    request,
    confirmation,
    {
      singleton: true,
      sourceCardinality: input.sourceCardinality,
      targetCardinality: input.targetCardinality,
      ...(input.referenceId === undefined
        ? {}
        : { referenceId: input.referenceId }),
    },
  );
  createRuleMutator(draft, rule);
  return { request, confirmation, rule, reference };
};
export const CompletionDraftSchema = RuleCommonDraftSchema.pick({
  id: true,
  description: true,
  label: true,
  expression: true,
  bindings: true,
  notes: true,
}).partial({ bindings: true });

/** Write a fulfillment pair (or a completion rule on an existing chain). */
export function writeFulfillmentPair(
  draft: DomainModelDocument,
  input: Pick<PairFulfillmentInput, 'requestRef' | 'confirmationRef'> & {
    contextRef?: string;
    completionRule?: z.output<typeof CompletionDraftSchema>;
    singleton?: boolean;
  },
): string[] {
  const { requestRef, confirmationRef, completionRule, singleton } = input;
  const ids = {
    requestRef: entityIdOf(draft, requestRef),
    confirmationRef: entityIdOf(draft, confirmationRef),
  };
  const { request, confirmation, contextRef } = requirePairMembers(draft, ids);
  if (input.contextRef !== undefined && contextRef !== input.contextRef)
    fail(
      'context.responsibility',
      `履约对 ${requestRef} / ${confirmationRef} 必须属于指定合同。`,
    );
  if (
    !request.responsibleRoleRef ||
    !confirmation.responsibleRoleRef ||
    request.responsibleRoleRef === confirmation.responsibleRoleRef
  )
    fail(
      'relationship.fulfillment.sameResponsibleRole',
      `履约请求 ${requestRef} 和确认 ${confirmationRef} 必须由合同双方分别负责。`,
    );
  requirePartyRole(draft, request.responsibleRoleRef);
  requirePartyRole(draft, confirmation.responsibleRoleRef);
  if (completionRule) {
    // A downstream confirmation can decide completion through an earlier
    // confirmation. A shortcut edge would change its topology and write route.
    const connected = createDomainGraph(draft)
      .fulfillmentPair(request.id)
      ?.confirmations.some(({ id }) => id === confirmation.id);
    const reference = connected
      ? null
      : linkFulfillmentConfirmationMutator(draft, request, confirmation, {
          singleton,
        });
    const { bindings, ...rule } = completionRule;
    return [
      ...(reference ? [reference.id] : []),
      ...mutateRules(draft, {
        upsert: [
          {
            rule: {
              ...rule,
              type: 'rule',
              kind: 'completion',
              contextRef,
              resultType: 'bool',
              trigger: {
                event: 'on_emit',
                subjectRef: confirmation.id,
                requestRef: request.id,
              },
              bindings: bindings ?? {
                request: { ref: request.id },
                confirmations: { ref: confirmation.id, cardinality: 'many' },
              },
            },
          },
        ],
      }).createdIds,
    ];
  }
  if (completionRuleOf(draft, request.id)) {
    const reference = linkFulfillmentConfirmationMutator(
      draft,
      request,
      confirmation,
    );
    return reference ? [reference.id] : [];
  }
  const { reference, rule } = pairFulfillmentMutator(draft, ids);
  return reference ? [reference.id, rule.id] : [rule.id];
}

export interface BindBreachRuleInput {
  requestRef: string;
  rule: Omit<
    Extract<RuleAST, { kind: 'completion' | 'breach' }>,
    'type' | 'kind' | 'contextRef'
  >;
}

export const bindBreachRuleMutator = (
  draft: DomainModelDocument,
  input: BindBreachRuleInput,
): RuleAST => {
  const request = requireEntity(draft, input.requestRef);

  if (!isFulfillmentRequest(request)) {
    fail(
      'context.responsibility',
      `'${request.id}' is not a fulfillment request.`,
    );
  }

  if (request.contextRef === undefined) {
    fail(
      'rule.context',
      'A breach rule needs a request in a Contract Context.',
    );
  }
  const { trigger } = input.rule;
  if (decisionRequestRef({ kind: 'breach', trigger }) !== request.id) {
    fail(
      'rule.context',
      'a breach trigger must identify the request it decides.',
      [request.id],
    );
  }

  const { id, label, description, bindings, expression, resultType, notes } =
    input.rule;
  const rule: RuleAST = {
    type: 'rule',
    kind: 'breach',
    trigger,
    id,
    label,
    description,
    contextRef: request.contextRef,
    bindings,
    expression,
    resultType,
    ...(notes === undefined ? {} : { notes }),
  };

  const existing = draft.rules.find((candidate) =>
    sameBreachDecision(candidate, rule),
  );
  if (existing)
    fail(
      'rule.duplicate',
      `Decision duplicates breach rule '${existing.id}'; edit it with mutate_rules.`,
      [existing.id],
    );
  return createRuleMutator(draft, rule);
};
