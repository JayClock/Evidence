import { z } from 'zod';
import {
  AttributeNameSchema,
  FulfillmentActionSchema,
  NamedEntitySchema,
  EVIDENCE_TIME_ATTRIBUTES,
  TimestampSchema,
  isContractEntity,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type AttributeAST,
  type DomainModelDocument,
  type EvidenceEntityAST,
  type RuleAST,
  type DomainStoryAST,
  type TerminalRemedyKind,
  type TimeRole,
} from '@evidence/schema';

import { nonEmptyText } from '../operators/inputSchemas.js';
import { EntityRefSchema } from './resolveRef.js';
import { completionExpressionFor } from '@evidence/cel';
import { createDomainGraph } from '@evidence/model-core';
import { addAttributeMutator } from './attributeMutations.js';
import { forkStory, requireStory } from './storyMutations.js';
import {
  allocateEntityIdentities,
  createEntityMutator,
  modelEntityKeys,
  uniqueEntityKey,
  type EntityIdentity,
} from './entityMutations.js';
import { assertEntityEdits } from './entityEdits.js';
import {
  bindBreachRuleMutator,
  completionRuleOf,
  linkFulfillmentConfirmationMutator,
  oppositeContractRole,
  pairFulfillmentMutator,
} from './fulfillmentPairMutations.js';
import {
  requireAttribute,
  requireContractContext,
  requireEntity,
  requirePartyRole,
} from './guards.js';
import type { OperatorResult } from './operators.js';
import { createRelationshipMutator } from './relationshipMutations.js';
import { promoteEvidenceToConfirmation } from './promoteEvidenceToConfirmation.js';
import { SERVICE_ID_ATTRIBUTE, withServiceId } from './serviceId.js';

type Time = Pick<AttributeAST, 'name' | 'label' | 'meaning'> & {
  timeRole: TimeRole;
};

const timestamp = (time: Time): AttributeAST => ({
  ...time,
  valueType: 'timestamp',
  required: true,
  keyData: true,
});

export const FulfillmentRequestFieldsSchema = NamedEntitySchema.extend({
  responsibleRoleRef: EntityRefSchema.optional(),
  deadlineMeaning: nonEmptyText,
  fulfillmentAction: FulfillmentActionSchema.optional().describe(
    '义务方应完成的业务动作，不是请求或确认单据名称。',
  ),
});

export const SplitToPairDraftSchema = z.strictObject({
  kind: z.literal('split_to_pair'),
  request: z.discriminatedUnion('mode', [
    FulfillmentRequestFieldsSchema.extend({ mode: z.literal('create') }),
    z.strictObject({ mode: z.literal('reuse'), ref: EntityRefSchema }),
  ]),
  fulfillerRoleRef: EntityRefSchema.optional(),
  inputAttributes: z
    .array(
      z.strictObject({
        confirmationAttribute: AttributeNameSchema,
        requestAttribute: AttributeNameSchema,
      }),
    )
    .optional(),
});

type RequestFields = z.output<typeof FulfillmentRequestFieldsSchema>;
type NamedEvidence = Pick<
  EvidenceEntityAST,
  'name' | 'label' | 'responsibleRoleRef'
> & { key?: string };
type KeyDataFields = Pick<
  AttributeAST,
  'name' | 'label' | 'meaning' | 'valueType' | 'required'
>[];
type ConfirmationFields = NamedEvidence & {
  occurrence?: Pick<AttributeAST, 'label' | 'meaning'>;
  keyData?: KeyDataFields;
};

type CompensationPair = {
  kind: 'compensation_pair';
  request: Omit<RequestFields, 'key'> & { key?: string };
  confirmation: ConfirmationFields;
};
type TerminalEscalation = {
  kind: 'terminal_escalation';
  remedyKind: TerminalRemedyKind;
  handoff: NamedEvidence & { keyData?: KeyDataFields };
};
type BreachOutcome<Outcome = CompensationPair | TerminalEscalation> = {
  requestRef: string;
  condition: string;
  forkSource?: Pick<
    NonNullable<DomainStoryAST['forkedFrom']>,
    'storyId' | 'stepId' | 'asOf'
  > &
    Partial<Pick<DomainStoryAST['steps'][number], 'narration' | 'values'>>;
  breachRule?: Pick<
    RuleAST,
    'id' | 'label' | 'description' | 'expression' | 'bindings'
  > & {
    trigger: NonNullable<RuleAST['trigger']>;
  };
  outcome: Outcome;
};

