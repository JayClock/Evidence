import {
  FM_SCHEMA_VERSION,
  FulfillmentActionSchema,
  isAllowedPlaysRoleEndpoints,
  isAllowedRoleContext,
  type AttributeAST,
  type ContextEntityAST,
  type DomainModelDocument,
  type EntityAST,
  type EvidenceEntityAST,
  type IngestionDraft,
  type ParticipantEntityAST,
  type RelationshipAST,
  type RoleEntityAST,
  type RuleAST,
  type ValueType,
  type TimeRole,
} from '@evidence-poc/evidence-schema';

import { draftEntityName, evidenceIdPrefix, uniqueId } from './draftSupport.js';
import { completionExpressionFor } from '@evidence-poc/evidence-cel';

export interface CompileDraftOptions {
  /** Manifest id; must already satisfy the schema id pattern. */
  modelId: string;
  modelVersion?: string;
  description?: string;
}

export interface CompileIssue {
  /** Draft element the issue is about, when it is about one. */
  draftId?: string;
  message: string;
}

export interface CompileDraftResult {
  document: DomainModelDocument;
  /** Draft id to the entity id that was written, for the review panel. */
  writtenIds: Readonly<Record<string, string>>;
  createdEntities: readonly Pick<EntityAST, 'id' | 'key'>[];
  /** Draft ids that could not be written; each has an issue explaining why. */
  droppedIds: readonly string[];
  issues: readonly CompileIssue[];
}

const DEFAULT_VERSION = '0.1.0';

const entityAllocator = () => {
  const keys = new Set<string>();
  const ids = new Set<string>();
  return (prefix: string, name: string) => {
    const key = uniqueId(prefix, name, keys);
    for (let attempt = 0; attempt < 16; attempt++) {
      const id = globalThis.crypto.randomUUID();
      if (!ids.has(id)) {
        ids.add(id);
        return { id, key };
      }
    }
    throw new Error('Could not allocate a fresh entity ID.');
  };
};

const attributeOf = (draftAttribute: {
  name: string;
  label: string;
  meaning: string;
  valueType?: ValueType;
  required?: boolean;
  keyData?: boolean;
  timeRole?: TimeRole;
}): AttributeAST => ({
  name: draftAttribute.name,
  label: draftAttribute.label,
  meaning: draftAttribute.meaning,
  ...(draftAttribute.timeRole === undefined
    ? {}
    : { timeRole: draftAttribute.timeRole }),
  ...(draftAttribute.valueType === undefined
    ? {}
    : { valueType: draftAttribute.valueType }),
  ...(draftAttribute.required === undefined
    ? {}
    : { required: draftAttribute.required }),
  ...(draftAttribute.keyData === undefined
    ? {}
    : { keyData: draftAttribute.keyData }),
});

/**
 * Compiles an ingestion draft into a model the schema accepts.
 *
 * The compiler never repairs a gap by guessing: an evidence without a written
 * context, a contract without two roles or a context without a root is dropped
 * and reported, so `strictValidateDomainModel` stays the judge of what may be
 * saved. Dropping is deliberately transitive — losing a contract drops the
 * context it rooted, which drops the evidences that context owned — because a
 * half-kept context would validate while meaning nothing.
 */
