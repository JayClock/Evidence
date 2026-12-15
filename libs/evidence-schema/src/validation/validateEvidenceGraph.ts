import type { DomainModelDocument } from '../model/document.js';
import {
  isContractContext,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isPreContractContext,
} from '../model/entity.js';
import {
  channelParticipantReferences,
  isChannelEvidence,
  isNegotiationReference,
} from '../queries/channelNegotiation.js';
import {
  addIssue,
  entityOf,
  type IssueContext,
  type ModelIndex,
} from './modelIndex.js';

export function validateEvidenceGraph(
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: IssueContext,
): void {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const resolve = (id: string) => entityOf(index, id);
  const outgoing = (id: string) => index.outgoing.get(id) ?? [];
  const incoming = Map.groupBy(
    document.relationships,
    ({ targetRef }) => targetRef,
  );
  const paired = new Set<string>();
  const channelRounds = Map.groupBy(
    document.entities.filter(isChannelEvidence),
    ({ contextRef }) => contextRef,
  );
  for (const [position, entity] of document.entities.entries()) {
    if (entity.category === 'evidence' && entity.kind === 'contract') {
      const owner = resolve(entity.contextRef);
      if (!isContractContext(owner) || owner.rootRefs?.[0] !== entity.id)
        addIssue(
          ctx,
          'entity.contractRoot.required',
          ['entities', position, 'contextRef'],
          '合同必须是其上下文的唯一根凭证。',
          entity.id,
        );
    }
    if (isFulfillmentRequest(entity)) {
      const owner = resolve(entity.contextRef);
      const references = outgoing(entity.id).filter(
        ({ kind }) => kind === 'references',
      );
      if (
        isContractContext(owner) &&
        !references.some(
          ({ targetRef, flowKind }) =>
            (flowKind ?? 'primary') === 'primary' &&
            targetRef === owner.rootRefs?.[0],
        )
      )
        addIssue(
          ctx,
          'entity.fulfillmentContract.required',
          ['entities', position],
          '履约请求必须直接引用本上下文的根合同。',
          entity.id,
        );

      const results = new Set([entity.id]);
      for (const target of results) {
        for (const edge of incoming.get(target) ?? []) {
          const source = resolve(edge.sourceRef);
          if (
            edge.kind === 'references' &&
            (edge.flowKind ?? 'primary') === 'primary' &&
            isFulfillmentConfirmation(source) &&
            source.contextRef === entity.contextRef
          ) {
            results.add(source.id);
            paired.add(source.id);
          }
        }
      }
      const hasSlot = references.some(({ targetRef, flowKind }) => {
        const target = resolve(targetRef);
        return (
          (flowKind ?? 'primary') === 'primary' &&
          target?.category === 'role' &&
          target.kind === 'evidence' &&
          target.contextRef === entity.contextRef
        );
      });
      if (
        results.size === 1 &&
        !hasSlot &&
        !references.some(
          ({ flowKind }) => flowKind === 'breach_compensation',
        ) &&
        !document.stories.some((story) =>
          story.steps.some((step) => step.workObjectRef === entity.id),
        )
      )
        addIssue(
          ctx,
          'entity.fulfillmentPair.required',
          ['entities', position],
          '履约请求必须通过引用关联履约确认或凭证角色。',
          entity.id,
        );
    }
    if (isPreContractContext(entity)) {
      const rounds = channelRounds.get(entity.id) ?? [];
      const entries = rounds.filter(
        ({ id }) =>
          !outgoing(id).some((edge) => isNegotiationReference(edge, resolve)) &&
          (!entity.rootRefs?.length || entity.rootRefs.includes(id)),
      );
      const reachable = new Set(entries.map(({ id }) => id));
      for (const id of reachable)
        for (const edge of incoming.get(id) ?? [])
          if (isNegotiationReference(edge, resolve))
            reachable.add(edge.sourceRef);
      for (const round of rounds) {
        if (!reachable.has(round.id))
          addIssue(
            ctx,
            'entity.channelRound.unreachable',
            ['entities', index.entities.get(round.id)!.position],
            '协商轮次必须从渠道入口可达。',
            round.id,
          );
      }
      for (const entry of entries) {
        if (
          entry.subjectMatter !== 'service' &&
          !channelParticipantReferences(
            entry,
            outgoing(entry.id),
            entities,
          ).some(({ targetRef }) => resolve(targetRef)?.kind === 'thing')
        )
          addIssue(
            ctx,
            'entity.channelEntry.subject',
            [
              'entities',
              index.entities.get(entry.id)!.position,
              'subjectMatter',
            ],
            '渠道入口必须引用标的物或声明服务。',
            entry.id,
          );
      }
    }
  }
  for (const [position, entity] of document.entities.entries()) {
    if (isFulfillmentConfirmation(entity) && !paired.has(entity.id))
      addIssue(
        ctx,
        'entity.fulfillmentPair.required',
        ['entities', position],
        '履约确认必须通过引用链关联本合同的履约请求。',
        entity.id,
      );
  }
}

export function validateBreachFlow(
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: IssueContext,
): void {
  const compensation = new Map<
    string,
    { target: string; position: number }[]
  >();
  for (const [position, edge] of document.relationships.entries()) {
    if (
      edge.kind !== 'references' ||
      edge.flowKind === undefined ||
      edge.flowKind === 'primary'
    )
      continue;
    const source = entityOf(index, edge.sourceRef);
    const target = entityOf(index, edge.targetRef);
    const report = (message: string) =>
      addIssue(
        ctx,
        'relationship.breachFlow.invalid',
        ['relationships', position],
        message,
        edge.id,
      );
    if (!isFulfillmentRequest(target)) {
      report('违约流必须引用被违约的履约请求。');
    } else if (edge.flowKind === 'breach_compensation') {
      if (!isFulfillmentRequest(source) || source.id === target.id) {
        report('违约补偿必须由一项新的履约请求发起。');
      } else {
        const targets = compensation.get(source.id) ?? [];
        targets.push({ target: target.id, position });
        compensation.set(source.id, targets);
      }
    } else if (
      source?.category !== 'evidence' ||
      source.kind !== 'other_evidence' ||
      !source.responsibleRoleRef ||
      !edge.notes?.trim()
    ) {
      report(
        '争议升级必须使用有责任角色的其他凭证，并在关系备注中写明移交说明。',
      );
    }
  }
  const done = new Set<string>();
  const active = new Set<string>();
  const walk = (id: string) => {
    if (done.has(id)) return;
    active.add(id);
    for (const { target, position } of compensation.get(id) ?? []) {
      if (active.has(target)) {
        addIssue(
          ctx,
          'relationship.breachFlow.cycle',
          ['relationships', position],
          '违约补偿链不能成环。',
          document.relationships[position]!.id,
        );
      } else {
        walk(target);
      }
    }
    active.delete(id);
    done.add(id);
  };
  for (const id of compensation.keys()) walk(id);
}
