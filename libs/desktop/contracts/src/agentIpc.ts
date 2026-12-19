import { z } from 'zod';
import { DomainIdSchema, EntityIdSchema } from '@evidence/schema';
import type {
  LiveModelInput,
  AgentTurnFocus,
  PatchTransaction,
  McpWriteSettlement,
} from '@evidence/protocol/agent';
export {
  AgentTurnFocusSchema,
  WhatIfFocusSchema,
  PatchFeedbackSchema,
  type LiveModelInput,
  type AgentTurnFocus,
  type WhatIfFocus,
  type InquiryFocus,
  type RehearsalScope,
  type CanvasContext,
  type PatchTransaction,
  type McpWriteSettlement,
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
import type {
  ModelPatchRequest,
  ModelPatchResult,
} from '@evidence/model-session';
import type { SensorReport } from '@evidence/model-core';
import type {
  AcpConfigOption,
  AgentStreamEvent,
} from '@evidence/agent/browser';

export type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/model-session';

export { EVIDENCE_AGENT_IPC_CHANNELS } from './ipc.js';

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
export interface AgentPromptInput extends AgentProjectInput {
  text: string;
  focus?: AgentTurnFocus;
  turnId?: string;
  retryOfTurnId?: string;
  /** The editor's last published document revision. */
  revision?: number;
  editorId?: string;
}

export type AgentActionResult =
  | { success: true }
  | { success: false; error: string };

export interface PatchCommittedPayload {
  readonly rootPath: string;
  readonly editorId: string;
  readonly transaction: PatchTransaction;
}

/** Authorizes one main-process MCP write against the locked editor revision. */
export const McpWriteInputSchema = z
  .object({
    rootPath: z.string().min(1),
    ticket: z.string().uuid(),
    editorId: z.string().min(1).max(100),
    revision: z.number().int().positive().safe(),
  })
  .strict();
export type McpWriteInput = z.infer<typeof McpWriteInputSchema>;

/** On settlement, replay committed events if the renderer missed any live broadcasts. */
export type AgentPromptResult = AgentActionResult & {
  transactions?: readonly PatchTransaction[];
  events?: readonly AgentStreamEvent[];
};

export interface AgentEventPayload {
  rootPath: string;
  turnId?: string;
  event: AgentStreamEvent;
}

export interface SensorReportPayload {
  rootPath: string;
  report: SensorReport;
}

export interface SensorTriggerInput extends AgentProjectInput {
  /** Context IDs to completeness-check; omitted means consistency only. */
  scopeRefs?: readonly string[];
}

export const CanvasContextRegistrationSchema = z
  .object({
    rootPath: z.string().min(1),
    selection: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('none') }).strict(),
      z
        .object({ kind: z.literal('relationship'), edgeId: DomainIdSchema })
        .strict(),
      z
        .object({
          kind: z.literal('entities'),
          nodeIds: EntityIdSchema.array().min(1).readonly(),
          primaryId: EntityIdSchema,
          attributeName: z.string().nullable(),
        })
        .strict(),
    ]),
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
  commitMcpPatch: (input: McpWriteInput) => Promise<McpWriteSettlement>;
  abort: (input: AgentProjectInput) => Promise<AgentActionResult>;
  triggerSensors: (input: SensorTriggerInput) => Promise<SensorReport>;
  /** Fires on every model edit; the main process debounces the sensor run. */
  notifyModelChanged: (input: LiveModelInput) => Promise<void>;
  latestReport: (input: AgentProjectInput) => Promise<SensorReport | null>;
  /** Publishes the current selection so tools can read it. */
  publishCanvasContext: (input: CanvasContextRegistration) => Promise<void>;
  /** Subscribes to streamed agent activity; returns an unsubscribe. */
  onEvent: (listener: (payload: AgentEventPayload) => void) => () => void;
  /** Subscribes to sensor verdicts; returns an unsubscribe. */
  onReport: (listener: (payload: SensorReportPayload) => void) => () => void;
  onPatchCommitted: (
    listener: (payload: PatchCommittedPayload) => void,
  ) => () => void;
}

export type {
  AcpConfigOption,
  AgentStreamEvent,
  ModelPatchRequest,
  ModelPatchResult,
  SensorReport,
};
