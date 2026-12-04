export * from '@evidence-poc/evidence-agent-sensors/browser';

/**
 * The projected agent event stream the renderer draws from. Type-only: the
 * session harness behind it stays in the process entry (`.`).
 */
export type { AgentStreamEvent } from './client/streamEvents.js';

// Story DTOs are safe to consume without loading the Node agent runtime.
export type {
  StoryScene,
  StoryPartyRef,
  StoryRoleRef,
  StoryRole,
  StoryFulfillmentRequest,
  StoryDocumentCard,
  DocumentCardField,
  DocumentCardFieldOrigin,
  DocumentCardFieldEmphasis,
} from './story/types.js';
export { projectStoryFacts } from './story/flowStoryProjector.js';
export { storyRoleLabel } from './story/storyRoleLabel.js';
export { describeStoryExpectation } from './story/storyExpectation.js';
