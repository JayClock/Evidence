/**
 * Disk adapters for the FM model source tree.
 *
 * Everything in this package touches `node:fs`, so it is imported by the
 * process-side entry points only (the desktop main process, the sensors, the
 * CLI). The in-memory model itself lives in `@evidence/model-core`
 * and stays usable from the renderer.
 */
export {
  writeDirectoryAtomically,
  writeFileAtomically,
  writeNewExportDirectory,
} from './adapters/atomicIo.js';
export {
  readRegularFile,
  syncManagedDirectory,
} from './adapters/managedDirectory.js';

export { modelSourcePaths } from '@evidence/model-core';

export {
  readModelDirectory,
  writeModelDirectory,
  commitModelDirectory,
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
  WORKSPACE_RELATIVE_PATHS,
  readDeliverySelection,
  parseDeliverySelection,
  selectionForModelDirectory,
  configForModelDirectory,
  type ApiSelectionDocument,
  checkWorkspacePath,
  verifyContainedPath,
  readWorkspaceJson,
  readAcceptanceManifestText,
  openWorkspace,
  findWorkspace,
  initializeWorkspace,
  entryAt,
  readWorkspaceFile,
  removeWorkspaceFile,
  writeWorkspaceFile,
} from './workspace.js';
export {
  resolveWorkspaceDiffTarget,
  type WorkspaceDiffTarget,
} from './workspaceDiffTarget.js';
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
