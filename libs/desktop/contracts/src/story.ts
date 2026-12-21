import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import type { JourneyStepPreview } from '@evidence/model-core';
import type {
  BusinessStoryProjection,
  FlowScenarioTrace,
} from '@evidence/model-core';
import type { WorkspaceRevisionQuery } from './ipc.js';

export interface StoryLoadInput extends WorkspaceRevisionQuery {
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
export interface StoryStepInput extends WorkspaceRevisionQuery {
  readonly flowId: string;
  readonly stepRef: string;
}
export interface EvidenceStoryApi {
  compare(
    input: WorkspaceRevisionQuery & {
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
