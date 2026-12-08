export * from '@evidence-poc/evidence-agent-sensors/browser';

/**
 * The projected agent event stream the renderer draws from. Type-only: the
 * session harness behind it stays in the process entry (`.`).
 */
export type { AgentStreamEvent } from './client/streamEvents.js';
