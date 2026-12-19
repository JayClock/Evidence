/**
 * Projected session configuration and events for the renderer. The
 * session harness behind it stays in the process entry (`.`).
 */
export type {
  AcpConfigOption,
  AcpConfigOptionCategory,
  AcpConfigSelectChoice,
  AcpConfigSelectGroup,
  AgentStreamEvent,
} from './client/streamEvents.js';

export { createReadStorySynthesizer } from './story/readStorySynthesizer.js';
import type { AcpConfigOption } from './client/streamEvents.js';
export type AgentSessionPhase = 'unconfigured' | 'warming' | 'ready' | 'error';

export interface AgentSessionState {
  rootPath: string;
  agentId: string | null;
  phase: AgentSessionPhase;
  configOptions: readonly AcpConfigOption[];
  error?: string;
}
export type SetAgentConfigOptionResult =
  | { success: true; state: AgentSessionState }
  | { success: false; error: string; state?: AgentSessionState };