export function addRequestWithProofRole(
  draft: DomainModelDocument,
  contextRef: string,
  request: RequestFields,
  roleRef: string,
) {
  const role = requireEntity(draft, roleRef);
  if (
    role.category !== 'role' ||
    role.kind !== 'evidence' ||
    role.contextRef !== contextRef
  )
    throw new Error('请选用本合同上下文内的凭证角色。');
  const [identity] = allocateEntityIdentities(draft, [request.key]);
  const obligation = addRequest(draft, request, identity!, contextRef);
  createRelationshipMutator(draft, {
    type: 'relationship',
    id: `relation.${obligation.key}-proof`,
    kind: 'references',
    sourceRef: obligation.id,
    targetRef: role.id,
    label: '履约确认凭证角色',
  });
  return { createdIds: [obligation.id] };
}

const setRole = (
  draft: DomainModelDocument,
  entity: EvidenceEntityAST,
  roleRef?: string,
) => {
  if (roleRef === undefined) return;
  const role = requirePartyRole(draft, roleRef);
  if (entity.contextRef !== role.contextRef) {
    throw new Error(`责任角色 ${roleRef} 必须属于凭证所在的上下文。`);
  }
  if (
    entity.responsibleRoleRef !== undefined &&
    entity.responsibleRoleRef !== roleRef
  ) {
    throw new Error(`凭证 ${entity.id} 已有责任角色，不能在配对时覆盖。`);
  }
  if (draft.entities.some((item) => item.id === entity.id)) {
    assertEntityEdits(draft, [{ ...entity, responsibleRoleRef: roleRef }]);
  }
  entity.responsibleRoleRef = roleRef;
};

const addRequest = (
  draft: DomainModelDocument,
  input: Omit<RequestFields, 'key'>,
  identity: EntityIdentity,
  contextRef: string,
  { idFromInput = false }: { idFromInput?: boolean } = {},
): EvidenceEntityAST => {
  const entity: EvidenceEntityAST = {
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_request',
    stage: 'fulfillment',
    ...identity,
    name: input.name,
    label: input.label,
    ...(input.fulfillmentAction === undefined
      ? {}
      : { fulfillmentAction: input.fulfillmentAction.trim() }),
    contextRef,
    attributes: [
      ...(idFromInput ? [] : withServiceId()),
      {
        ...timestamp({
          name: EVIDENCE_TIME_ATTRIBUTES.fulfillment_request.start,
          label: '发起时间',
          meaning: '履约请求发起的业务时间。',
          timeRole: 'start',
        }),
        source: { kind: 'fact' },
      },
    ],
  };
  entity.attributes!.push(
    timestamp({
      name: EVIDENCE_TIME_ATTRIBUTES.fulfillment_request.deadline,
      label: '履约截止时间',
      meaning: input.deadlineMeaning,
      timeRole: 'deadline',
    }),
  );
  setRole(draft, entity, input.responsibleRoleRef);
  createEntityMutator(draft, entity);
  attachRootContract(draft, entity);
  return entity;
};

export const attachRootContract = (
  draft: DomainModelDocument,
  request: EvidenceEntityAST,
) => {
  if (request.contextRef === undefined) return;
  const context = requireContractContext(draft, request.contextRef);
  const contract = draft.entities.find(
    ({ id }) => id === context.rootRefs?.[0],
  );
  if (!isContractEntity(contract)) return;
  const root = contract.id;
  if (
    draft.relationships.some(
      (edge) =>
        edge.kind === 'references' &&
        edge.sourceRef === request.id &&
        edge.targetRef === root,
    )
  )
    return;
  createRelationshipMutator(draft, {
    type: 'relationship',
    id: `relation.${request.key}-uses-${contract.key}`,
    kind: 'references',
    sourceRef: request.id,
    targetRef: root,
    label: '请求依据根合同',
  });
};

