import { syncManagedDirectory } from '@evidence/model-io';
import path from 'node:path';
import {
  digestBytes,
  prettyCanonicalJson as canonicalJson,
} from '@evidence/schema';
import type { DeliveryPlan } from './deliveryPlan.js';
import {
  assertLocalOpenApiDocument,
  openApiEntry,
} from '../openapi/contractDocument.js';

export interface DeliverySyncResult {
  directory: string;
  changedFiles: readonly string[];
  status: DeliveryPlan['status'];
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
      modelId: plan.modelId,
      modelDigest: plan.modelDigest,
      ...(sourceKey === undefined ? {} : { sourceKey }),
      pendingAssumptions: plan.pendingAssumptions ?? [],
      status: plan.status,
      issues: plan.issues,
    }),
  );
  return files;
}

const sourceKeyOf = (out: string, modelSource?: string): string | undefined =>
  modelSource === undefined
    ? undefined
    : path.relative(out, modelSource).split(path.sep).join('/');

type ReadRegular = (relative: string) => Buffer | undefined;

function checkOwner(
  readRegular: ReadRegular,
  modelId: string,
  sourceKey?: string,
): void {
  const status = readRegular('delivery-status.json');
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

// Remove only files recorded in this model's previous manifest.
function obsoleteFiles(
  readRegular: ReadRegular,
  plan: DeliveryPlan,
  next: ReadonlyMap<string, string>,
): string[] {
  if (plan.status !== 'synced') return [];
  const bytes = readRegular('manifest.json');
  if (!bytes) return [];
  const previous = JSON.parse(bytes.toString('utf8')) as {
    modelId?: string;
    outputs?: Record<string, { sha256?: string }>;
  };
  if (previous.modelId !== plan.modelId)
    throw new Error(
      'DELIVERY_MODEL_MISMATCH: manifest belongs to another model',
    );
  return Object.entries(previous.outputs ?? {}).flatMap(([relative, entry]) => {
    const legacy =
      /^contexts\/[a-z0-9][a-z0-9._-]*\/(?:openapi\.json|README\.md|\.context-manifest\.json)$/i.test(
        relative,
      );
    const oldUnit =
      /^(?:paths|components\/(?:schemas|examples))\/[a-z0-9_.-]+\.json$/i.test(
        relative,
      );
    if (next.has(relative) || (!legacy && !oldUnit)) return [];
    const content = readRegular(relative);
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
    beforeCommit,
  }: {
    beforeCommit?: () => void | Promise<void>;
  } = {},
): Promise<DeliverySyncResult> {
  const sourceKey = sourceKeyOf(out, modelSource);
  const files = new Map<string, string>();
  for (const [file, content] of deliveryFiles(plan, sourceKey))
    files.set(file, content);
  const result = await syncManagedDirectory({
    directory: out,
    files,
    lockName: '.delivery-sync.lock',
    checkOwner: (readRegular) => {
      checkOwner(readRegular, plan.modelId, sourceKey);
      const previous = readRegular(openApiEntry);
      if (plan.status === 'synced' && previous)
        assertLocalOpenApiDocument(JSON.parse(previous.toString('utf8')));
    },
    obsoletePaths: ({ readRegular }) => obsoleteFiles(readRegular, plan, files),
    beforeCommit,
  });
  return { directory: out, ...result, status: plan.status };
}
