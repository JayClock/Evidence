import { lstatSync, opendirSync, realpathSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { MODEL_MANIFEST_PATH } from '@evidence/model-core';
import type { ZodType } from 'zod';
import { writeFileAtomically } from './adapters/atomicIo.js';

const evidenceDir = '.evidence';
const modelDir = `${evidenceDir}/model`;
const deliveryDir = `${evidenceDir}/delivery`;

/** Portable project-relative paths, also used in generated documents and workflows. */
export const WORKSPACE_RELATIVE_PATHS = {
  evidenceDir,
  modelDir,
  rulesDir: `${modelDir}/rules`,
  readStoriesDir: `${modelDir}/read-stories`,
  domainStoriesDir: `${modelDir}/domain-stories`,
  journeysDir: `${modelDir}/journeys`,
  manifestFile: `${modelDir}/${MODEL_MANIFEST_PATH}`,
  configFile: `${evidenceDir}/config.json`,
  indexFile: `${evidenceDir}/INDEX.md`,
  deliveryDir,
  releaseDir: `${deliveryDir}/release`,
  developmentDir: `${deliveryDir}/development`,
  implementationDir: `${deliveryDir}/implementation`,
  documentationDir: `${deliveryDir}/docs`,
  acceptanceDir: `${evidenceDir}/acceptance`,
  derivedDir: `${evidenceDir}/derived`,
  reportsDir: `${evidenceDir}/reports`,
  storiesDir: `${evidenceDir}/stories`,
  cacheDir: `${evidenceDir}/cache`,
  workflowsDir: '.github/workflows',
} as const;

export const isManagedWorkflow = (name: string): boolean =>
  /^evidence-[a-z0-9][a-z0-9._-]*\.yml$/i.test(name);

export function workspacePaths(rootPath: string) {
  const root = path.resolve(rootPath);
  const relative = WORKSPACE_RELATIVE_PATHS;
  const absolute = (file: string) => path.join(root, file);
  return {
    root,
    evidence: absolute(relative.evidenceDir),
    model: absolute(relative.modelDir),
    readStories: absolute(relative.readStoriesDir),
    domainStories: absolute(relative.domainStoriesDir),
    journeys: absolute(relative.journeysDir),
    delivery: absolute(relative.deliveryDir),
    cache: absolute(relative.cacheDir),
    manifest: absolute(relative.manifestFile),
    config: absolute(relative.configFile),
    index: absolute(relative.indexFile),
    release: absolute(relative.releaseDir),
    documentation: absolute(relative.documentationDir),
    acceptance: absolute(relative.acceptanceDir),
    derived: absolute(relative.derivedDir),
    reports: absolute(relative.reportsDir),
    stories: absolute(relative.storiesDir),
    workflows: absolute(relative.workflowsDir),
  };
}

export const entryAt = (file: string) =>
  lstatSync(file, { throwIfNoEntry: false });

export function directoryHasEntries(directory: string): boolean {
  const entries = opendirSync(directory);
  try {
    return entries.readSync() !== null;
  } finally {
    entries.closeSync();
  }
}

/** Require real directories and regular files below the selected root. Missing
 * entries are allowed for writes; callers requiring an input check for it. */
export function checkWorkspacePath(
  root: string,
  target: string,
  kind: 'file' | 'directory',
): void {
  const { evidence, workflows } = workspacePaths(root);
  const rootFile = path.relative(root, target);
  const agentEntry =
    kind === 'file' && (rootFile === 'AGENTS.md' || rootFile === 'CLAUDE.md');
  const workflow = path.relative(workflows, target);
  const relative = path.relative(evidence, target);
  const managed = !workflow
    ? kind === 'directory'
    : kind === 'file' && isManagedWorkflow(workflow);
  if (
    !managed &&
    !agentEntry &&
    (path.isAbsolute(relative) ||
      relative === '..' ||
      relative.startsWith(`..${path.sep}`))
  )
    throw new Error(
      'WORKSPACE_UNSAFE_PATH: expected .evidence, a managed GitHub workflow or a root agent entry file',
    );
  checkContainedPath(root, target, kind, true);
}

function checkContainedPath(
  root: string,
  target: string,
  kind: 'file' | 'directory',
  allowMissing: boolean,
): void {
  const relative = path.relative(root, target);
  if (path.isAbsolute(relative) || relative.split(path.sep)[0] === '..')
    throw new Error(`WORKSPACE_UNSAFE_PATH: ${target} is outside ${root}`);
  // Reject non-normalized parent segments before a caller opens the original path.
  if (target.split(path.sep === '\\' ? /[\\/]/ : '/').includes('..'))
    throw new Error(
      `WORKSPACE_UNSAFE_PATH: ${target} contains parent traversal`,
    );
  const segments = relative ? ['', ...relative.split(path.sep)] : [''];
  let cursor = path.resolve(root);
  for (const [i, segment] of segments.entries()) {
    cursor = path.join(cursor, segment);
    const stat = entryAt(cursor);
    const expected = i === segments.length - 1 ? kind : 'directory';
    if (!stat && allowMissing) return;
    if (!(expected === 'file' ? stat?.isFile() : stat?.isDirectory()))
      throw new Error(
        `WORKSPACE_UNSAFE_PATH: ${cursor} must be a regular ${expected} (not a symlink)`,
      );
  }
}

/** Verify an existing entry and each component down from its trusted root. */
export function verifyContainedPath(
  root: string,
  target: string,
  kind: 'file' | 'directory',
): void {
  checkContainedPath(root, target, kind, false);
}

/** Resolve an existing directory before checking paths below it. */
export function resolveWorkspaceDirectory(rootPath: string): string {
  const root = realpathSync(rootPath);
  if (!entryAt(root)?.isDirectory())
    throw new Error(`WORKSPACE_NOT_DIRECTORY: ${rootPath}`);
  return root;
}

export function readWorkspaceFile(
  root: string,
  file: string,
): Buffer | undefined {
  checkWorkspacePath(root, file, 'file');
  try {
    return readFileSync(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export function readWorkspaceJson(root: string, file: string): unknown;
export function readWorkspaceJson<T>(
  root: string,
  file: string,
  schema: ZodType<T>,
): T | undefined;
export function readWorkspaceJson(
  root: string,
  file: string,
  schema?: ZodType,
): unknown {
  const bytes = readWorkspaceFile(root, file);
  if (!bytes) return undefined;
  const value: unknown = JSON.parse(bytes.toString('utf8'));
  return schema ? schema.parse(value) : value;
}

/** Read only the named manifest, without following directory or file symlinks. */
export function readAcceptanceManifestText(
  directory: string,
  manifestName: string,
): string {
  const file = path.resolve(directory, manifestName);
  verifyContainedPath(directory, file, 'file');
  return readFileSync(file, 'utf8');
}

/** Replace a single project artifact atomically, leaving equal bytes alone. */
export async function writeWorkspaceFile(
  root: string,
  file: string,
  content: string | Buffer,
) {
  checkWorkspacePath(root, file, 'file');
  const bytes = typeof content === 'string' ? Buffer.from(content) : content;
  if (entryAt(file) && readFileSync(file).equals(bytes)) return;
  await writeFileAtomically(file, bytes, {
    beforeRename: () => checkWorkspacePath(root, file, 'file'),
  });
}