const addCompletionIfKnown = (
  draft: DomainModelDocument,
  request: EvidenceEntityAST,
) => {
  if (request.contextRef === undefined || completionRuleOf(draft, request.id))
    return;
  const confirmations =
    createDomainGraph(draft).fulfillmentPair(request.id)?.confirmations ?? [];
  if (
    confirmations.length !== 1 ||
    completionExpressionFor(request, confirmations[0]!) === undefined
  )
    return;
  pairFulfillmentMutator(draft, {
    requestRef: request.id,
    confirmationRef: confirmations[0]!.id,
  });
};

const addConfirmation = (
  draft: DomainModelDocument,
  request: EvidenceEntityAST,
  input: ConfirmationFields,
  identity: EntityIdentity,
  completion = true,
) => {
  const confirmation: EvidenceEntityAST = {
    type: 'entity',
    category: 'evidence',
    kind: 'fulfillment_confirmation',
    stage: 'fulfillment',
    ...identity,
    name: input.name,
    label: input.label,
    contextRef: request.contextRef,
    attributes: withServiceId([
      {
        ...timestamp({
          ...(input.occurrence ?? {
            label: '确认时间',
            meaning: '履约结果获得确认的业务时间。',
          }),
          name: EVIDENCE_TIME_ATTRIBUTES.fulfillment_confirmation.occurrence,
          timeRole: 'occurrence',
        }),
        source: { kind: 'fact' },
      },
      ...(input.keyData ?? []).map((field) => ({
        ...field,
        keyData: true,
      })),
    ]),
  };
  setRole(draft, confirmation, input.responsibleRoleRef);
  createEntityMutator(draft, confirmation);
  linkFulfillmentConfirmationMutator(draft, request, confirmation);
  if (completion) addCompletionIfKnown(draft, request);
  return confirmation;
};

