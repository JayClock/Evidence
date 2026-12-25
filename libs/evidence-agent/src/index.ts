export { PI_AGENT_DIR_ENV } from './completion/modelOptions.js';
export { MCP_WRITE_APPROVAL_MS } from './harness/mcpToPiTools.js';

// ─── Agent session and prompts ───────────────────────────────────────────
export {
  CLARIFICATION_PROMPT,
  composeEvidenceSystemPrompt,
  EVIDENCE_PROMPT_SECTIONS,
  L1_STORY_DRAFTING_PROMPT,
  type PromptSectionKey,
  STORY_SAMPLE_INSTRUCTIONS,
  STORMING_PROMPT,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
} from './prompts/index.js';
export {
  INTENT_ROUTING_INSTRUCTIONS,
  STORY_ENTRY_INSTRUCTIONS,
} from './prompts/workflow.js';
export { STORY_NARRATION_INSTRUCTIONS } from './prompts/modeling.js';

export type {
  AcpConfigOption,
  AcpConfigOptionCategory,
  AcpConfigSelectChoice,
  AcpConfigSelectGroup,
  AgentStreamEvent,
} from './client/streamEvents.js';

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
  type TurnTrace,
  type FeedbackKind,
  type HarnessTelemetry,
} from './telemetry/otelHarnessTracer.js';
export {
  parseTurnTrace,
  TURN_TRACE_NOTIFICATION,
} from './telemetry/acpTurnTrace.js';
export { redactTraceText } from './telemetry/redactTraceText.js';
export { modelingResult, toolTarget } from './telemetry/modelingTool.js';

export { createReadStorySynthesizer } from './story/readStorySynthesizer.js';
