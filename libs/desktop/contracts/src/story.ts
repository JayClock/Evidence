import type { FlowScenarioTrace } from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { BusinessStoryProjection } from '@evidence-poc/evidence-agent';

export const STORY_IPC_CHANNELS = {
  LOAD: 'evidence:story:load',
} as const;

/** Explicit snapshots include unsaved inspector edits; omission reads disk. */
export interface StoryModelInput {
  readonly rootPath: string;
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

export interface EvidenceStoryApi {
  load: (input: StoryLoadInput) => Promise<StorySnapshot>;
}
