import { z } from 'zod';
import {
  selectedNodeIdsOf,
  type CommittedOperatorTransaction,
  type ModelSelection,
  type DomainGraph,
  type ModelPatchRequest,
  type ModelPatchResult,
} from '@evidence-poc/evidence-model-core';
import {
  DomainIdSchema,
  EntityIdSchema,
  StoryStepIdSchema,
} from '@evidence-poc/evidence-schema';
import type { LiveDeliveryInput } from './delivery.js';
import type { AgentStreamEvent } from '@evidence-poc/evidence-agent/browser';
import type { SensorReport } from '@evidence-poc/evidence-agent-sensors';

/**
 * IPC channels shared by the main process, the preload bridge and the renderer.
 *
 * The renderer never runs a model inference. The main process commits AI
 * edits and publishes history entries for the renderer to replay.
 */
export const EVIDENCE_AGENT_IPC_CHANNELS = {
  prompt: 'evidence:agent:prompt',
  permissionRequest: 'evidence:agent:permission-request',
  resolvePermission: 'evidence:agent:resolve-permission',
  abort: 'evidence:agent:abort',
  events: 'evidence:agent:events',
  patchCommitted: 'evidence:agent:patch-committed',
  commitMcpPatch: 'evidence:agent:commit-mcp-patch',
  canvasContext: 'evidence:agent:canvas-context',
  triggerSensors: 'evidence:sensor:trigger',
  modelChanged: 'evidence:sensor:model-changed',
  latestReport: 'evidence:sensor:latest',
  report: 'evidence:sensor:report',
} as const;

export type EvidenceAgentIpcChannel =
  (typeof EVIDENCE_AGENT_IPC_CHANNELS)[keyof typeof EVIDENCE_AGENT_IPC_CHANNELS];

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
      .enum(['missing_confirmation', 'late_confirmation', 'deficit'])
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

export function matchesCanvasFocus(
  focus: AgentTurnFocus,
  selection: ModelSelection,
): boolean {
  switch (focus.kind) {
    case 'canvas':
      return selection.kind === 'none';
    case 'relationship':
      return (
        selection.kind === 'relationship' && selection.edgeId === focus.edgeId
      );
    case 'entities':
      return (
        selection.kind === 'entities' &&
        selection.nodeIds.length === focus.nodeIds.length &&
        focus.nodeIds.every((id, index) => id === selection.nodeIds[index])
      );
    case 'what_if':
      return (
        selection.kind === 'entities' &&
        selection.nodeIds.includes(focus.entityId)
      );
  }
}

export function focusOfSelection(
  selection: ModelSelection,
): InquiryFocus | null {
  if (selection.kind === 'none') return null;
  return selection.kind === 'relationship'
    ? { kind: 'relationship', edgeId: selection.edgeId }
    : { kind: 'entities', nodeIds: selection.nodeIds };
}

export function canvasContextFor(
  projectRoot: string,
  graph: DomainGraph,
  selection: ModelSelection,
): CanvasContext {
  const edge =
    selection.kind === 'relationship'
      ? graph.getRelationship(selection.edgeId)
      : undefined;
  return {
    projectRoot,
    modelId: graph.document.manifest.id,
    selection,
    selectedEntities: selectedNodeIdsOf(selection).flatMap((id) => {
      const entity = graph.getEntity(id);
      return entity
        ? [
            {
              nodeId: id,
              label: entity.label,
              category: entity.category,
              kind: entity.kind,
              ...('contextRef' in entity && { contextRef: entity.contextRef }),
            },
          ]
        : [];
    }),
    ...(edge && {
      selectedRelationship: {
        edgeId: edge.id,
        kind: edge.kind,
        label: edge.label,
        sourceRef: edge.sourceRef,
        targetRef: edge.targetRef,
      },
    }),
  };
}

export interface AgentPromptInput extends AgentProjectInput {
  text: string;
  focus?: AgentTurnFocus;
  turnId?: string;
  /** The editor's last published document revision. */
  revision?: number;
  editorId?: string;
}

export type LiveModelInput = LiveDeliveryInput & { editorId: string };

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

export interface AgentPermissionRequest extends AgentProjectInput {
  requestId: string;
  sessionId: string;
  toolCallId: string;
  title: string;
  kind?: string;
  /** False for assistant permissions unrelated to a write to the canvas model. */
  modelChange?: boolean;
  input?: unknown;
  options: readonly { optionId: string; kind: string; name: string }[];
}

export const ResolveAgentPermissionSchema = z
  .object({
    rootPath: z.string().min(1),
    requestId: z.string().uuid(),
    outcome: z.enum(['allow_once', 'reject_once']),
  })
  .strict();
export type ResolveAgentPermission = z.infer<
  typeof ResolveAgentPermissionSchema
>;
export type AgentPermissionOutcome = ResolveAgentPermission['outcome'];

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

export interface CanvasContextRegistration {
  rootPath: string;
  context: CanvasContext;
}

/** The agent surface the renderer may reach. */
export interface EvidenceAgentApi {
  prompt: (input: AgentPromptInput) => Promise<AgentPromptResult>;
  commitMcpPatch: (input: McpWriteInput) => Promise<McpWriteSettlement>;
  resolvePermission: (
    input: ResolveAgentPermission,
  ) => Promise<AgentActionResult>;
  onPermissionRequest: (
    listener: (request: AgentPermissionRequest) => void,
  ) => () => void;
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
