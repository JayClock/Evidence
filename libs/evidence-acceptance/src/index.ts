// compiler
export * from './projection.js';

// suite

// renderers
export { renderGithubWorkflows } from './renderers/githubWorkflows.js';

// runner
export { runAcceptanceSuite, validateAsOf } from './runner/index.js';

// diff
export {
  compareContracts,
  compareOpenApiContracts,
  type ContractComparison,
} from './diff/compareContracts.js';
export { OasdiffRunner, type OasdiffChange } from './diff/oasdiffRunner.js';

// pipelines
export { scaffoldWorkspace } from './pipelines/scaffoldWorkspace.js';
export {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
  type WorkspaceModelFingerprint,
  type WorkspacePipelineTools,
} from './pipelines/syncWorkspacePipeline.js';
export {
  compileWorkspaceAcceptanceBaseline,
  renderDeliverables,
} from './pipelines/renderDeliverables.js';
export {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
  type DeliverableDifference,
  type WorkspaceDeliverablesPlan,
} from './pipelines/syncDeliverables.js';
export {
  isBrunoOutputPath,
  readWorkspaceDeliverableInputs,
  resolveEffectiveWorkspaceConfig,
  type ResolveEffectiveConfigOptions,
} from './pipelines/workspaceConfig.js';
