import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import type { FlowStepTrace, JourneyStepPreview } from '@evidence/model-core';
import type {
  BusinessStoryProjection,
  FlowScenarioTrace,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';

export interface StoryModelInput {
  readonly rootPath: string;
  readonly revision?: number;
  readonly document?: DomainModelDocument;
}

export interface StoryLoadInput extends StoryModelInput {
  readonly preferredFlowId?: string;
}

export interface StoryProjectResult {
  readonly flow: FlowScenarioTrace;
  readonly projection: BusinessStoryProjection;
}

export interface StorySnapshot {
  readonly snapshotId: string;
  readonly flows: readonly FlowScenarioTrace[];
  readonly selected?: StoryProjectResult;
}

export interface Comparison {
  before?: BusinessStoryProjection;
  after?: BusinessStoryProjection;
}
export interface StoryStepInput extends StoryModelInput {
  flow: FlowScenarioTrace;
  step: FlowStepTrace;
}
export interface EvidenceStoryApi {
  compare(
    input: StoryModelInput & {
      flowId: string;
      variantId?: string;
      checkpointId?: string;
    },
  ): Promise<Comparison>;
  step(input: StoryStepInput): Promise<{
    preview: JourneyStepPreview;
    triggers: readonly WhatIfTrigger[];
  }>;
  simulate(input: StoryStepInput & { triggerId: string }): Promise<{
    evaluation: WhatIfTriggerEvaluation;
  }>;

  load: (input: StoryLoadInput) => Promise<StorySnapshot>;
}
