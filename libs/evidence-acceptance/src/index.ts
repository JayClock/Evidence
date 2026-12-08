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
export {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
  type WorkspaceModelFingerprint,
  type WorkspacePipelineTools,
} from './pipelines/syncWorkspacePipeline.js';
export {
  compileAcceptanceBaseline,
  renderDeliverables,
} from './pipelines/renderDeliverables.js';
export {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  readWorkspaceDeliverableInputs,
  verifyWorkspaceDeliverables,
  type DeliverableDifference,
  type WorkspaceDeliverablesPlan,
} from './pipelines/syncDeliverables.js';
export {
  isBrunoOutputPath,
  resolveEffectiveWorkspaceConfig,
  type ResolveEffectiveConfigOptions,
} from './pipelines/workspaceConfig.js';
