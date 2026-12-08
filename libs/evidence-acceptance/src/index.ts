// compiler
export * from './projection.js';

// suite
export { readAcceptanceSuite } from './suite/io.js';
export { suiteManifest } from './suite/schema.js';

// renderers
export { renderGithubWorkflows } from './renderers/githubWorkflows.js';
export { renderAcceptanceSuite } from './renderers/suiteRenderer.js';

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
