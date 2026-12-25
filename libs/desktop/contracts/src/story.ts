import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import type {
  BusinessStoryProjection,
  JourneyStepPreview,
  StoryProjectionResult,
} from '@evidence/model-core';
import type {
  BusinessCounterexample,
  BusinessExpectation,
  BusinessRegressionResult,
  Params,
  SaveBusinessCounterexample,
} from '@evidence/protocol';
import type { WorkspaceRevisionQuery } from './ipc.js';
import type { StoryReadinessReport } from '@evidence/acceptance-compiler';
import type { LiveDeliveryPreview } from './delivery.js';

export type {
  BusinessCounterexample,
  BusinessExpectation,
  BusinessRegressionResult,
};

export type StoryReviewBaseline = Params<'story.reviewChanges'>['baseline'];

type StoryReviewReadiness =
  | { kind: 'ready'; flows: readonly StoryReadinessReport[] }
  | { kind: 'unavailable'; message: string };

export interface StoryChangeReviewResult {
  readiness?: { before: StoryReviewReadiness; after: StoryReviewReadiness };
  receipts?: readonly {
    flowId: string;
    stepRef: string;
    entityRef: string;
    fields: readonly { name: string; before?: unknown; after?: unknown }[];
  }[];
  contract:
    | { kind: 'compared'; diff: NonNullable<LiveDeliveryPreview['diff']> }
    | { kind: 'unavailable'; message: string };
}

export interface StoryReadInput extends WorkspaceRevisionQuery {
  readonly flowId: string;
}

export type StoryProjectResult = Readonly<StoryProjectionResult>;

export interface Comparison {
  before?: BusinessStoryProjection;
  after?: BusinessStoryProjection;
}
export interface StoryStepInput extends StoryReadInput {
  readonly stepRef: string;
}
export interface EvidenceStoryApi {
  compare(
    input: StoryReadInput & { variantId?: string; checkpointId?: string },
  ): Promise<Comparison>;
  reviewChanges(
    input: WorkspaceRevisionQuery & { baseline: StoryReviewBaseline },
  ): Promise<StoryChangeReviewResult>;
  step(input: StoryStepInput): Promise<{
    preview: JourneyStepPreview;
    triggers: readonly WhatIfTrigger[];
  }>;
  simulate(input: StoryStepInput & { triggerId: string }): Promise<{
    evaluation: WhatIfTriggerEvaluation;
  }>;
  counterexamples(
    input: WorkspaceRevisionQuery,
  ): Promise<BusinessCounterexample[]>;
  saveCounterexample(
    input: WorkspaceRevisionQuery & SaveBusinessCounterexample,
  ): Promise<BusinessCounterexample>;
  runCounterexamples(
    input: WorkspaceRevisionQuery & { id?: string },
  ): Promise<BusinessRegressionResult[]>;

  read(input: StoryReadInput): Promise<StoryProjectResult>;
}
