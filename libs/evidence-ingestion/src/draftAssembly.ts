import {
  createEmptyIngestionDraft,
  uniqueId,
  type DraftContext,
  type DraftEvidence,
  type DraftFulfillmentPair,
  type DraftParticipant,
  type DraftRole,
  type DraftThing,
  type EvidenceKind,
  type IngestionDraft,
  type IngestionSourceKind,
  type ProvenanceSnippet,
} from '@evidence/schema';

import {
  draftEntityName,
  evidenceIdPrefix,
  mandatoryTimeAttributes,
} from './draftSupport.js';

/** One business step, as every reader has to describe it before assembly. */
export interface DraftRow {
  /** 1-based line the step came from, used for the issue and the snippet. */
  line: number;
  stage: string;
  activity: string;
  /** Explicit obligation, separate from the activity that creates a document. */
  fulfillmentAction?: string;
  /** Business name of the document the step leaves behind. */
  evidence: string;
  /** Explicit kind, or omitted to infer it from the document name. */
  kind?: EvidenceKind;
  parties: string[];
  thing?: string;
  things?: readonly string[];
  respondsTo?: string;
}

export interface DraftOwnershipOptions {
  partyDomainContextLabel?: string;
  /** Map contextual labels to a shared player, or let the reader infer it. */
  resolvePlayer?: (
    partyLabel: string,
  ) =>
    | Pick<DraftParticipant, 'id' | 'name' | 'label' | 'contextRef'>
    | undefined;
}

export interface AssembleOptions extends DraftOwnershipOptions {
  modelName: string;
  source: IngestionSourceKind;
  description?: string;
  contractContextLabel?: string;
  preContractContextLabel?: string;
  domainContextLabel?: string;
}

export interface AssembleResult {
  draft: IngestionDraft;
  issues: string[];
}

/** Keywords that mark a row as a breach repair rather than a main fulfilment. */
const BREACH_KEYWORDS = ['违约', '退款', '退货', '补偿', '赔付', '罚息'];

/** Job words a party name carries but the side of the contract does not. */
const ROLE_WORDS =
  /(?:代表|专员|经理|主管|财务|采购员|销售|库管|顾问|负责人|人员|岗|部门)+$/u;

/** Bits of a party name that reveal which side of the contract it is on. */
const FIRST_SIDE = /甲方|买方|采购|需求|客户|读者|发包|委托|订阅方/;
const SECOND_SIDE = /乙方|卖方|供应|销售|平台|承运|承包|受托|服务方/;

const stripRoleWord = (label: string): string =>
  label.trim().replace(ROLE_WORDS, '').trim();

/** Reads the evidence kind out of the document's own name when no type is given. */
export const inferEvidenceKind = (label: string): EvidenceKind => {
  const text = label.toLowerCase();

  if (/询价|征集|索取|招标|rfp|inquiry/.test(text)) return 'rfp';
  if (/报价|提案|方案|套餐|投标|proposal|quotation/.test(text))
    return 'proposal';
  if (/合同|协议|签约|contract|agreement/.test(text)) return 'contract';
  if (/申请|请求|通知|要求|request/.test(text)) return 'fulfillment_request';
  if (/确认|到账|签收|验收|完成|确认函|confirmation/.test(text)) {
    return 'fulfillment_confirmation';
  }

  return 'other_evidence';
};

/**
 * Decides which side of the contract a party is on.
 *
 * A contract has exactly two roles and everyone else plays one of them, so a
 * job title like 甲方财务 has to resolve to a side rather than become a third
 * role the contract cannot bind. `undefined` means the text did not say; the
 * caller reports that instead of quietly choosing a side.
 */
export const inferContractSide = (
  partyLabel: string,
  sideLabels: readonly string[],
): number | undefined => {
  const exact = sideLabels.indexOf(partyLabel);
  if (exact >= 0) return exact;

  const stripped = stripRoleWord(partyLabel);

  const byName = sideLabels.findIndex((sideLabel) => {
    const side = stripRoleWord(sideLabel);

    if (side.length === 0) {
      return false;
    }

    return (
      (stripped.length > 0 && stripped.includes(side)) ||
      (stripped.length > 0 && side.includes(stripped)) ||
      partyLabel.includes(side)
    );
  });

  if (byName >= 0) {
    return byName;
  }

  if (FIRST_SIDE.test(partyLabel)) {
    return 0;
  }

  if (SECOND_SIDE.test(partyLabel)) {
    return 1;
  }

  return undefined;
};

