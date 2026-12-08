import { z } from 'zod';
import type {
  CommittedOperatorTransaction,
  ModelSelection,
  ModelPatchRequest,
  ModelPatchResult,
} from '@evidence-poc/evidence-model-session';
import type { SensorReport } from '@evidence-poc/evidence-model-core';
import {
  DomainIdSchema,
  EntityIdSchema,
  StoryStepIdSchema,
} from '@evidence-poc/evidence-schema';
import type { LiveDeliveryInput } from './delivery.js';
import type { AgentStreamEvent } from '@evidence-poc/evidence-agent/browser';

export { EVIDENCE_AGENT_IPC_CHANNELS } from './ipc.js';

/** Every call carries the project root so the main process can key its runtimes. */
export interface AgentProjectInput {
  rootPath: string;
}

const inquiryFields = {
  inquiry: z.literal('trace').optional(),
  readOnly: z.literal(true).optional(),
};
export const WhatIfFocusSchema = z
  .object({
    kind: z.literal('what_if'),
    flowId: DomainIdSchema,
    storyId: DomainIdSchema,
    stepId: StoryStepIdSchema,
    entityId: EntityIdSchema,
    triggerSummary: z.string().min(1).max(500).optional(),
    triggerKind: z
      .enum([
        'missing_confirmation',
        'late_confirmation',
        'deficit',
        'quality_failed',
        'missing_proof',
      ])
      .optional(),
    targetedRuleId: DomainIdSchema.optional(),
  })
  .strict();
export type WhatIfFocus = z.infer<typeof WhatIfFocusSchema>;

export const AgentTurnFocusSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('canvas') }).strict(),
  z
    .object({
      kind: z.literal('entities'),
      nodeIds: EntityIdSchema.array().min(1).readonly(),
      ...inquiryFields,
    })
    .strict(),
  z
    .object({
      kind: z.literal('relationship'),
      edgeId: DomainIdSchema,
      ...inquiryFields,
    })
    .strict(),
  WhatIfFocusSchema,
]);
export type AgentTurnFocus = z.infer<typeof AgentTurnFocusSchema>;
export type InquiryFocus = Extract<
  AgentTurnFocus,
  { kind: 'entities' | 'relationship' }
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

export const PatchFeedbackSchema = z
  .object({
    turnId: z.string().uuid(),
    kind: z.enum(['undo_ai_write', 'reject_patch', 'overwrite_ai_write']),
  })
  .strict();
export type LiveModelInput = LiveDeliveryInput & {
  editorId: string;
  feedback?: z.infer<typeof PatchFeedbackSchema>;
};

export type AgentActionResult =
  | { success: true }
  | { success: false; error: string };

export interface CanvasContext {
  projectRoot: string;
  modelId?: string;
  selection: ModelSelection;
  selectedEntities: readonly {
    nodeId: string;
    label: string;
    category: string;
    kind: string;
    contextRef?: string;
  }[];
  selectedRelationship?: {
    edgeId: string;
    kind: string;
    label: string;
    sourceRef: string;
    targetRef: string;
  };
}

export interface PatchTransaction extends CommittedOperatorTransaction {
  readonly id: string;
  readonly turnId: string;
  readonly baseRevision: number;
  readonly revision: number;
  readonly focusNodeId?: string;
}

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

export type McpWriteSettlement = ModelPatchResult & {
  transaction?: PatchTransaction;
};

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
  AgentStreamEvent,
  ModelPatchRequest,
  ModelPatchResult,
  SensorReport,
};
