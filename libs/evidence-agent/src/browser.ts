/** Projected session state and events; Pi stays in the process entry (`.`). */
export type {
  AgentStreamEvent,
  AgentTurnUsage,
  AssistantPart,
} from './client/streamEvents.js';

export type AgentSessionPhase = 'unconfigured' | 'warming' | 'ready' | 'error';

export interface AgentSessionState {
  rootPath: string;
  phase: AgentSessionPhase;
  error?: string;
}
