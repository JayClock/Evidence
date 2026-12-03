export { PI_AGENT_DIR_ENV } from './completion/modelOptions.js';

export { projectStoryFacts } from './story/flowStoryProjector.js';
export {
  buildWhatIfFocusContext,
  type WhatIfFocusContext,
} from './story/whatIfFocusContext.js';
export { describeStoryExpectation } from './story/storyExpectation.js';
export type {
  BusinessStoryProjection,
  CausalPrerequisite,
  DocumentCardField,
  StoryFulfillmentRequest,
  DomainActivity,
  NextStepExpectation,
  StoryNarrativeText,
  StoryScene,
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
export { createAcpEventProjector } from './client/streamEvents.js';
export {
  runBuiltinPiAcpStdio,
  type BuiltinPiLaunchConfig,
} from './harness/stdioEntry.js';
export {
  AI_HARNESS_CONFIG_ENV,
  createIsolatedPiModelRuntime,
} from './completion/modelOptions.js';
export type { McpServerStdio as AcpMcpServer } from '@agentclientprotocol/sdk';
