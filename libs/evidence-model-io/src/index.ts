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
  writeDirectorySetAtomically,
  withStagedOutputs,
  writeFileAtomically,
} from './adapters/atomicIo.js';
export {
  readRegularFile,
  syncManagedDirectory,
} from './adapters/managedDirectory.js';

export { modelSourcePaths } from '@evidence/model-core';

export {
  readModelDirectory,
  resolveModelDirectorySnapshot,
  writeModelDirectory,
  commitModelDirectory,
  ModelSourceChangedError,
} from './adapters/diskAdapter.js';

export {
  modelDigestOf,
  readModelFingerprint,
  readModelRoot,
  readModelRootBytes,
  readStableModelRoot,
  type StableModelRoot,
} from './adapters/modelRoot.js';

export {
  modelDirectoryExists,
  createWorkspaceRoot,
  configForModelDirectory,
  openWorkspace,
  findWorkspace,
  initializeWorkspace,
} from './workspace.js';
export {
  workspacePaths,
  WORKSPACE_RELATIVE_PATHS,
  checkWorkspacePath,
  verifyContainedPath,
  readWorkspaceJson,
  readAcceptanceManifestText,
  resolveWorkspaceDirectory,
  entryAt,
  directoryHasEntries,
  readWorkspaceFile,
  writeWorkspaceFile,
} from './workspaceFiles.js';
export {
  verifyDirectoryOutput,
  type DirectoryVerifyResult,
  type VerifyDirectoryOptions,
} from './directoryDiff.js';
export {
  workflowMarker,
  managedWorkflow,
  checkManagedFiles,
  writeManagedFiles,
} from './managedWorkflows.js';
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
export {
  offlineDocumentationFiles,
  offlineDocumentationPage,
  offlineDocumentationPolicy,
  readOfflineDocumentationDigests,
  readPublishedDocumentation,
  type PublishedDocumentationTarget,
} from './publishedDocumentation.js';
