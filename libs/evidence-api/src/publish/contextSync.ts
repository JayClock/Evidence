import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
import ajvPackage from 'ajv/package.json' with { type: 'json' };
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  rmdirSync,
} from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import path from 'node:path';
import lockfile from 'proper-lockfile';
import writeFileAtomic from 'write-file-atomic';

import { digestBytes } from '../model/modelIndex.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import type { ContextDeliveryPlan } from './contextPlan.js';
import { outputIdPattern } from '../shared/outputPaths.js';

const contextIdPattern = new RegExp(outputIdPattern.source, 'i');
const staleLockMs = 60_000;

export interface ContextSyncResult {
  directory: string;
  changedFiles: readonly string[];
  synced: number;
  blocked: number;
}

const statOf = (file: string) => lstatSync(file, { throwIfNoEntry: false });

function readRegular(file: string): Buffer | undefined {
  const stat = statOf(file);
  if (!stat) return undefined;
  if (!stat.isFile())
    throw new Error(`DELIVERY_UNSAFE_OUTPUT: ${file} is not a regular file`);
  return readFileSync(file);
}

function checkDirectory(dir: string, create: boolean): void {
  const stat = statOf(dir);
  if (stat) {
    if (!stat.isDirectory())
      throw new Error(`DELIVERY_UNSAFE_OUTPUT: ${dir} is not a directory`);
    return;
  }
  if (create) {
    try {
      mkdirSync(dir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      checkDirectory(dir, false);
    }
  }
}

/** Generated files only. The manifest is the commit marker for each context. */
export function contextDeliveryFiles(
  plan: ContextDeliveryPlan,
  sourceKey?: string,
): ReadonlyMap<string, string> {
  const files = new Map<string, string>();
  for (const { contextId, contract } of plan.contexts) {
    if (!contextIdPattern.test(contextId))
      throw new Error(
        `DELIVERY_UNSAFE_OUTPUT: invalid context path ${contextId}`,
      );
    if (!contract) continue;
    const directory = `contexts/${contextId}`;
    const openapi = canonicalJson(contract);
    const readme = `# ${contract.info.title.replace(/[\r\n]+/g, ' ')}\n\n业务上下文：\`${contextId}\`。此文件由模型自动生成，不代表部署边界或发布授权。\n`;
    files.set(`${directory}/openapi.json`, openapi);
    files.set(`${directory}/README.md`, readme);
    files.set(
      `${directory}/.context-manifest.json`,
      canonicalJson({
        contextId,
        modelId: plan.modelId,
        mode: 'draft',
        releaseAuthorized: false,
        files: {
          'openapi.json': digestBytes(openapi),
          'README.md': digestBytes(readme),
        },
      }),
    );
  }
  const aggregate = canonicalJson(plan.aggregate);
  files.set('openapi.json', aggregate);
  files.set(
    'manifest.json',
    canonicalJson({
      modelId: plan.modelId,
      mode: 'draft',
      runtime: { dependencies: { ajv: ajvPackage.version } },
      outputs: Object.fromEntries(
        [...files].map(([name, content]) => [
          name,
          { sha256: digestBytes(content), bytes: Buffer.byteLength(content) },
        ]),
      ),
    }),
  );
  files.set(
    'delivery-status.json',
    canonicalJson({
      schemaVersion: 1,
      modelId: plan.modelId,
      modelDigest: plan.modelDigest,
      ...(sourceKey === undefined ? {} : { sourceKey }),
      mode: 'draft',
      releaseAuthorized: false,
      aggregateDigest: digestBytes(aggregate),
      contexts: plan.contexts.map(({ contextId, status, issues }) => ({
        contextId,
        status: status === 'ready' ? 'synced' : status,
        issues,
      })),
    }),
  );
  return files;
}

function directoriesTo(dir: string, create: boolean): void {
  const parent = path.dirname(dir);
  if (parent !== dir) directoriesTo(parent, create);
  // On platforms such as macOS /var is a symlink; callers canonicalize trusted ancestors first.
  checkDirectory(dir, create);
}

function filePath(root: string, relative: string, create: boolean): string {
  const file = path.join(root, relative);
  if (path.dirname(file) !== root) {
    checkDirectory(path.join(root, 'contexts'), create);
    checkDirectory(path.dirname(file), create);
  }
  return file;
}

const sourceKeyOf = (out: string, modelSource?: string): string | undefined =>
  modelSource === undefined
    ? undefined
    : path.relative(out, modelSource).split(path.sep).join('/');

function checkOwner(root: string, modelId: string, sourceKey?: string): void {
  const status = readRegular(path.join(root, 'delivery-status.json'));
  if (!status) return;
  const previous = JSON.parse(status.toString('utf8')) as {
    modelId?: string;
    sourceKey?: string;
  } | null;
  if (previous?.modelId !== modelId || previous.sourceKey !== sourceKey)
    throw new Error(
      'DELIVERY_MODEL_MISMATCH: the output belongs to a different model source',
    );
}

// Remove only files owned by this generator. Blocked contexts retain their last valid draft.
function emptyContextFiles(root: string, plan: ContextDeliveryPlan): string[] {
  return plan.contexts
    .filter((context) => context.status === 'empty')
    .flatMap(({ contextId }) => {
      const directory = `contexts/${contextId}`;
      const marker = `${directory}/.context-manifest.json`;
      const manifest = readRegular(filePath(root, marker, false));
      if (!manifest) return [];
      const owner = JSON.parse(manifest.toString('utf8'));
      if (owner.contextId !== contextId || owner.modelId !== plan.modelId)
        throw new Error(`DELIVERY_MODEL_MISMATCH: ${directory}`);
      return [
        `${directory}/openapi.json`,
        `${directory}/README.md`,
        marker,
      ].filter(
        (relative) =>
          readRegular(filePath(root, relative, false)) !== undefined,
      );
    });
}

/** Retire v10 drafts only once a replacement is ready or the context is empty.
 * A foreign, edited or unmarked directory belongs to the workspace owner. */
function legacyDraftFiles(root: string, plan: ContextDeliveryPlan): string[] {
  const base = path.join(root, 'services');
  if (!statOf(base)?.isDirectory()) return [];
  const blocked = new Set(
    plan.contexts
      .filter((context) => context.status === 'blocked')
      .map((context) => context.contextId),
  );
  return readdirSync(base, { withFileTypes: true }).flatMap((entry) => {
    if (!entry.isDirectory() || blocked.has(entry.name)) return [];
    const directory = path.join(base, entry.name);
    const marker = path.join(directory, '.context-manifest.json');
    if (!statOf(marker)?.isFile()) return [];
    let owner;
    try {
      owner = JSON.parse(readFileSync(marker, 'utf8'));
    } catch (error) {
      if (error instanceof SyntaxError) return [];
      throw error;
    }
    if (
      owner?.modelId !== plan.modelId ||
      owner.contextId !== entry.name ||
      owner.mode !== 'draft'
    )
      return [];
    const owned = ['openapi.json', 'README.md']
      .map((name) => path.join(directory, name))
      .filter((file) => statOf(file));
    if (
      !owned.every(
        (file) =>
          statOf(file)?.isFile() &&
          digestBytes(readFileSync(file, 'utf8')) ===
            owner.files?.[path.basename(file)],
      )
    )
      return [];
    return [...owned, marker].map((file) =>
      path.relative(root, file).split(path.sep).join('/'),
    );
  });
}

export function verifyContextDelivery(
  out: string,
  plan: ContextDeliveryPlan,
  modelSource?: string,
): readonly string[] {
  directoriesTo(out, false);
  const sourceKey = sourceKeyOf(out, modelSource);
  checkOwner(out, plan.modelId, sourceKey);
  const stale = [...contextDeliveryFiles(plan, sourceKey)].flatMap(
    ([relative, content]) =>
      readRegular(filePath(out, relative, false))?.equals(Buffer.from(content))
        ? []
        : [relative],
  );
  return [
    ...stale,
    ...emptyContextFiles(out, plan),
    ...legacyDraftFiles(out, plan),
  ];
}

/**
 * Stage every changed file before replacing any. Renames are atomic per file,
 * not across files: replace each manifest after its artifacts, and status last.
 * A later run repairs interrupted output by comparing actual bytes, not markers.
 */
export async function writeContextDelivery(
  out: string,
  plan: ContextDeliveryPlan,
  modelSource?: string,
  {
    selection,
    beforeCommit,
  }: {
    selection?: ApiSelectionDocument;
    beforeCommit?: () => void | Promise<void>;
  } = {},
): Promise<ContextSyncResult> {
  const sourceKey = sourceKeyOf(out, modelSource);
  const files = new Map<string, string>();
  if (selection) files.set('selection.json', canonicalJson(selection));
  for (const [file, content] of contextDeliveryFiles(plan, sourceKey))
    files.set(file, content);
  directoriesTo(out, true);
  const lockfilePath = path.join(out, '.context-sync.lock');
  checkDirectory(lockfilePath, false);
  let compromised: Error | undefined;
  let release: () => Promise<void>;
  try {
    release = await lockfile.lock(out, {
      realpath: false,
      lockfilePath,
      stale: staleLockMs,
      onCompromised: (error) => {
        compromised = error;
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ELOCKED')
      throw new Error(
        'DELIVERY_BUSY: another sync owns this output directory',
        { cause: error },
      );
    throw error;
  }
  const stages = new Map<string, string>();
  const pending: { relative: string; file: string; temp: string }[] = [];
  try {
    checkOwner(out, plan.modelId, sourceKey);
    for (const [relative, content] of files) {
      const file = filePath(out, relative, true);
      const bytes = Buffer.from(content);
      if (readRegular(file)?.equals(bytes)) continue;
      const parent = path.dirname(file);
      let stage = stages.get(parent);
      if (stage === undefined) {
        stage = await mkdtemp(path.join(parent, '.context-stage-'));
        stages.set(parent, stage);
      }
      const temp = path.join(stage, path.basename(file));
      await writeFileAtomic(temp, bytes);
      pending.push({ relative, file, temp });
    }
    await beforeCommit?.();
    if (compromised) throw compromised;
    directoriesTo(out, false);
    checkOwner(out, plan.modelId, sourceKey);
    for (const { relative, temp } of pending) {
      readRegular(filePath(out, relative, false));
      checkDirectory(path.dirname(temp), false);
    }
    const removed = emptyContextFiles(out, plan);
    const legacy = legacyDraftFiles(out, plan);
    for (const relative of removed) rmSync(filePath(out, relative, false));
    const status = pending.find(
      ({ relative }) => relative === 'delivery-status.json',
    );
    for (const entry of pending) {
      if (entry !== status) renameSync(entry.temp, entry.file);
    }
    for (const relative of legacy) rmSync(path.join(out, relative));
    if (legacy.length) {
      const directories = new Set(
        legacy.map((relative) => path.dirname(path.join(out, relative))),
      );
      directories.add(path.join(out, 'services'));
      for (const directory of directories)
        if (!readdirSync(directory).length) rmdirSync(directory);
    }
    if (status) renameSync(status.temp, status.file);
    return {
      directory: out,
      changedFiles: [
        ...removed,
        ...legacy,
        ...pending.map(({ relative }) => relative),
      ],
      synced: plan.contexts.filter(({ status }) => status === 'ready').length,
      blocked: plan.contexts.filter(({ status }) => status === 'blocked')
        .length,
    };
  } finally {
    try {
      for (const stage of stages.values())
        rmSync(stage, { recursive: true, force: true });
    } finally {
      if (!compromised) await release();
    }
  }
}
