import { z } from 'zod';
import { CanvasSelectionSchema } from '@evidence/protocol/agent';
import type {
  FollowUps,
  AgentTurnFocus,
  ReviewProposal,
  StoryAnswerSource,
} from '@evidence/protocol/agent';
export {
  AgentTurnFocusSchema,
  WhatIfFocusSchema,
  ReviewProposalSchema,
  type FollowUps,
  type FollowUpQuestion,
  questionKey,
  type StoryAnswerSource,
  type StoryQuestion,
  type ReviewProposal,
  type ReviewDiscussion,
  type ReviewExecution,
  PatchFeedbackSchema,
  type AgentTurnFocus,
  type WhatIfFocus,
  type InquiryFocus,
  type GuidedModelingPhase,
  type RehearsalScope,
  type CanvasContext,
} from '@evidence/protocol/agent';
import type {
  AgentSessionState,
  SetAgentConfigOptionResult,
} from '@evidence/agent/browser';
export type {
  AgentSessionPhase,
  AgentSessionState,
  SetAgentConfigOptionResult,
} from '@evidence/agent/browser';
import type { SensorReport } from '@evidence/model-core';
import type {
  AcpConfigOption,
  AgentStreamEvent,
} from '@evidence/agent/browser';

export type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/model-session';

/** Every call carries the project root so the main process can key its runtimes. */
export interface AgentProjectInput {
  rootPath: string;
}

export const unconfiguredAgentSessionState = (
  rootPath: string,
): AgentSessionState => ({
  rootPath,
  agentId: null,
  phase: 'unconfigured',
  configOptions: [],
});

export const SetAgentConfigOptionSchema = z
  .object({
    rootPath: z.string().min(1),
    configId: z.string().min(1).max(256),
    value: z.union([z.string().min(1).max(1024), z.boolean()]),
  })
  .strict();
export type SetAgentConfigOptionInput = z.infer<
  typeof SetAgentConfigOptionSchema
>;
export interface AgentTurnIdentity extends AgentProjectInput {
  persistenceId: string;
  turnId: string;
}

export interface AgentPromptInput extends AgentTurnIdentity {
  text: string;
  focus?: AgentTurnFocus;
  retryOfTurnId?: string;
  /** The editor's last published document revision. */
  revision?: number;
}

export type AgentActionResult =
  | { success: true }
  | { success: false; error: string };

/** On settlement, replay committed events if the renderer missed any live broadcasts. */
export type AgentPromptResult = AgentActionResult & {
  cancelled?: true;
  /** No task was registered, so an explicit resubmission starts a new turn. */
  notStarted?: true;
  events?: readonly AgentStreamEvent[];
  reviewProposal?: ReviewProposal;
  storyAnswerSource?: StoryAnswerSource;
  followUps?: FollowUps;
  proofOutcome?: 'unchanged' | 'incomplete' | 'ready';
  checkpointId?: string;
};

export interface AgentEventPayload extends AgentTurnIdentity {
  event: AgentStreamEvent;
}

export interface SensorReportPayload {
  rootPath: string;
  persistenceId: string;
  report: SensorReport;
}

export interface SensorReportInput extends AgentProjectInput {
  persistenceId: string;
}

export interface SensorTriggerInput extends SensorReportInput {
  revision: number;
  /** Context IDs to completeness-check; omitted means consistency only. */
  scopeRefs?: readonly string[];
}

export const CanvasContextRegistrationSchema = z
  .object({
    rootPath: z.string().min(1),
    selection: CanvasSelectionSchema,
  })
  .strict();
export type CanvasContextRegistration = z.infer<
  typeof CanvasContextRegistrationSchema
>;

/** The agent surface the renderer may reach. */
export interface EvidenceAgentApi {
  getSessionState: (input: AgentProjectInput) => Promise<AgentSessionState>;
  warmSession: (input: AgentProjectInput) => Promise<AgentSessionState>;
  setConfigOption: (
    input: SetAgentConfigOptionInput,
  ) => Promise<SetAgentConfigOptionResult>;
  onSessionStateChanged: (
    listener: (state: AgentSessionState) => void,
  ) => () => void;
  prompt: (input: AgentPromptInput) => Promise<AgentPromptResult>;
  abort: (input: AgentTurnIdentity) => Promise<AgentActionResult>;
  discardReviewPreview: (
    input: AgentProjectInput & { persistenceId: string; previewId: string },
  ) => Promise<void>;
  triggerSensors: (input: SensorTriggerInput) => Promise<SensorReport>;
  latestReport: (input: SensorReportInput) => Promise<SensorReport | null>;
  /** Publishes the current selection so tools can read it. */
  publishCanvasContext: (input: CanvasContextRegistration) => Promise<void>;
  /** Subscribes to streamed agent activity; returns an unsubscribe. */
  onEvent: (listener: (payload: AgentEventPayload) => void) => () => void;
  /** Subscribes to sensor verdicts; returns an unsubscribe. */
  onReport: (listener: (payload: SensorReportPayload) => void) => () => void;
}

export type { AcpConfigOption, AgentStreamEvent, SensorReport };