const isBreachRow = (row: DraftRow): boolean =>
  BREACH_KEYWORDS.some(
    (keyword) =>
      row.evidence.includes(keyword) || row.activity.includes(keyword),
  );

const snippetOf = (
  row: DraftRow,
  source: IngestionSourceKind,
  locator: string,
): ProvenanceSnippet => ({
  text:
    [row.stage, row.activity, row.evidence]
      .filter((part) => part.length > 0)
      .join(' / ') || row.evidence,
  locator,
  source,
});

/**
 * Read each context's Party Roles, resolve the parties that play them across
 * contexts, and register each player and thing in its owning Domain Context.
 * Pair each confirmation with the request it answers in the same context.
 */
export const assembleDraftFromRows = (
  rows: readonly DraftRow[],
  options: AssembleOptions,
): AssembleResult => {
  const issues: string[] = [];

  const draft = createEmptyIngestionDraft({
    modelName: options.modelName,
    source: options.source,
  });

  if (options.description !== undefined) {
    draft.description = options.description;
  }

  const contractContext: DraftContext = {
    id: 'context.contract',
    name: 'Main Agreement',
    label: options.contractContextLabel ?? '主合同',
    kind: 'contract',
  };
  const preContractContext: DraftContext = {
    id: 'context.pre-contract',
    name: 'Contract Negotiation',
    label: options.preContractContextLabel ?? '签约前协商',
    kind: 'pre_contract',
  };
  const domainContext: DraftContext = {
    id: 'context.domain',
    name: 'Business Domain',
    label: options.domainContextLabel ?? '业务领域',
    kind: 'domain',
  };

  const contractRowIndex = rows.findIndex(
    (row) => (row.kind ?? inferEvidenceKind(row.evidence)) === 'contract',
  );
  const contractRow =
    contractRowIndex >= 0 ? rows[contractRowIndex] : undefined;

  const sideLabels: string[] =
    contractRow !== undefined && contractRow.parties.length >= 2
      ? contractRow.parties.slice(0, 2)
      : ['甲方', '乙方'];

  if (contractRow !== undefined && contractRow.parties.length !== 2) {
    issues.push(
      '合同行需要正好两位当事人；已按「甲方 / 乙方」补齐角色，请在审核面板中改成真实双方。',
    );
  }

  const takenEvidenceIds = new Set<string>();
  const takenRoleIds = new Set<string>();
  const takenThingIds = new Set<string>();

  const sides: DraftRole[] = sideLabels.map((label) => {
    const id = uniqueId('role', label, takenRoleIds);
    return {
      id,
      name:
        label === '甲方'
          ? 'Party A'
          : label === '乙方'
            ? 'Party B'
            : draftEntityName(id),
      label,
      kind: 'party',
      contextRef: contractContext.id,
    };
  });
  const channelRoles = new Map<string, DraftRole>();
  const thingByLabel = new Map<string, DraftThing>();
  const playerBindings = new Map<string, Set<DraftRole>>();

  const bindPlayer = (partyLabel: string, role: DraftRole): DraftRole => {
    const roles = playerBindings.get(partyLabel) ?? new Set<DraftRole>();
    roles.add(role);
    playerBindings.set(partyLabel, roles);
    return role;
  };

  const sideOf = (partyLabel: string): DraftRole => {
    const index = inferContractSide(partyLabel, sideLabels);
    const role = (index === undefined ? sides[0] : sides[index]) ?? sides[0];

    if (role === undefined) {
      throw new Error('合同缺少角色，无法继续解析。');
    }

    if (index === undefined) {
      issues.push(
        `无法判断当事人「${partyLabel}」属于合同哪一方，已暂时归到「${role.label}」。`,
      );
    }

    return bindPlayer(partyLabel, role);
  };

  const channelRoleOf = (partyLabel: string): DraftRole => {
    const existing = channelRoles.get(partyLabel);
    if (existing !== undefined) return existing;

    const id = uniqueId('role', partyLabel, takenRoleIds);
    const role: DraftRole = {
      id,
      name: draftEntityName(id),
      label: partyLabel,
      kind: 'party',
      contextRef: preContractContext.id,
    };
    channelRoles.set(partyLabel, role);
    draft.roles.push(role);
    return bindPlayer(partyLabel, role);
  };

  const evidencesByRow = new Map<DraftRow, DraftEvidence>();

  for (const [index, row] of rows.entries()) {
    const kind = row.kind ?? inferEvidenceKind(row.evidence);
    const context =
      kind === 'rfp' ||
      kind === 'proposal' ||
      (kind === 'other_evidence' && index < contractRowIndex)
        ? preContractContext
        : contractContext;
    const id = uniqueId(
      evidenceIdPrefix(kind),
      row.evidence,
      takenEvidenceIds,
      `row-${row.line}`,
    );
    const rowRoles = row.parties.map(
      context === preContractContext ? channelRoleOf : sideOf,
    );

    const evidence: DraftEvidence = {
      id,
      name: draftEntityName(id),
      label: row.evidence,
      kind,
      contextRef: context.id,
      attributes: [...mandatoryTimeAttributes(kind)],
      ...(kind === 'fulfillment_request' && row.fulfillmentAction
        ? { fulfillmentAction: row.fulfillmentAction }
        : {}),
      provenance: snippetOf(row, options.source, `第 ${row.line} 行`),
      ...(kind === 'contract'
        ? {
            roleRefs: sides
              .map((side) => side.id)
              .filter((ref): ref is string => ref !== undefined),
          }
        : rowRoles[0] === undefined
          ? {}
          : { responsibleRoleRef: rowRoles[0].id }),
    };

    evidencesByRow.set(row, evidence);
    draft.evidences.push(evidence);

    for (const subject of new Set(
      row.things ?? (row.thing ? [row.thing] : []),
    )) {
      let thing = thingByLabel.get(subject);

      if (thing === undefined) {
        const thingId = uniqueId('thing', subject, takenThingIds);
        thing = {
          id: thingId,
          name: draftEntityName(thingId),
          label: subject,
          meaning: `${subject}（业务标的物）`,
          contextRef: domainContext.id,
        };
        thingByLabel.set(subject, thing);
        draft.things.push(thing);
      }

      draft.relationships.push({
        id: `relation.${id}-references-${thing.id}`,
        kind: 'references',
        sourceRef: id,
        targetRef: thing.id,
        label: `${row.evidence}针对${subject}`,
      });
    }
  }

  const pending = new Map<
    string,
    { row: DraftRow; evidence: DraftEvidence }[]
  >();
  const lastConfirmation = new Map<string, DraftEvidence>();
  const pairByRow = new Map<DraftRow, DraftFulfillmentPair>();

  for (const row of rows) {
    const evidence = evidencesByRow.get(row);

    if (evidence === undefined) {
      continue;
    }

    if (evidence.kind === 'fulfillment_request') {
      const queue = pending.get(evidence.contextRef) ?? [];
      queue.push({ row, evidence });
      pending.set(evidence.contextRef, queue);
      continue;
    }

    if (evidence.kind === 'fulfillment_confirmation') {
      const queue = pending.get(evidence.contextRef) ?? [];
      const request = queue.shift()?.evidence;

      if (request === undefined) {
        issues.push(
          `「${row.evidence}」没有对应的履约请求，请在审核面板中补上请求端。`,
        );
        lastConfirmation.set(evidence.contextRef, evidence);
        continue;
      }

      const pair: DraftFulfillmentPair = {
        id: `pair.${request.id}-${evidence.id}`,
        label: request.fulfillmentAction ?? request.label,
        requestRef: request.id,
        confirmationRef: evidence.id,
        description: row.activity,
        provenance: snippetOf(row, options.source, `第 ${row.line} 行`),
      };
      draft.fulfillmentPairs.push(pair);
      pairByRow.set(row, pair);
      lastConfirmation.set(evidence.contextRef, evidence);
      continue;
    }

    if (evidence.kind === 'other_evidence') {
      const confirmation = lastConfirmation.get(evidence.contextRef);
      const pair = [...pairByRow.entries()]
        .reverse()
        .find(
          ([, candidate]) => candidate.confirmationRef === confirmation?.id,
        )?.[1];

      if (pair !== undefined) {
        pair.proofRef = evidence.id;
      }
    }
  }

  for (const [contextRef, queue] of pending) {
    for (const { evidence } of queue) {
      issues.push(
        `「${evidence.label}」在${contextRef === preContractContext.id ? '合约前' : '合约'}上下文中缺少履约确认。`,
      );
    }
  }

  const breachPairs = new Set(
    [...pairByRow.entries()]
      .filter(([row]) => isBreachRow(row))
      .map(([, pair]) => pair),
  );

  for (const pair of breachPairs) {
    const index = draft.fulfillmentPairs.indexOf(pair);
    const trigger = draft.fulfillmentPairs
      .slice(0, index)
      .reverse()
      .find((candidate) => !breachPairs.has(candidate));

    if (trigger === undefined) {
      continue;
    }

    draft.breachCompensations.push({
      id: `breach.${pair.id}`,
      label: pair.label,
      triggeredByPairRef: trigger.id,
      compensationPairRef: pair.id,
      conditionDescription: pair.description ?? '未按约定完成履约时触发的补偿',
      ...(pair.provenance === undefined ? {} : { provenance: pair.provenance }),
    });
  }

  const evidencesIn = (contextId: string): DraftEvidence[] =>
    draft.evidences.filter((evidence) => evidence.contextRef === contextId);

  const preContractEvidences = evidencesIn(preContractContext.id);
  const contractEvidences = evidencesIn(contractContext.id);
  const contractId = contractEvidences.find(
    (evidence) => evidence.kind === 'contract',
  )?.id;

  // A context is only readable once it names its roots: the contract it holds,
  // the sourcing documents that led to it, and the things it is about.
  if (contractId !== undefined) {
    contractContext.rootRefs = [contractId];
  }

  if (preContractEvidences.length > 0) {
    preContractContext.rootRefs = preContractEvidences.map(
      (evidence) => evidence.id,
    );
    draft.contexts.push(preContractContext);
  }

  if (contractEvidences.length > 0) {
    draft.contexts.unshift(contractContext);
    draft.roles.unshift(...sides);
  }

  const partyDomain: DraftContext =
    options.partyDomainContextLabel === undefined
      ? domainContext
      : {
          id: 'context.party-domain',
          name: 'Business Participants',
          label: options.partyDomainContextLabel,
          kind: 'domain',
        };
  const domains = new Map(
    [domainContext, partyDomain].map((owner) => [owner.id, owner]),
  );
  const playersById = new Map<string, DraftParticipant>();
  const inferredPlayers = new Map<string, DraftParticipant>();
  const resolvedByLabel = new Map(
    [...playerBindings.keys()].map((label) => [
      label,
      options.resolvePlayer?.(label),
    ]),
  );
  const takenPartyIds = new Set(
    [...resolvedByLabel.values()].flatMap((player) =>
      player ? [player.id] : [],
    ),
  );
  const played = new Set<string>();
  for (const [partyLabel, roles] of playerBindings) {
    const resolved = resolvedByLabel.get(partyLabel);
    const label = stripRoleWord(partyLabel) || partyLabel;
    let participant =
      resolved === undefined
        ? inferredPlayers.get(label)
        : playersById.get(resolved.id);
    if (participant === undefined) {
      if (resolved === undefined) {
        const id = uniqueId('party', label, takenPartyIds);
        participant = {
          id,
          name: draftEntityName(id),
          label,
          kind: 'party',
          contextRef: partyDomain.id,
        };
        inferredPlayers.set(label, participant);
      } else {
        if (
          !resolved.contextRef.trim() ||
          resolved.contextRef === contractContext.id ||
          resolved.contextRef === preContractContext.id
        ) {
          issues.push(
            `参与方「${resolved.label}」没有可落地的领域上下文，已跳过。`,
          );
          continue;
        }
        participant = { ...resolved, kind: 'party' };
        if (!domains.has(participant.contextRef)) {
          domains.set(participant.contextRef, {
            id: participant.contextRef,
            name: draftEntityName(participant.contextRef),
            label: participant.label,
            kind: 'domain',
          });
        }
      }
      playersById.set(participant.id, participant);
      draft.participants.push(participant);
    } else if (
      resolved !== undefined &&
      participant.contextRef !== resolved.contextRef
    ) {
      issues.push(
        `参与方「${resolved.label}」的领域上下文不一致，已跳过「${partyLabel}」的角色绑定。`,
      );
      continue;
    }
    for (const role of roles) {
      const relationshipId = `relation.${participant.id}-plays-${role.id}`;
      if (played.has(relationshipId)) continue;
      played.add(relationshipId);
      draft.relationships.push({
        id: relationshipId,
        kind: 'plays_role',
        sourceRef: participant.id,
        targetRef: role.id,
        label: `${participant.label}扮演${role.label}的角色`,
      });
    }
  }

  for (const participant of draft.participants) {
    const owner = domains.get(participant.contextRef)!;
    (owner.rootRefs ??= []).push(participant.id);
  }
  if (draft.things.length > 0) {
    (domainContext.rootRefs ??= []).push(...draft.things.map(({ id }) => id));
  }
  draft.contexts.push(
    ...[...domains.values()].filter((owner) => owner.rootRefs?.length),
  );

  for (const pair of draft.fulfillmentPairs) {
    if (contractId !== undefined) {
      draft.relationships.push({
        id: `relation.${pair.requestRef}-references-${contractId}`,
        kind: 'references',
        sourceRef: pair.requestRef,
        targetRef: contractId,
        label: '履约请求引用合约',
      });
    }

    draft.relationships.push({
      id: `relation.${pair.confirmationRef}-references-${pair.requestRef}`,
      kind: 'references',
      sourceRef: pair.confirmationRef,
      targetRef: pair.requestRef,
      label: '确认引用所属请求',
    });

    if (pair.proofRef !== undefined) {
      draft.relationships.push({
        id: `relation.${pair.proofRef}-references-${pair.confirmationRef}`,
        kind: 'references',
        sourceRef: pair.proofRef,
        targetRef: pair.confirmationRef,
        label: '凭证印证履约确认',
      });
    }
  }

  const priorRounds: DraftEvidence[] = [];
  const answered = new Set<string>();
  const responding = new Set<string>();
  for (const [row, evidence] of evidencesByRow) {
    if (evidence.kind !== 'proposal' && evidence.kind !== 'rfp') continue;
    const candidates = row.respondsTo
      ? priorRounds.filter(
          ({ kind, label }) =>
            kind !== evidence.kind && label === row.respondsTo,
        )
      : evidence.kind === 'proposal'
        ? priorRounds.filter(({ kind }) => kind === 'rfp').slice(-1)
        : [];
    const [prior] = candidates;
    if (prior && candidates.length === 1) {
      draft.relationships.push({
        id: `relation.${evidence.id}-references-${prior.id}`,
        kind: 'references',
        sourceRef: evidence.id,
        targetRef: prior.id,
        label: '回应上一轮协商',
      });
      answered.add(prior.id);
      responding.add(evidence.id);
    } else if (row.respondsTo) {
      issues.push(
        `「${row.evidence}」应回应唯一一份在前且类型相反的凭证「${row.respondsTo}」。`,
      );
    }
    priorRounds.push(evidence);
  }
  if (priorRounds.length)
    preContractContext.rootRefs = priorRounds
      .filter(({ id }) => !responding.has(id))
      .map(({ id }) => id);
  if (contractId !== undefined) {
    for (const evidence of priorRounds) {
      if (
        answered.has(evidence.id) ||
        (evidence.kind === 'rfp' && !responding.has(evidence.id))
      )
        continue;
      draft.relationships.push({
        id: `relation.${contractId}-references-${evidence.id}`,
        kind: 'references',
        sourceRef: contractId,
        targetRef: evidence.id,
        label: '合约引用终局协商凭证',
      });
    }
  }

  return { draft, issues };
};
