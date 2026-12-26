import type {
  Assumption,
  DisputePlayback,
  RuleAST,
  StoryForkAnchor,
  StoryKind,
} from '@evidence/schema';
import type { StoryFactOrigin } from '../queries/storyLineage.js';
import type { StoryWorkObjectKind } from '../queries/storyWorkObject.js';

import type {
  FlowGapSlot,
  FlowPrefixProgress,
  FlowStepStatus,
} from './flowProgress.js';

export type DocumentCardFieldOrigin = 'submitted' | 'derived' | 'referenced';
export type DocumentCardFieldEmphasis = 'normal' | 'number' | 'highlight';

export interface StoryReceiptSource {
  readonly title: string;
  readonly date?: string;
  readonly instanceLabel?: string;
  readonly referenceCode?: string;
  readonly highlight?: { readonly label: string; readonly value: string };
}

export interface StoryReceiptOperand {
  readonly label: string;
  readonly value: string;
  readonly inputValue?: string;
  readonly source?: StoryReceiptSource;
  readonly included?: boolean;
}

export interface StoryReceiptDerivation {
  readonly order: number;
  readonly dependsOn: readonly string[];
  readonly ruleLabel: string;
  readonly ruleDescription?: string;
  readonly formula?: string;
  readonly numericFormula?: string;
  readonly filter?: string;
  readonly operands: readonly StoryReceiptOperand[];
  readonly consumedByDerivation?: true;
}

export interface StoryFieldHop {
  /** A check names a modeled comparison. Its presence does not imply the rule passed. */
  readonly kind: 'check' | 'reference' | 'operand';
  readonly title: string;
  readonly fieldLabel: string;
  readonly value: string;
  readonly date?: string;
  readonly referenceCode?: string;
  readonly instanceLabel?: string;
  readonly ruleLabel?: string;
  readonly stepIndex?: number;
  readonly fieldName: string;
  readonly entityId: string;
  readonly facts?: readonly {
    readonly label: string;
    readonly value: string;
  }[];
  /** Immediate predecessors have depth 1. */
  readonly depth: number;
  readonly origin: DocumentCardFieldOrigin | 'fixture';
}

/** The recorded value and its business provenance on a receipt. */
export interface DocumentCardField {
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly rawValue?: unknown;
  readonly origin: DocumentCardFieldOrigin;
  readonly isReference?: true;
  readonly unit?: string;
  readonly emphasis?: DocumentCardFieldEmphasis;
  readonly explanation?: string;
  readonly internalIdentifier?: true;
  readonly isMoney?: true;
  readonly source?: StoryReceiptSource & { readonly fieldLabel?: string };
  readonly derivation?: StoryReceiptDerivation;
  /** Upstream fields in depth-first discovery order. Entries are omitted when the link or value is unavailable. */
  readonly trail?: readonly StoryFieldHop[];
}

export type StoryStateChangeSource =
  | {
      readonly kind: 'capability-observation';
      readonly stepRef: string;
      readonly roleRef: string;
      readonly operation: string;
      readonly instanceIdOutput: string;
      readonly beforeOutput: string;
      readonly afterOutput: string;
    }
  | {
      readonly kind: 'offline-lifecycle';
      readonly stepRef: string;
      readonly requestStepRef: string;
      readonly event: 'on_emit' | 'on_deadline';
      readonly ruleRefs: readonly string[];
    };

/** Exact same-instance values from the offline story replay, not an edit diff. */
export interface StoryStateChangeObservation {
  readonly entityRef: string;
  readonly instanceId: string;
  readonly field: string;
  readonly before: unknown;
  readonly after: unknown;
  readonly source: StoryStateChangeSource;
}

export interface StoryBusinessChange extends StoryStateChangeObservation {
  readonly entityLabel: string;
  readonly fieldLabel: string;
  readonly beforeLabel: string;
  readonly afterLabel: string;
  readonly unit?: string;
}

export interface StoryDocumentCard {
  readonly title: string;
  readonly calculation?: string;
  readonly referenceCode?: string;
  readonly businessReferenceCode?: string;
  readonly instanceIdentifier?: string;
  readonly sources?: readonly StoryReceiptSource[];
  readonly statusLabel: string;
  readonly isBreach: boolean;
  readonly submittedBy?: string;
  readonly submittedFields: readonly DocumentCardField[];
  readonly systemFields: readonly DocumentCardField[];
  readonly businessChanges?: readonly StoryBusinessChange[];
}

export interface StoryPartyRef {
  readonly partyId: string;
  readonly partyLabel: string;
}

export interface StoryRoleRef {
  readonly roleId: string;
  readonly roleLabel: string;
}

export interface StoryRole extends StoryRoleRef {
  readonly parties: readonly StoryPartyRef[];
  /** A person or organization named for this role in the current story instance. */
  readonly instanceName?: string;
}

