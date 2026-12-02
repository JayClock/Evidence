import type {
  DomainModelDocument,
  StoryForkAnchor,
  StoryKind,
  StoryWorkObjectKind,
  TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';
import type {
  FlowScenarioTrace,
  WhatIfExpectedItem,
  WhatIfTriggerCategory,
} from '@evidence-poc/evidence-model-core';

/** A field on a business document, including its modeled data provenance. */
export interface DocumentCardField {
  readonly name: string;
  readonly label: string;
  readonly value: string;
  readonly sourceOrigin?: string;
}

interface StoryRole {
  readonly roleId: string;
  readonly roleLabel: string;
}

export interface StoryFulfillmentRequest {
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
  readonly actionPhrase: string;
  readonly workObject: {
    readonly entityId: string;
    readonly entityLabel: string;
    readonly entityKind: StoryWorkObjectKind;
    readonly referenceCode?: string;
  };
  readonly recipient?: StoryRole;
  readonly rejectedExample?: true;
}

export interface CausalPrerequisite {
  readonly previousStepIndex: number;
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

export interface StoryStepHistoryItem {
  readonly stepIndex: number;
  readonly headline: string;
  readonly summary: string;
}

export interface StoryNarrativeText {
  readonly headline: string;
  readonly prose: string;
}

export interface StoryScene {
  /** The trace's one-based sequence, assigned by the projector, never the LLM. */
  readonly stepIndex: number;
  readonly storyId: string;
  readonly stepId: string;
  readonly inherited: boolean;
  readonly stepHash: string;
  readonly timing: {
    readonly rawIso: string;
    readonly displayDate: string;
    readonly relativeTime?: string;
  };
  readonly activity: DomainActivity;
  readonly prerequisites: readonly CausalPrerequisite[];
  readonly narrative: StoryNarrativeText & {
    readonly status: 'baseline' | 'enriching' | 'ready' | 'authored';
  };
  readonly documentCard: {
    readonly title: string;
    readonly keyAttributes: readonly DocumentCardField[];
    readonly generalAttributes: readonly DocumentCardField[];
    readonly clauseRef?: string;
  };
  readonly expectation?: NextStepExpectation;
}

export interface BusinessStoryProjection {
  readonly kind?: StoryKind;
  readonly forkedFrom?: StoryForkAnchor;
  readonly flowId: string;
  readonly storyTitle: string;
  readonly storySummary: string;
  readonly businessGoal: string;
  readonly scenes: readonly StoryScene[];
}

/** A narrow, injectable LLM boundary. Every response is runtime-validated. */
export interface StoryAgent {
  generate(request: {
    readonly systemPrompt: string;
    readonly userPrompt: string;
    readonly signal?: AbortSignal;
    readonly purpose?: 'narration';
  }): Promise<unknown>;
}

export type { WhatIfTriggerEvaluation } from '@evidence-poc/evidence-model-core';
export type { ExceptionStoryExtractionResult } from './responseSchemas.js';

export interface ExtractExceptionStoryInput {
  readonly model: DomainModelDocument;
  readonly flow: FlowScenarioTrace;
  readonly currentStep: { readonly storyId: string; readonly stepId: string };
  readonly triggerSummary?: string;
  readonly triggerKind?: WhatIfTriggerCategory;
  readonly expectedItems?: readonly WhatIfExpectedItem[];
  readonly targetedRuleId?: string;
  readonly exceptionStory: string;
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
