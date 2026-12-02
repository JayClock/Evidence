export {
  PI_AGENT_DIR_ENV,
  type EvidenceModelOptions,
} from './completion/modelOptions.js';
export {
  abortable,
  createStatelessCompleter,
  type StatelessCompleter,
  type StatelessCompleterOptions,
  type StatelessCompletionRequest,
} from './completion/statelessCompleter.js';

// ─── Incremental business story projection ─────────────────────────────────
export {
  createFlowStoryProjector,
  projectStoryFacts,
  type FlowStoryProjector,
  type FlowStoryProjectorOptions,
} from './story/flowStoryProjector.js';
export {
  createStoryNarrator,
  type StoryDraft,
  type StoryNarrationStore,
} from './story/storyNarrator.js';
export {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from './story/whatIfFocusContext.js';
export {
  describeStoryExpectation,
  storyHistoryItem,
} from './story/storyContinuity.js';
export { NarrationSchema, StoryDraftSchema } from './story/responseSchemas.js';
export { DST_CHAINED_STORY_PROMPT } from './story/prompts.js';
export type {
  BusinessStoryProjection,
  CausalPrerequisite,
  DocumentCardField,
  StoryFulfillmentRequest,
  DomainActivity,
  NextStepExpectation,
  StoryNarrativeText,
  StoryScene,
  StoryStepHistoryItem,
  WhatIfTriggerEvaluation,
} from './story/types.js';

// ─── Agent session and prompts ───────────────────────────────────────────
export {
  CLARIFICATION_PROMPT,
  EVIDENCE_INSTRUCTIONS,
  EVIDENCE_SYSTEM_PROMPT,
  INGESTION_EXAMPLES,
  INGESTION_PROMPT,
  MODELING_PROMPT,
  ROLE_PROMPT,
  STORMING_PROMPT,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
  buildIngestionPrompt,
} from './prompts/index.js';

export {
  createEvidenceAgentSession,
  openEvidenceSessionRuntime,
  type EvidenceAgentSession,
  type EvidenceAgentSessionOptions,
} from './session/evidenceAgentSession.js';

export {
  projectSessionEvent,
  type AgentStreamEvent,
} from './session/streamEvents.js';

// ─── Tools the agent calls back into ──────────────────────────────────────
export {
  TOOL_NAMES,
  createEvidenceToolsExtension,
  evidenceToolNames,
  type CanvasContext,
  type EvidenceToolDefinition,
  type EvidenceToolsHandlers,
  type ModelPatchRequest,
  type ModelPatchResult,
} from './tools/evidenceTools.js';

// Compatibility for Node callers that consume the agent and its sensors together.
export * from '@evidence-poc/evidence-agent-sensors';

export {
  createAcpAgentSession,
  testAcpHandshake,
  type AcpAgentSession,
  type AcpAgentSessionOptions,
  type AcpLaunchSpec,
} from './client/acpAgentSession.js';
export { createAcpEventProjector } from './client/streamEvents.js';
export {
  runBuiltinPiAcpStdio,
  type BuiltinPiLaunchConfig,
} from './harness/stdioEntry.js';
export {
  AI_HARNESS_CONFIG_ENV,
  createIsolatedPiModelRuntime,
} from './completion/modelOptions.js';
export type {
  McpServerStdio as AcpMcpServer,
  RequestPermissionRequest as AcpPermissionRequest,
  RequestPermissionResponse as AcpPermissionResponse,
} from '@agentclientprotocol/sdk';
