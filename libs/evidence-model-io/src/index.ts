/**
 * Disk adapters for the FM model source tree.
 *
 * Everything in this package touches `node:fs`, so it is imported by the
 * process-side entry points only (the desktop main process, the sensors, the
 * CLI). The in-memory model itself lives in `@evidence-poc/evidence-model-core`
 * and stays usable from the renderer.
 */
export {
  digestBytes,
  writeDirectoryAtomically,
  writeFileAtomically,
} from './adapters/atomicIo.js';
export {
  readRegularFile,
  syncManagedDirectory,
} from './adapters/managedDirectory.js';
export { outputPathSegments } from './adapters/outputPaths.js';

export { modelSourcePaths } from '@evidence-poc/evidence-model-core';

export {
  readModelDirectory,
  writeModelDirectory,
  ModelSourceChangedError,
} from './adapters/diskAdapter.js';

export {
  modelDigestOf,
  readModelRoot,
  readModelRootBytes,
  readStableModelRoot,
  type StableModelRoot,
} from './adapters/modelRoot.js';

export {
  workspacePaths,
  readDeliverySelection,
  parseDeliverySelection,
  selectionForModelDirectory,
  type ApiSelectionDocument,
  checkWorkspacePath,
  openWorkspace,
  findWorkspace,
  initializeWorkspace,
  entryAt,
  readWorkspaceFile,
  removeWorkspaceFile,
  writeWorkspaceFile,
} from './workspace.js';
export {
  verifyDirectoryOutput,
  type DirectoryVerifyResult,
  type VerifyDirectoryOptions,
} from './directoryDiff.js';
export {
  workflowMarker,
  checkManagedFiles,
  writeManagedFiles,
} from './managedWorkflows.js';
export {
  mergeManagedSection,
  verifyManagedSection,
} from './managedSections.js';
export {
  DEFAULT_WORKSPACE_CONFIG,
  WORKSPACE_ACCEPTANCE_LIMITS,
  parseWorkspaceConfig,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  writeWorkspaceConfig,
  type ResolvedWorkspaceConfig,
  type WorkspaceConfig,
  type WorkspaceDeliveryConfig,
  type WorkspaceAcceptanceConfig,
} from './workspaceConfig.js';

export { watchModelSource, type ModelWatcher } from './watchModelSource.js';