export const compileIngestionDraft = (
  draft: IngestionDraft,
  options: CompileDraftOptions,
): CompileDraftResult => {
  const issues: CompileIssue[] = [];
  const droppedIds: string[] = [];
  const allocate = entityAllocator();
  const identities = new Map<string, ReturnType<typeof allocate>>();
  const writtenIds: Record<string, string> = Object.create(null);
  const businessName = (entity: { id: string; name?: string; label: string }) =>
    entity.name?.trim() || entity.label;
  const register = (
    entity: { id: string; name?: string; label: string },
    prefix: string,
  ) => {
    if (identities.has(entity.id))
      throw new Error(`Duplicate draft entity reference '${entity.id}'.`);
    identities.set(entity.id, allocate(prefix, businessName(entity)));
  };
  for (const context of draft.contexts) register(context, 'context');
  for (const role of draft.roles) register(role, 'role');
  for (const participant of draft.participants)
    register(participant, participant.kind === 'thing' ? 'thing' : 'party');
  for (const thing of draft.things) register(thing, 'thing');
  for (const evidence of draft.evidences)
    register(evidence, evidenceIdPrefix(evidence.kind));
  const idOf = (draftRef: string) => identities.get(draftRef)?.id;
  const keyOf = (draftRef: string) => identities.get(draftRef)!.key;

  // Writability is one fixpoint over four sets, because every one of them can
  // invalidate another: a contract roots its context, that context owns the
  // evidence, and each evidence names roles from its own context. Removing
  // from an optimistic start is monotone, so the loop always settles, and each
  // removal is reported once instead of leaving a dangling reference behind.
  const contextsById = new Map(
    draft.contexts.map((context) => [context.id, context]),
  );
  const writableContext = new Set(contextsById.keys());
  const rolesById = new Map(draft.roles.map((role) => [role.id, role]));
  const writableRole = new Set(draft.roles.map((role) => role.id));
  const writableDomainParticipant = new Set([
    ...draft.things.map((thing) => thing.id),
    ...draft.participants
      .filter(
        (participant) =>
          participant.contextRef !== undefined || participant.kind === 'thing',
      )
      .map((participant) => participant.id),
  ]);
  const writableEvidence = new Set(
    draft.evidences.map((evidence) => evidence.id),
  );
  const rfpRefs = new Set(
    draft.evidences.filter(({ kind }) => kind === 'rfp').map(({ id }) => id),
  );
  const rfpResponses = new Set(
    draft.relationships
      .filter(
        ({ kind, targetRef }) =>
          kind === 'references' && rfpRefs.has(targetRef),
      )
      .map(({ sourceRef }) => sourceRef),
  );

  const dropped = new Set<string>();

  const drop = (draftId: string, message: string): void => {
    if (dropped.has(draftId)) {
      return;
    }

    dropped.add(draftId);
    droppedIds.push(draftId);
    issues.push({ draftId, message });
  };

  const domainContextRefs = new Set(
    draft.contexts.filter(({ kind }) => kind === 'domain').map(({ id }) => id),
  );
  const hasDomainOwner = (ref: string | undefined) =>
    ref !== undefined && writableContext.has(ref) && domainContextRefs.has(ref);
  const hasLocalPartyRole = (ref: string | undefined, contextRef: string) => {
    const role = ref === undefined ? undefined : rolesById.get(ref);
    return (
      role?.kind === 'party' &&
      role.contextRef === contextRef &&
      writableRole.has(role.id)
    );
  };

  const rootsWritable = (context: (typeof draft.contexts)[number]): boolean => {
    const roots = context.rootRefs ?? [];

    return (
      roots.length > 0 &&
      roots.every((rootRef) =>
        context.kind === 'domain'
          ? writableDomainParticipant.has(rootRef)
          : writableEvidence.has(rootRef),
      )
    );
  };

  for (let pass = 0; pass < 8; pass += 1) {
    const before = dropped.size;

    for (const context of draft.contexts) {
      if (!writableContext.has(context.id)) {
        continue;
      }

      if (!rootsWritable(context)) {
        writableContext.delete(context.id);
        drop(
          context.id,
          `${context.kind === 'domain' ? '领域' : context.kind === 'pre_contract' ? '合约前' : '合约'}上下文「${context.label}」没有可追溯的根凭证，已跳过。`,
        );
        continue;
      }

      if (
        context.parentContextRef !== undefined &&
        !writableContext.has(context.parentContextRef)
      ) {
        writableContext.delete(context.id);
        drop(
          context.id,
          `上下文「${context.label}」赖以溯源的合约上下文没有落地，已跳过。`,
        );
      }
    }

    for (const role of draft.roles) {
      if (!writableRole.has(role.id)) {
        continue;
      }

      const context = contextsById.get(role.contextRef);
      if (context === undefined || !writableContext.has(context.id)) {
        writableRole.delete(role.id);
        drop(
          role.id,
          `角色「${role.label}」所在的上下文没有落地，角色已跳过。`,
        );
      } else if (!isAllowedRoleContext(role, context)) {
        writableRole.delete(role.id);
        drop(
          role.id,
          `角色「${role.label}」的类型与上下文「${context.label}」不匹配，角色已跳过。`,
        );
      }
    }

    for (const thing of draft.things) {
      if (!writableDomainParticipant.has(thing.id)) {
        continue;
      }

      if (!hasDomainOwner(thing.contextRef)) {
        writableDomainParticipant.delete(thing.id);
        drop(
          thing.id,
          `标的物「${thing.label}」没有可落地的领域上下文，已跳过。`,
        );
      }
    }

    for (const participant of draft.participants) {
      if (!writableDomainParticipant.has(participant.id)) {
        continue;
      }

      if (!hasDomainOwner(participant.contextRef)) {
        writableDomainParticipant.delete(participant.id);
        drop(
          participant.id,
          `标的物「${participant.label}」没有可落地的领域上下文，已跳过。`,
        );
      }
    }

    for (const evidence of draft.evidences) {
      if (!writableEvidence.has(evidence.id)) {
        continue;
      }

      if (!writableContext.has(evidence.contextRef)) {
        writableEvidence.delete(evidence.id);
        drop(
          evidence.id,
          `凭证「${evidence.label}」的上下文没有落地，凭证已跳过。`,
        );
        continue;
      }

      if (evidence.anchorRef !== undefined) {
        if (evidence.kind === 'proposal' && rfpResponses.has(evidence.id)) {
          writableEvidence.delete(evidence.id);
          drop(
            evidence.id,
            `方案「${evidence.label}」已回应征询，不能同时声明 anchorRef，方案已跳过。`,
          );
          continue;
        }
        if (
          (evidence.kind !== 'rfp' && evidence.kind !== 'proposal') ||
          !writableDomainParticipant.has(evidence.anchorRef)
        ) {
          writableEvidence.delete(evidence.id);
          drop(
            evidence.id,
            `凭证「${evidence.label}」已跳过。只有征询或独立要约可声明 anchorRef，且必须指向已落地的领域参与方。`,
          );
          continue;
        }
      }

      if (evidence.kind === 'contract') {
        const refs = evidence.roleRefs ?? [];
        if (
          refs.length !== 2 ||
          new Set(refs).size !== 2 ||
          !refs.every((ref) => hasLocalPartyRole(ref, evidence.contextRef))
        ) {
          writableEvidence.delete(evidence.id);
          drop(
            evidence.id,
            `合同「${evidence.label}」需要两个不同且属于本上下文的参与方角色，合同已跳过。`,
          );
        }

        continue;
      }

      if (
        !hasLocalPartyRole(evidence.responsibleRoleRef, evidence.contextRef)
      ) {
        writableEvidence.delete(evidence.id);
        drop(
          evidence.id,
          `凭证「${evidence.label}」缺少同一上下文内负责该凭证的参与方角色，凭证已跳过。`,
        );
      }
    }

    if (dropped.size === before) {
      break;
    }
  }

  const writableRoles = writableRole;

  const entities: EntityAST[] = [];

  for (const context of draft.contexts) {
    if (!writableContext.has(context.id)) {
      continue;
    }

    const id = idOf(context.id);

    if (id === undefined) {
      continue;
    }

    const rootRefs = (context.rootRefs ?? [])
      .filter((rootRef) =>
        context.kind === 'domain'
          ? writableDomainParticipant.has(rootRef)
          : writableEvidence.has(rootRef),
      )
      .map((rootRef) => idOf(rootRef))
      .filter((ref) => ref !== undefined);

    const parentContextRef =
      context.parentContextRef === undefined
        ? undefined
        : idOf(context.parentContextRef);

    const entity: ContextEntityAST = {
      type: 'entity',
      id,
      key: keyOf(context.id),
      category: 'context',
      kind: context.kind,
      name: draftEntityName(keyOf(context.id), context.name),
      label: context.label,
      ...(rootRefs.length === 0 ? {} : { rootRefs }),
      ...(parentContextRef === undefined ? {} : { parentContextRef }),
      ...(context.provenance === undefined
        ? {}
        : { sourceSnippet: context.provenance }),
    };

    entities.push(entity);
    writtenIds[context.id] = id;
  }

  for (const role of draft.roles) {
    if (!writableRoles.has(role.id)) {
      continue;
    }

    const id = idOf(role.id);
    const contextRef = idOf(role.contextRef);

    if (id === undefined || contextRef === undefined) {
      continue;
    }

    const entity: RoleEntityAST = {
      type: 'entity',
      id,
      key: keyOf(role.id),
      category: 'role',
      kind: role.kind,
      name: draftEntityName(keyOf(role.id), role.name),
      label: role.label,
      contextRef,
      ...(role.provenance === undefined
        ? {}
        : { sourceSnippet: role.provenance }),
    };

    entities.push(entity);
    writtenIds[role.id] = id;
  }

  for (const participant of draft.participants) {
    const id = idOf(participant.id);
    const contextRef =
      participant.contextRef === undefined
        ? undefined
        : idOf(participant.contextRef);

    if (id === undefined) {
      continue;
    }

    if (
      (participant.kind === 'thing' || participant.contextRef !== undefined) &&
      !writableDomainParticipant.has(participant.id)
    ) {
      continue;
    }

    const entity: ParticipantEntityAST = {
      type: 'entity',
      id,
      key: keyOf(participant.id),
      category: 'participant',
      kind: participant.kind,
      name: draftEntityName(keyOf(participant.id), participant.name),
      label: participant.label,
      ...(contextRef === undefined ? {} : { contextRef }),
      ...(contextRef === undefined || participant.lifecycle === undefined
        ? {}
        : { lifecycle: participant.lifecycle }),
      ...(participant.provenance === undefined
        ? {}
        : { sourceSnippet: participant.provenance }),
    };

    entities.push(entity);
    writtenIds[participant.id] = id;
  }

  for (const thing of draft.things) {
    const id = idOf(thing.id);
    const contextRef =
      thing.contextRef === undefined ? undefined : idOf(thing.contextRef);

    if (id === undefined) {
      continue;
    }

    if (contextRef === undefined || !writableDomainParticipant.has(thing.id)) {
      continue;
    }

    const entity: ParticipantEntityAST = {
      type: 'entity',
      id,
      key: keyOf(thing.id),
      category: 'participant',
      kind: 'thing',
      name: draftEntityName(keyOf(thing.id), thing.name),
      label: thing.label,
      contextRef,
      ...(thing.lifecycle === undefined ? {} : { lifecycle: thing.lifecycle }),
      ...(thing.meaning === undefined
        ? {}
        : {
            attributes: [
              {
                name: 'name',
                label: thing.label,
                meaning: thing.meaning,
                valueType: 'string',
              },
            ],
          }),
      ...(thing.provenance === undefined
        ? {}
        : { sourceSnippet: thing.provenance }),
    };

    entities.push(entity);
    writtenIds[thing.id] = id;
  }

  for (const evidence of draft.evidences) {
    if (!writableEvidence.has(evidence.id)) {
      continue;
    }

    const id = idOf(evidence.id);
    const contextRef = idOf(evidence.contextRef);

    if (id === undefined || contextRef === undefined) {
      continue;
    }

    const roleRefs =
      evidence.kind === 'contract'
        ? (evidence.roleRefs ?? [])
            .map((ref) => idOf(ref))
            .filter((ref) => ref !== undefined)
        : undefined;

    const responsibleRoleRef =
      evidence.responsibleRoleRef === undefined
        ? undefined
        : idOf(evidence.responsibleRoleRef);

    const action = FulfillmentActionSchema.safeParse(
      evidence.fulfillmentAction,
    );
    if (
      (evidence.kind === 'fulfillment_request' && !action.success) ||
      (evidence.kind !== 'fulfillment_request' &&
        evidence.fulfillmentAction !== undefined)
    ) {
      issues.push({
        draftId: evidence.id,
        message:
          evidence.kind === 'fulfillment_request'
            ? `「${evidence.label}」缺少明确的履约动作，请补充义务方需要做什么。`
            : `「${evidence.label}」不是履约请求，未写入履约动作。`,
      });
    }

    const anchorRef =
      evidence.anchorRef === undefined
        ? undefined
        : writtenIds[evidence.anchorRef];
    const entity: EvidenceEntityAST = {
      type: 'entity',
      id,
      key: keyOf(evidence.id),
      category: 'evidence',
      kind: evidence.kind,
      name: draftEntityName(keyOf(evidence.id), evidence.name),
      label: evidence.label,
      contextRef,
      ...(responsibleRoleRef === undefined ? {} : { responsibleRoleRef }),
      ...(anchorRef === undefined ? {} : { anchorRef }),
      ...(evidence.kind === 'fulfillment_request' && action.success
        ? { fulfillmentAction: action.data.trim() }
        : {}),
      ...(roleRefs === undefined ? {} : { roleRefs }),
      ...(evidence.attributes === undefined || evidence.attributes.length === 0
        ? {}
        : { attributes: evidence.attributes.map(attributeOf) }),
      ...(evidence.provenance === undefined
        ? {}
        : { sourceSnippet: evidence.provenance }),
    };

    entities.push(entity);
    writtenIds[evidence.id] = id;
  }

  const contextOf = new Map<string, string>();

  for (const evidence of draft.evidences) {
    const id = idOf(evidence.id);
    const contextRef = idOf(evidence.contextRef);

    if (id !== undefined && contextRef !== undefined) {
      contextOf.set(evidence.id, contextRef);
    }
  }

  const relationships: RelationshipAST[] = [];
  const relationshipIds = new Set<string>();
  const writtenEntities = new Map(
    entities.map((entity) => [entity.id, entity]),
  );
  const resolve = (draftId: string) => writtenEntities.get(writtenIds[draftId]);
  const seenPlaysRole = new Set<string>();

  // `uniqueId` already reserves the id it returns, so a duplicate check on the
  // allocated id would reject every relationship it just named.
  const seenDraftRelationshipIds = new Set<string>();

  for (const relationship of draft.relationships) {
    if (seenDraftRelationshipIds.has(relationship.id)) {
      continue;
    }

    seenDraftRelationshipIds.add(relationship.id);

    const source = resolve(relationship.sourceRef);
    const target = resolve(relationship.targetRef);
    if (!source || !target) {
      drop(
        relationship.id,
        `关系「${relationship.label}」的端点没有落地，关系已跳过。`,
      );
      continue;
    }
    if (relationship.kind === 'plays_role') {
      const pair = `${source.id}>${target.id}`;
      if (
        seenPlaysRole.has(pair) ||
        !isAllowedPlaysRoleEndpoints(source, target)
      ) {
        drop(
          relationship.id,
          `「${source.label}」到「${target.label}」的扮演关系重复或端点不符合要求，关系已跳过。`,
        );
        continue;
      }
      seenPlaysRole.add(pair);
    }

    relationships.push({
      type: 'relationship',
      id: uniqueId('relation', relationship.id, relationshipIds),
      kind: relationship.kind,
      sourceRef: source.id,
      targetRef: target.id,
      label: relationship.label,
      ...(relationship.kind === 'references'
        ? {
            sourceCardinality: { min: 1, max: 1 },
            targetCardinality: { min: 1, max: 1 },
          }
        : {}),
    });
  }

  for (const role of draft.roles) {
    if (role.playedByParticipantRef === undefined) {
      continue;
    }

    const player = resolve(role.playedByParticipantRef);
    const target = resolve(role.id);
    if (!target) continue;
    if (
      player?.category !== 'participant' ||
      !isAllowedPlaysRoleEndpoints(player, target)
    ) {
      issues.push({
        draftId: role.id,
        message: `角色「${role.label}」的扮演者不符合要求，已跳过扮演关系。`,
      });
      continue;
    }
    if (seenPlaysRole.has(`${player.id}>${target.id}`)) continue;
    seenPlaysRole.add(`${player.id}>${target.id}`);
    relationships.push({
      type: 'relationship',
      id: uniqueId(
        'relation',
        `${player.key}-plays-${target.key}`,
        relationshipIds,
      ),
      kind: 'plays_role',
      sourceRef: player.id,
      targetRef: target.id,
      label: `${player.label}扮演${role.label}角色`,
    });
  }

  const rules: RuleAST[] = [];
  const ruleIds = new Set<string>();

  for (const pair of draft.fulfillmentPairs) {
    const requestRef = idOf(pair.requestRef);
    const confirmationRef = idOf(pair.confirmationRef);

    if (
      requestRef === undefined ||
      confirmationRef === undefined ||
      !writableEvidence.has(pair.requestRef) ||
      !writableEvidence.has(pair.confirmationRef)
    ) {
      issues.push({
        draftId: pair.id,
        message: `履约对「${pair.label}」的请求端或确认端没有落地，完成规则已跳过。`,
      });
      droppedIds.push(pair.id);
      continue;
    }

    const contextRef = contextOf.get(pair.requestRef);

    if (
      contextRef === undefined ||
      contextRef !== contextOf.get(pair.confirmationRef)
    ) {
      issues.push({
        draftId: pair.id,
        message: `履约对「${pair.label}」的两端不在同一个合约上下文，完成规则已跳过。`,
      });
      droppedIds.push(pair.id);
      continue;
    }

    // The confirmation has to reference its request, otherwise the pair is a
    // rule over two unrelated documents.
    const hasReference = relationships.some(
      (relationship) =>
        relationship.sourceRef === confirmationRef &&
        relationship.targetRef === requestRef,
    );

    if (!hasReference) {
      relationships.push({
        type: 'relationship',
        id: uniqueId(
          'relation',
          `${keyOf(pair.confirmationRef)}-references-${keyOf(pair.requestRef)}`,
          relationshipIds,
        ),
        kind: 'references',
        sourceRef: confirmationRef,
        targetRef: requestRef,
        label: '确认引用所属请求',
        sourceCardinality: { min: 1, max: 1 },
        targetCardinality: { min: 1, max: 1 },
      });
    }

    const requestLabel =
      draft.evidences.find((evidence) => evidence.id === pair.requestRef)
        ?.label ?? requestRef;
    const confirmationLabel =
      draft.evidences.find((evidence) => evidence.id === pair.confirmationRef)
        ?.label ?? confirmationRef;

    const request = entities.find(({ id }) => id === requestRef);
    const confirmation = entities.find(({ id }) => id === confirmationRef);
    const expression =
      request && confirmation
        ? completionExpressionFor(request, confirmation)
        : undefined;
    if (expression === undefined) {
      issues.push({
        draftId: pair.id,
        message: '履约对缺少请求窗口或确认时刻，未生成默认完成规则。',
      });
      continue;
    }
    const ruleId = uniqueId(
      'rule',
      `${keyOf(pair.requestRef)}-completed`,
      ruleIds,
    );
    const rule: RuleAST = {
      type: 'rule',
      id: ruleId,
      kind: 'completion',
      label: `${requestLabel}完成判断`,
      description: `${confirmationLabel}在请求有效期内形成时，${requestLabel}履约完成。`,
      contextRef,
      bindings: {
        request: { ref: requestRef },
        confirmations: { ref: confirmationRef, cardinality: 'many' },
      },
      expression,
      resultType: 'bool',
    };

    rules.push(rule);
    writtenIds[pair.id] = ruleId;
  }

  const entryContextRefs = draft.contexts
    .filter(
      (context) =>
        (context.kind === 'contract' ||
          (context.kind === 'pre_contract' &&
            context.parentContextRef === undefined)) &&
        writableContext.has(context.id),
    )
    .map((context) => idOf(context.id))
    .filter((ref) => ref !== undefined);

  const document: DomainModelDocument = {
    manifest: {
      type: 'fm_model',
      schemaVersion: FM_SCHEMA_VERSION,
      id: options.modelId,
      name: draft.modelName,
      version: options.modelVersion ?? DEFAULT_VERSION,
      ruleLanguage: 'CEL',
      ...(draft.sourceDocument === undefined
        ? {}
        : { sourceDocument: draft.sourceDocument }),
      entryContextRefs,
      ...(options.description === undefined && draft.description === undefined
        ? {}
        : { description: options.description ?? draft.description }),
    },
    entities,
    relationships,
    rules,
    stories: [],
  };

  return {
    document,
    writtenIds,
    createdEntities: entities.map(({ id, key }) => ({ id, key })),
    droppedIds,
    issues,
  };
};
