import type {
  StoryForkAnchor,
  StoryKind,
  StoryFactOrigin,
  StoryWorkObjectKind,
  TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';

export type DocumentCardFieldOrigin = 'submitted' | 'derived' | 'referenced';
export type DocumentCardFieldEmphasis = 'normal' | 'number' | 'highlight';

/** The recorded value and its business provenance on a receipt. */
export interface DocumentCardField {
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly origin: DocumentCardFieldOrigin;
  readonly isReference?: true;
  readonly emphasis?: DocumentCardFieldEmphasis;
  readonly explanation?: string;
}

export interface StoryDocumentCard {
  readonly title: string;
  readonly referenceCode?: string;
  readonly statusLabel: string;
  readonly isBreach: boolean;
  readonly submittedBy?: string;
  readonly submittedFields: readonly DocumentCardField[];
  readonly systemFields: readonly DocumentCardField[];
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

export interface StoryScene {
  /** The trace's one-based sequence, assigned by the projector. */
  readonly stepIndex: number;
  readonly storyId: string;
  readonly stepId: string;
  readonly origin: StoryFactOrigin;
  readonly localStepIndex?: number;
  readonly stepHash: string;
  readonly timing: {
    readonly rawIso: string;
    readonly displayDate: string;
    readonly relativeTime?: string;
  };
  readonly activity: DomainActivity;
  readonly prerequisites: readonly CausalPrerequisite[];
  readonly narrative: StoryNarrativeText;
  readonly documentCard: StoryDocumentCard;
  readonly expectation?: NextStepExpectation;
}

export interface StoryPrerequisiteFacts {
  readonly storyId: string;
  readonly title: string;
  readonly alias?: string;
  readonly receipts: readonly string[];
}

export interface BusinessStoryProjection {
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

export interface WhatIfContractContext {
  readonly contractTitle?: string;
  readonly contextTitle?: string;
  readonly rightHolder?: string;
  readonly obligor?: string;
  readonly availableRoles: readonly { id: string; label: string }[];
  readonly contractTerms: readonly { label: string; value: string }[];
  readonly modeledBreachOutcomes: readonly (
    | {
        kind: 'compensation_pair';
        condition?: string;
        requestTitle: string;
        confirmationTitles: readonly string[];
      }
    | {
        kind: 'terminal_escalation';
        condition?: string;
        remedyKind: TerminalRemedyKind;
        handoffTitle: string;
      }
  )[];
}
