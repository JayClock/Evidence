import {
  EVIDENCE_KIND_DEFINITIONS,
  type ContextEntityAST,
  type EntityAST,
  type EvidenceEntityAST,
  type EvidenceKind,
  type EvidenceStage,
} from '../model/entity.js';
import { isVocabularyId, vocabularyIds } from '../primitives/vocabulary.js';

/**
 * The four lifecycle stages in 履约建模法.
 *
 * Read the stages in business order: an
 * RFP is opened, a proposal answers it, a contract is signed, and the contract is
 * then discharged by fulfillment requests and confirmations. Modeling it as
 * vocabulary keeps the canvas, the sidebar and the sensors agreeing on one
 * ordering instead of each inventing its own.
 *
 * "Contract signed" is the hinge. Everything to its left is pre-contract and has
 * no legal force; everything to its right is obligated delivery. That is why the
 * stage of a Context is derived from the evidence it holds rather than declared.
 *
 * Each stage carries the label, caption and English name the workshop board
 * prints, so text cannot drift away from the lane it names.
 */
export interface LifecycleStageDefinition {
  readonly label: string;
  /** One line describing what a stage holds, printed under its label. */
  readonly caption: string;
  /** English label displayed alongside the Chinese stage name. */
  readonly englishLabel: string;
}

export const LIFECYCLE_STAGE_DEFINITIONS = {
  rfp: {
    label: '邀请投标',
    caption: '时段：询价、比价、方案征询',
    englishLabel: 'Request for Proposal',
  },
  proposal: {
    label: '投标',
    caption: '时段：报价、方案、套餐',
    englishLabel: 'Proposal',
  },
  contract: {
    label: '合同签约',
    caption: '时刻：签署生效，权责成立',
    englishLabel: 'Contract',
  },
  fulfillment: {
    label: '履约履行',
    caption: '请求是时段，确认是时刻',
    englishLabel: 'Fulfillment',
  },
} as const satisfies Record<string, LifecycleStageDefinition>;

export type LifecycleStage = keyof typeof LIFECYCLE_STAGE_DEFINITIONS;

export const LIFECYCLE_STAGES = vocabularyIds(LIFECYCLE_STAGE_DEFINITIONS);

/**
 * Evidence kinds that pin a Context to one moment.
 *
 * `other_evidence` is deliberately absent: a receipt, a delivery note or an
 * invoice may accompany any stage, so it inherits its Context's lane instead of
 * claiming one of its own.
 */
const EVIDENCE_STAGE: Partial<Record<EvidenceKind, LifecycleStage>> = {
  rfp: 'rfp',
  proposal: 'proposal',
  contract: 'contract',
  fulfillment_request: 'fulfillment',
  fulfillment_confirmation: 'fulfillment',
};

export const isLifecycleStage = (value: unknown): value is LifecycleStage =>
  isVocabularyId(LIFECYCLE_STAGE_DEFINITIONS, value);

/** Position of a stage in the reading order; used to compare two stages. */
export const lifecycleStageRank = (stage: LifecycleStage): number =>
  LIFECYCLE_STAGES.indexOf(stage);

/** The later of two stages, so a Context reports the furthest moment it holds. */
export const furthestLifecycleStage = (
  a: LifecycleStage | null,
  b: LifecycleStage | null,
): LifecycleStage | null => {
  if (a === null) {
    return b;
  }

  if (b === null) {
    return a;
  }

  return lifecycleStageRank(a) >= lifecycleStageRank(b) ? a : b;
};

/**
 * Stage of one modeled object, or `null` when the object does not sit on the
 * business clock.
 *
 * Roles, Participants and Things are anchored to the Context that owns them and
 * may be referred to from any stage, so giving them a stage would move them off
 * the Contract they belong to. They inherit their Context's lane instead, and so
 * does `other_evidence`.
 */
export const lifecycleStageOf = (entity: EntityAST): LifecycleStage | null =>
  entity.category === 'evidence' ? (EVIDENCE_STAGE[entity.kind] ?? null) : null;

/**
 * Stage a Context is drawn in.
 *
 * A contract Context is always the hinge. Domain Contexts sit outside the
 * business clock. A pre-contract Context takes
 * the furthest stage among its own evidence, which is what separates a pure
 * enquiry Context (`rfp`) from one that already holds a quote (`proposal`).
 */
export const lifecycleStageOfContext = (
  context: ContextEntityAST,
  members: readonly EntityAST[] = [],
): LifecycleStage | null => {
  if (context.kind === 'contract') {
    return 'contract';
  }

  if (context.kind === 'domain') {
    return null;
  }

  let stage: LifecycleStage | null = null;

  for (const member of members) {
    if (member.category !== 'evidence') {
      continue;
    }

    stage = furthestLifecycleStage(stage, EVIDENCE_STAGE[member.kind] ?? null);
  }

  return stage ?? 'rfp';
};

export function evidenceStageOf(
  entity: EvidenceEntityAST,
  context?: ContextEntityAST,
  options?: {
    readonly contextMembers?: readonly EntityAST[];
    readonly referencedStages?: readonly EvidenceStage[];
  },
): EvidenceStage | undefined {
  if (context?.kind === 'domain') return undefined;
  if (entity.kind !== 'other_evidence')
    return EVIDENCE_KIND_DEFINITIONS[entity.kind].stage;
  if (entity.stage !== undefined || context === undefined) return entity.stage;
  if (context.kind !== 'pre_contract') return 'fulfillment';

  if (options?.referencedStages?.includes('proposal')) return 'proposal';
  if (options?.referencedStages?.includes('rfp')) return 'rfp';
  return lifecycleStageOfContext(context, options?.contextMembers) ?? undefined;
}
