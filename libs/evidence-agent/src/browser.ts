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
