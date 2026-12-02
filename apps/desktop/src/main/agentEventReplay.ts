import type { AgentStreamEvent } from '@evidence-poc/desktop-contracts/agentIpc';

/** Preserve enough of the turn to recover updates delivered after IPC settles. */
export class AgentEventReplay {
  private events: AgentStreamEvent[] = [];
  private partial?: AgentStreamEvent;

  receive(event: AgentStreamEvent) {
    if (event.type === 'assistant-message') {
      this.partial = event.done ? undefined : event;
      if (!event.done) return;
    }
    if (event.type === 'agent-error') this.partial = undefined;
    this.events.push(event);
  }

  complete(): readonly AgentStreamEvent[] | undefined {
    if (this.partial) return [...this.events, this.partial];
    return this.events.length ? this.events : undefined;
  }
}
