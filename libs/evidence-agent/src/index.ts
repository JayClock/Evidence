export { PI_AGENT_DIR_ENV } from './completion/modelOptions.js';

export { projectStoryFacts } from './story/flowStoryProjector.js';
export {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from './story/whatIfFocusContext.js';
export { storyRoleLabel } from './story/storyRoleLabel.js';
export { describeStoryExpectation } from './story/storyExpectation.js';
export type {
  BusinessStoryProjection,
  DocumentCardField,
  DocumentCardFieldOrigin,
  DocumentCardFieldEmphasis,
  StoryDocumentCard,
  StoryScene,
  StoryPartyRef,
  StoryRoleRef,
  StoryRole,
  StoryFulfillmentRequest,
} from './story/types.js';

// ─── Agent session and prompts ───────────────────────────────────────────
export {
  CLARIFICATION_PROMPT,
  composeEvidenceSystemPrompt,
  EVIDENCE_PROMPT_SECTIONS,
  type PromptSectionKey,
  STORMING_PROMPT,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
} from './prompts/index.js';
export {
  INTENT_ROUTING_INSTRUCTIONS,
  STORY_ENTRY_INSTRUCTIONS,
} from './prompts/workflow.js';
export { STORY_NARRATION_INSTRUCTIONS } from './prompts/modeling.js';

export type { AgentStreamEvent } from './client/streamEvents.js';

// Compatibility for Node callers that consume the agent and its sensors together.
export * from '@evidence-poc/evidence-agent-sensors';

export {
  createAcpAgentSession,
  testAcpHandshake,
  type AcpAgentSession,
  type AcpAgentSessionOptions,
  type AcpLaunchSpec,
} from './client/acpAgentSession.js';
export {
  runBuiltinPiAcpStdio,
  type BuiltinPiLaunchConfig,
} from './harness/stdioEntry.js';
export {
  AI_HARNESS_CONFIG_ENV,
  createIsolatedPiModelRuntime,
} from './completion/modelOptions.js';
export type { McpServerStdio as AcpMcpServer } from '@agentclientprotocol/sdk';

export {
  createPiAcpHarnessAgent,
  type PiSessionUsage,
} from './harness/piAcpHarnessAgent.js';

export {
  createHarnessTelemetry,
  type HarnessTelemetry,
  type TurnTrace,
  type FeedbackKind,
} from './telemetry/otelHarnessTracer.js';
export { redactTraceText } from './telemetry/redactTraceText.js';