export const splitEvidenceToPairMutator = (
  draft: DomainModelDocument,
  input: Omit<z.output<typeof SplitToPairDraftSchema>, 'kind'> & {
    evidenceRef: string;
  },
): OperatorResult => {
  const confirmation = requireEntity(draft, input.evidenceRef);
  const graph = createDomainGraph(draft);
  if (
    graph
      .outgoing(confirmation.id)
      .some((edge) => edge.terminalRemedyKind !== undefined)
  )
    throw new Error('争议移交凭证不能作为履约确认。');
  if (
    !isEvidenceEntity(confirmation) ||
    (confirmation.kind !== 'fulfillment_confirmation' &&
      confirmation.kind !== 'other_evidence') ||
    graph.evidenceStageOf(confirmation) !== 'fulfillment'
  )
    throw new Error('请选择履约阶段的事实凭证或履约确认。');
  if (confirmation.contextRef !== undefined)
    requireContractContext(draft, confirmation.contextRef);
  const request =
    input.request.mode === 'create'
      ? addRequest(
          draft,
          {
            ...input.request,
            responsibleRoleRef:
              input.request.responsibleRoleRef ??
              graph
                .rootContractOf(confirmation.contextRef)
                ?.roleRefs?.find(
                  (ref) =>
                    ref !==
                    (input.fulfillerRoleRef ?? confirmation.responsibleRoleRef),
                ),
          },
          allocateEntityIdentities(draft, [input.request.key])[0]!,
          confirmation.contextRef,
          {
            // A mapped request field is an explicit caller-supplied attribute.
            idFromInput: input.inputAttributes?.some(
              ({ requestAttribute }) =>
                requestAttribute === SERVICE_ID_ATTRIBUTE.name,
            ),
          },
        )
      : requireEntity(draft, input.request.ref);
  if (!isFulfillmentRequest(request))
    throw new Error('只能复用已存在的履约请求。');
  if (request.contextRef !== confirmation.contextRef)
    throw new Error('不能跨合同或只给履约对的一端分配合同。');
  if (
    draft.relationships.some(
      (edge) =>
        edge.kind === 'references' &&
        (edge.flowKind === undefined || edge.flowKind === 'primary') &&
        edge.sourceRef === confirmation.id &&
        edge.targetRef !== request.id &&
        isFulfillmentRequest(
          draft.entities.find(({ id }) => id === edge.targetRef),
        ),
    )
  ) {
    throw new Error('该确认已关联其他请求，请核对既有履约关系。');
  }
  setRole(draft, confirmation, input.fulfillerRoleRef);
  promoteEvidenceToConfirmation(draft, confirmation);
  confirmation.stage = 'fulfillment';
  const mapped = new Set<string>();
  for (const link of input.inputAttributes ?? []) {
    const result = requireAttribute(confirmation, link.confirmationAttribute);
    if (
      mapped.has(result.name) ||
      result.timeRole !== undefined ||
      result.derivedByRuleRef !== undefined
    ) {
      throw new Error(`不能将 ${result.name} 作为申请填报的确认字段。`);
    }
    mapped.add(result.name);
    const source = {
      kind: 'reference',
      entityRef: request.id,
      attribute: link.requestAttribute,
    } as const;
    if (
      result.source !== undefined &&
      (!('entityRef' in result.source) ||
        result.source.kind !== source.kind ||
        result.source.entityRef !== source.entityRef ||
        result.source.attribute !== source.attribute)
    ) {
      throw new Error(`字段 ${result.name} 已有来源，请先澄清冲突。`);
    }
    const existing = request.attributes?.find(
      ({ name }) => name === link.requestAttribute,
    );
    if (existing === undefined) {
      addAttributeMutator(draft, request.id, {
        name: link.requestAttribute,
        label: result.label,
        meaning: `申请人填报：${result.meaning}`,
        valueType: result.valueType,
        required: result.required,
        keyData: true,
        source: { kind: 'fact' },
      });
    } else if (
      existing.timeRole !== undefined ||
      existing.derivedByRuleRef !== undefined ||
      (existing.source !== undefined && existing.source.kind !== 'fact')
    ) {
      throw new Error(`请求字段 ${existing.name} 不是申请人填报项。`);
    } else {
      existing.source = { kind: 'fact' };
      existing.keyData = true;
    }
    result.source = source;
    result.keyData = true;
  }
  linkFulfillmentConfirmationMutator(draft, request, confirmation);
  attachRootContract(draft, request);
  addCompletionIfKnown(draft, request);
  return { createdIds: input.request.mode === 'create' ? [request.id] : [] };
};

type BreachOutcomeOptions = { completion?: boolean };
type BreachOutcomeResult = OperatorResult & { outcomeRef: string };

