// compiler
export * from './projection.js';

// suite
export { readAcceptanceSuite } from './suite/io.js';

// renderers
export { renderBruno } from './renderers/bruno/brunoRenderer.js';
export { renderGithubWorkflows } from './renderers/githubWorkflows.js';
export { renderAcceptanceSuite } from './renderers/suiteRenderer.js';

// runner
export {
  createDriftInspector,
  inspectPayloadDrift,
  type DriftIssue,
  type DriftReport,
} from './runner/driftInspector.js';
export { runAcceptanceSuite, validateAsOf } from './runner/index.js';

// diff
export {
  compareContracts,
  compareOpenApiContracts,
  type ContractComparison,
} from './diff/compareContracts.js';
export {
  OasdiffRunner,
  OasdiffError,
  OASDIFF_VERSION,
  type OasdiffChange,
  type OasdiffComparison,
  type OasdiffOptions,
} from './diff/oasdiffRunner.js';
export {
  runDiff,
  type DiffCliOptions,
  type CliResult,
} from './diff/diffCommand.js';

// pipelines
export { exportAcceptanceTests } from './pipelines/exportTests.js';
export {
  compileAcceptanceBaseline,
  renderDeliverables,
} from './pipelines/renderDeliverables.js';
