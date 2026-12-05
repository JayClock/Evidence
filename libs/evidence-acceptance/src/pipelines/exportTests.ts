import { mkdirSync } from 'node:fs';
import path from 'node:path';
import {
  readModelRoot,
  selectionForModelDirectory,
} from '@evidence-poc/evidence-model-io';
import { writeOutput, type HypermediaFormat } from '@evidence-poc/evidence-api';
import { renderDeliverables } from './renderDeliverables.js';

/** Compile the workspace’s domain stories and publish the generated collection. */
export async function exportAcceptanceTests(options: {
  modelDirectory: string;
  out: string;
  hypermediaFormat?: HypermediaFormat;
}): Promise<{ files: string[]; flowCount: number; stepCount: number }> {
  const parsed = await readModelRoot(options.modelDirectory);
  if (parsed.issues.length > 0)
    throw new Error(
      `FM_INVALID: ${parsed.issues.map((issue) => `${issue.path}: ${issue.message}`).join('\n')}`,
    );
  const { files, flowCount, stepCount } = await renderDeliverables(
    parsed.document,
    {
      openapi: false,
      tests: true,
      bruno: true,
      hypermediaFormat: options.hypermediaFormat,
      selection: selectionForModelDirectory(options.modelDirectory),
    },
  );
  // All validation and rendering precedes the atomic directory replacement.
  mkdirSync(path.dirname(options.out), { recursive: true });
  writeOutput(options.out, files);
  return {
    files: Object.keys(files).sort(),
    flowCount,
    stepCount,
  };
}
