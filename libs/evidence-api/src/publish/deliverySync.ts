import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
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
import type { DeliveryPlan } from './deliveryPlan.js';
import { isOpenApiUnit } from '../openapi/splitContract.js';
import { outputPathSegments } from '../shared/outputPaths.js';

const staleLockMs = 60_000;

export interface DeliverySyncResult {
  directory: string;
  changedFiles: readonly string[];
  status: DeliveryPlan['status'];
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

function deliveryFiles(
  plan: DeliveryPlan,
  sourceKey?: string,
): ReadonlyMap<string, string> {
  const files = new Map<string, string>();
  if (plan.status === 'synced') {
    for (const { path: file, content } of plan.files) files.set(file, content);
    files.set(
      'manifest.json',
      canonicalJson({
        modelId: plan.modelId,
        mode: 'draft',
        outputs: Object.fromEntries(
          plan.files.map(({ path: file, content }) => [
            file,
            { sha256: digestBytes(content), bytes: Buffer.byteLength(content) },
          ]),
        ),
      }),
    );
  }
  files.set(
    'delivery-status.json',
    canonicalJson({
      schemaVersion: 2,
      modelId: plan.modelId,
      modelDigest: plan.modelDigest,
      ...(sourceKey === undefined ? {} : { sourceKey }),
      mode: 'draft',
      releaseAuthorized: false,
      status: plan.status,
      issues: plan.issues,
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
  const parts = outputPathSegments(relative);
  let directory = root;
  for (const part of parts.slice(0, -1)) {
    directory = path.join(directory, part);
    checkDirectory(directory, create);
  }
  return path.join(directory, parts.at(-1)!);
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

// Remove only files recorded in this model's previous draft manifest.
function obsoleteFiles(
  root: string,
  plan: DeliveryPlan,
  next: ReadonlyMap<string, string>,
): string[] {
  if (plan.status !== 'synced') return [];
  const bytes = readRegular(path.join(root, 'manifest.json'));
  if (!bytes) return [];
  const previous = JSON.parse(bytes.toString('utf8')) as {
    modelId?: string;
    outputs?: Record<string, { sha256?: string }>;
  };
  if (previous.modelId !== plan.modelId)
    throw new Error(
      'DELIVERY_MODEL_MISMATCH: draft manifest belongs to another model',
    );
  return Object.entries(previous.outputs ?? {}).flatMap(([relative, entry]) => {
    const legacy =
      /^contexts\/[a-z0-9][a-z0-9._-]*\/(?:openapi\.json|README\.md|\.context-manifest\.json)$/i.test(
        relative,
      );
    if (next.has(relative) || (!legacy && !isOpenApiUnit(relative))) return [];
    const content = readRegular(filePath(root, relative, false));
    return content && digestBytes(content) === entry?.sha256 ? [relative] : [];
  });
}

/**
 * Stage every changed file before replacing any. Renames are atomic per file,
 * not across files: replace the manifest after its artifacts, and status last.
 * A later run repairs interrupted output by comparing actual bytes, not markers.
 */
export async function writeDelivery(
  out: string,
  plan: DeliveryPlan,
  modelSource?: string,
  {
    selection,
    beforeCommit,
  }: {
    selection?: ApiSelectionDocument;
    beforeCommit?: () => void | Promise<void>;
  } = {},
): Promise<DeliverySyncResult> {
  const sourceKey = sourceKeyOf(out, modelSource);
  const files = new Map<string, string>();
  if (selection) files.set('selection.json', canonicalJson(selection));
  for (const [file, content] of deliveryFiles(plan, sourceKey))
    files.set(file, content);
  directoriesTo(out, true);
  const lockfilePath = path.join(out, '.delivery-sync.lock');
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
        stage = await mkdtemp(path.join(parent, '.delivery-stage-'));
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
    const removed = obsoleteFiles(out, plan, files);
    for (const relative of removed) rmSync(filePath(out, relative, false));
    const directories = new Set<string>();
    for (const relative of removed) {
      for (
        let directory = path.dirname(path.join(out, relative));
        directory !== out;
        directory = path.dirname(directory)
      )
        directories.add(directory);
    }
    for (const directory of [...directories].sort(
      (a, b) => b.length - a.length,
    ))
      if (!readdirSync(directory).length) rmdirSync(directory);
    for (const entry of pending) renameSync(entry.temp, entry.file);
    return {
      directory: out,
      changedFiles: [...removed, ...pending.map(({ relative }) => relative)],
      status: plan.status,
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
