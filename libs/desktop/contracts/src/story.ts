import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import type {
  BusinessStoryProjection,
  JourneyStepPreview,
  StoryProjectionResult,
} from '@evidence/model-core';
import type { WorkspaceRevisionQuery } from './ipc.js';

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
  step(input: StoryStepInput): Promise<{
    preview: JourneyStepPreview;
    triggers: readonly WhatIfTrigger[];
  }>;
  simulate(input: StoryStepInput & { triggerId: string }): Promise<{
    evaluation: WhatIfTriggerEvaluation;
  }>;

  read(input: StoryReadInput): Promise<StoryProjectResult>;
}