export function recordBreachOutcomeMutator(
  draft: DomainModelDocument,
  input: BreachOutcome<CompensationPair>,
  options?: BreachOutcomeOptions,
): BreachOutcomeResult & { confirmationRef: string };
export function recordBreachOutcomeMutator(
  draft: DomainModelDocument,
  input: BreachOutcome<TerminalEscalation>,
  options?: BreachOutcomeOptions,
): BreachOutcomeResult;
export function recordBreachOutcomeMutator(
  draft: DomainModelDocument,
  { requestRef, condition, outcome, breachRule, forkSource }: BreachOutcome,
  { completion = true }: BreachOutcomeOptions = {},
): BreachOutcomeResult & { confirmationRef?: string } {
  const original = requireEntity(draft, requestRef);
  if (!isFulfillmentRequest(original)) throw new Error('请选择原履约请求。');
  const { contextRef } = original;
  const { start, deadline } = EVIDENCE_TIME_ATTRIBUTES.fulfillment_request;
  const expiredAt =
    forkSource && outcome.kind === 'compensation_pair'
      ? TimestampSchema.safeParse(forkSource.values?.[deadline])
      : undefined;
  if (expiredAt && !expiredAt.success)
    throw new Error(
      '请在 expired_at 填写经业务确认的履约截止时间（含时区的 RFC 3339 时间戳）。',
    );
  if (
    draft.relationships.some(
      (edge) =>
        (edge.flowKind === 'breach_compensation' ||
          edge.terminalRemedyKind !== undefined) &&
        edge.targetRef === requestRef &&
        edge.notes?.trim() === condition,
    )
  ) {
    throw new Error('这个触发条件已有处理分支，请在现有分支继续澄清。');
  }
  const createBranch = (evidence: EvidenceEntityAST): string[] => {
    if (!forkSource) return [];
    const { storyId, stepId, asOf, narration } = forkSource;
    const sourceStory = requireStory(draft, storyId);
    const anchor = sourceStory.steps.find((step) => step.id === stepId);
    if (!anchor) throw new Error(`Unknown fork anchor '${stepId}'`);
    const branchAsOf = asOf ?? anchor.asOf;
    const branchTime =
      branchAsOf === undefined ? undefined : Date.parse(branchAsOf);
    if (
      branchTime !== undefined &&
      anchor.asOf &&
      branchTime < Date.parse(anchor.asOf)
    )
      throw new Error('违约分支首步的业务时点不能早于分叉锚点步骤。');
    const values = { ...forkSource.values };
    if (outcome.kind === 'compensation_pair') {
      if (branchTime !== undefined && Object.hasOwn(values, start)) {
        const startedAt = TimestampSchema.safeParse(values[start]);
        if (!startedAt.success || Date.parse(startedAt.data) !== branchTime)
          throw new Error(
            '补偿请求的发起时间 started_at 必须与分支首步的业务时点一致。',
          );
      }
      if (
        expiredAt?.success &&
        branchTime !== undefined &&
        Date.parse(expiredAt.data) < branchTime
      )
        throw new Error(
          '履约截止时间 expired_at 不能早于违约分支首步的业务时点。',
        );
      if (branchAsOf !== undefined) values[start] = branchAsOf;
    }
    const id = `${storyId}.${evidence.key}`;
    forkStory(draft, {
      id,
      title: evidence.label,
      primaryContextRef: sourceStory.primaryContextRef,
      forkedFrom: {
        storyId,
        stepId,
        ...(asOf !== undefined && { asOf }),
        reason: condition,
        ...(breachRule && { triggerRuleRef: breachRule.id }),
      },
      steps: [
        {
          id: 'step-1',
          sequence: 1,
          actorRef: evidence.responsibleRoleRef ?? anchor.actorRef,
          activity: outcome.kind === 'terminal_escalation' ? '提交' : '发起',
          workObjectRef: evidence.id,
          asOf: branchAsOf,
          basedOn: [`${storyId}#${anchor.id}`],
          values,
          ...(narration === undefined ? {} : { narration }),
        },
      ],
    });
    return [id];
  };
  const ruleIds =
    breachRule === undefined
      ? []
      : [
          bindBreachRuleMutator(draft, {
            requestRef,
            rule: { ...breachRule, resultType: 'bool' },
          }).id,
        ];
  if (outcome.kind === 'terminal_escalation') {
    const { handoff } = outcome;
    const key =
      handoff.key ??
      uniqueEntityKey(
        'evidence.handoff',
        `${original.key}-${outcome.remedyKind}`,
        modelEntityKeys(draft),
      );
    const [identity] = allocateEntityIdentities(draft, [key]);
    const evidence: EvidenceEntityAST = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      ...identity!,
      name: handoff.name,
      label: handoff.label,
      contextRef,
      attributes: withServiceId([
        timestamp({
          name: EVIDENCE_TIME_ATTRIBUTES.other_evidence.occurrence,
          label: '移交时间',
          meaning: '移交争议处理的业务时间。',
          timeRole: 'occurrence',
        }),
        ...(handoff.keyData ?? []).map((field) => ({
          ...field,
          keyData: true,
        })),
      ]),
    };
    setRole(
      draft,
      evidence,
      handoff.responsibleRoleRef ?? original.responsibleRoleRef,
    );
    createEntityMutator(draft, evidence);
    const edge = createRelationshipMutator(draft, {
      type: 'relationship',
      id: `relation.${evidence.key}-escalates-${original.key}`,
      kind: 'references',
      flowKind: 'escalation',
      terminalRemedyKind: outcome.remedyKind,
      sourceRef: evidence.id,
      targetRef: requestRef,
      label: '移交争议处理',
      notes: condition,
    });
    return {
      outcomeRef: evidence.id,
      createdIds: [...ruleIds, evidence.id, edge.id, ...createBranch(evidence)],
    };
  }
  const { confirmation: confirmedOutcome } = outcome;
  const taken = modelEntityKeys(draft);
  if (confirmedOutcome.key !== undefined) taken.add(confirmedOutcome.key);
  const requestKey =
    outcome.request.key ??
    uniqueEntityKey('request.compensation', original.key, taken);
  taken.add(requestKey);
  const [requestIdentity, confirmationIdentity] = allocateEntityIdentities(
    draft,
    [
      requestKey,
      confirmedOutcome.key ??
        uniqueEntityKey('confirmation.compensation', requestKey, taken),
    ],
  );
  const explicitConfirmationRole = confirmedOutcome.responsibleRoleRef;
  const requestRole =
    outcome.request.responsibleRoleRef ??
    (explicitConfirmationRole === undefined
      ? original.responsibleRoleRef
      : oppositeContractRole(draft, contextRef, explicitConfirmationRole));
  const confirmationRole =
    explicitConfirmationRole ??
    (requestRole !== undefined
      ? oppositeContractRole(draft, contextRef, requestRole)
      : undefined);
  const request = addRequest(
    draft,
    { ...outcome.request, responsibleRoleRef: requestRole },
    requestIdentity!,
    contextRef,
  );
  const confirmation = addConfirmation(
    draft,
    request,
    { ...confirmedOutcome, responsibleRoleRef: confirmationRole },
    confirmationIdentity!,
    completion,
  );
  const createdIds = [...ruleIds, request.id, confirmation.id];
  const edge = createRelationshipMutator(draft, {
    type: 'relationship',
    id: `relation.${request.key}-compensates-${original.key}`,
    kind: 'references',
    flowKind: 'breach_compensation',
    sourceRef: request.id,
    targetRef: requestRef,
    label: '补偿原履约请求',
    notes: condition,
  });
  return {
    outcomeRef: request.id,
    confirmationRef: confirmation.id,
    createdIds: [...createdIds, edge.id, ...createBranch(request)],
  };
}

