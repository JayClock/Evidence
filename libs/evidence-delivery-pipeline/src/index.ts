export type { RemovalDecision } from '@evidence/api';
export { scaffoldWorkspace } from './scaffoldWorkspace.js';
export { rebuildMarkdown } from './publishedMarkdown.js';
export { readDevelopmentSummary, startWorkspaceMock } from './development.js';
export {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
  type WorkspaceDeliverySync,
  type WorkspaceModelFingerprint,
  type WorkspacePipelineTools,
} from './syncWorkspacePipeline.js';
export {
  compileWorkspaceStoryContext,
  renderDeliverables,
  projectDeliverables,
  projectWorkspaceImplementation,
  queryWorkspaceImplementation,
} from './renderDeliverables.js';
export {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
  verifyWorkspaceImplementation,
  type DeliverableDifference,
  type WorkspaceDeliverablesPlan,
} from './syncDeliverables.js';
export {
  readWorkspaceDeliverableInputs,
  resolveEffectiveWorkspaceConfig,
  type ResolveEffectiveConfigOptions,
} from './workspaceConfig.js';
export {
  createScalarDocumentationProjector,
  type DocumentationProjector,
} from './documentationProjector.js';
export { githubActionsProjector } from './githubActionsProjector.js';
export {
  renderWorkspaceIndex,
  renderAgentsEntryBlock,
} from './workspaceIndex.js';
export { renderStoryText } from './storyReporter.js';
export { projectStoryReports, renderStoryReports } from './storyReferences.js';

export { synthesizeReadStories } from '@evidence/api';