export interface StoryFulfillmentRequest {
  readonly viaRole?: StoryRoleRef;
  readonly stepIndex: number;
  readonly action?: string;
  readonly rightHolder?: StoryRole;
  readonly obligor?: StoryRole;
}

export interface DomainActivity {
  readonly actor: StoryRole;
  readonly fulfillment?: {
    readonly phase: 'request' | 'confirmation';
    readonly requests: readonly StoryFulfillmentRequest[];
  };
  readonly verb: string;
  readonly actionPhrase: string;
  readonly workObject: {
    readonly entityId: string;
    readonly entityLabel: string;
    readonly entityKind: StoryWorkObjectKind;
    readonly playedRoles: readonly StoryRoleRef[];
    readonly referenceCode?: string;
  };
  readonly recipient?: StoryRole;
}

export interface CausalPrerequisite {
  readonly previousStepIndex: number;
  readonly previousLocalIndex?: number;
  readonly fromActorLabel: string;
  readonly workObjectLabel: string;
  readonly businessSummary: string;
}

export interface NextStepExpectation {
  readonly assignedToRoleLabel: string;
  readonly expectedWorkObject: string;
  readonly deadlineNotice?: string;
  readonly isControlGap: boolean;
}

export interface StoryNarrativeText {
  readonly headline: string;
  readonly prose: string;
  readonly status: 'recorded' | 'baseline';
}

export interface StepEngineeringProjection {
  readonly inputs: readonly string[];
  readonly derived: readonly string[];
  readonly rules: readonly Pick<
    RuleAST,
    'id' | 'kind' | 'label' | 'description' | 'expression' | 'counterexamples'
  >[];
}

export interface StoryScene {
  /** The trace's one-based sequence, assigned by the projector. */
  readonly stepIndex: number;
  readonly storyId: string;
  readonly stepId: string;
  /** Qualified trace reference, including the instance path in a Journey. */
  readonly stepRef?: string;
  readonly origin: StoryFactOrigin;
  readonly prerequisiteAlias?: string;
  readonly instanceLabel?: string;
  readonly contextLabel?: string;
  readonly localStepIndex?: number;
  readonly stepHash: string;
  readonly timing: {
    readonly rawIso?: string;
    readonly displayDate: string;
    readonly relativeTime?: string;
  };
  readonly activity: DomainActivity;
  readonly prerequisites: readonly CausalPrerequisite[];
  readonly narrative: StoryNarrativeText;
  readonly documentCard: StoryDocumentCard;
  readonly engineeringXRay?: StepEngineeringProjection;
  readonly zoomableContextRef?: {
    readonly contextRef: string;
    readonly label: string;
    readonly stepCount: number;
  };
  readonly expectation?: NextStepExpectation;
  readonly acceptanceStatus?: FlowStepStatus;
  readonly gapSlots?: readonly FlowGapSlot[];
}

export interface StoryPrerequisiteFacts {
  readonly storyId: string;
  readonly title: string;
  readonly alias?: string;
  readonly instanceLabel?: string;
  readonly receipts: readonly string[];
  readonly steps?: readonly { stepId: string; label: string }[];
}

export interface StoryActSummary {
  readonly actKey: string;
  readonly storyId: string;
  readonly storyTitle: string;
  readonly alias?: string;
  readonly instanceLabel?: string;
  readonly contextRef?: string;
  readonly contextLabel?: string;
  readonly root: boolean;
  readonly stepIndexes: readonly number[];
  readonly keyReceipts: readonly {
    readonly label: string;
    readonly highlights: readonly string[];
  }[];
  /** Act keys in this projection which consume one or more of these receipts. */
  readonly handoffTargets: readonly string[];
}

type StoryDisputeProof = DisputePlayback['evidenceChain'][number] & {
  readonly value: unknown;
  readonly status: 'missing' | 'supported' | 'different';
  readonly displayValue?: string;
  readonly displayClaim?: string;
};

export interface BusinessStoryProjection {
  readonly assumptions?: readonly Assumption[];
  readonly variations?: readonly { id: string; title: string }[];
  readonly disputes?: readonly (DisputePlayback & {
    proof: StoryDisputeProof[];
  })[];
  readonly journey?: true;
  readonly acts?: readonly StoryActSummary[];
  readonly source: 'structural' | 'authored';
  /** Absent while the story's readiness has not been analyzed. */
  readonly prefixProgress?: FlowPrefixProgress;
  readonly gapSlots: readonly FlowGapSlot[];
  readonly primaryContextRef?: string;
  readonly primaryContextLabel?: string;
  readonly prerequisiteFacts?: readonly StoryPrerequisiteFacts[];
  readonly kind?: StoryKind;
  readonly forkedFrom?: StoryForkAnchor;
  readonly branchContext?: string;
  readonly flowId: string;
  readonly storyTitle: string;
  readonly storySummary: string;
  readonly businessGoal: string;
  readonly scenes: readonly StoryScene[];
}