export const assignFulfillmentContextMutator = (
  draft: DomainModelDocument,
  input: { requestRef: string; contextRef: string },
): OperatorResult => {
  requireContractContext(draft, input.contextRef);
  if (!isFulfillmentRequest(requireEntity(draft, input.requestRef)))
    throw new Error('请选择履约请求。');
  const entities = new Map(
    draft.entities
      .filter(isEvidenceEntity)
      .map((entity) => [entity.id, entity]),
  );
  const neighbors = new Map<string, string[]>();
  for (const edge of draft.relationships) {
    if (edge.kind !== 'references') continue;
    const source = entities.get(edge.sourceRef);
    const target = entities.get(edge.targetRef);
    if (
      !isFulfillmentRequest(target) ||
      source === undefined ||
      !(
        (isFulfillmentConfirmation(source) &&
          (edge.flowKind === undefined || edge.flowKind === 'primary')) ||
        (isFulfillmentRequest(source) &&
          edge.flowKind === 'breach_compensation') ||
        edge.terminalRemedyKind !== undefined
      )
    )
      continue;
    for (const [from, to] of [
      [source.id, target.id],
      [target.id, source.id],
    ] as const) {
      const list = neighbors.get(from) ?? [];
      list.push(to);
      neighbors.set(from, list);
    }
  }
  const related = new Set([input.requestRef]);
  for (const ref of related) {
    for (const neighbor of neighbors.get(ref) ?? []) related.add(neighbor);
    const entity = entities.get(ref)!;
    if (
      entity.contextRef !== undefined &&
      entity.contextRef !== input.contextRef
    ) {
      throw new Error(`凭证 ${entity.id} 已归属另一份合同，不能单边迁移。`);
    }
  }
  for (const ref of related) entities.get(ref)!.contextRef = input.contextRef;
  for (const ref of related) {
    const entity = entities.get(ref)!;
    if (!isFulfillmentRequest(entity)) continue;
    attachRootContract(draft, entity);
    addCompletionIfKnown(draft, entity);
  }
  return { createdIds: [] };
};
