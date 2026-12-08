import { readAcceptanceManifestText } from '@evidence-poc/evidence-model-io';
import type { SuiteProjection } from '@evidence-poc/evidence-acceptance-compiler';
import { parseSuite, suiteManifest } from './schema.js';

/** Load the executable manifest independently of any optional debugging files. */
export async function readAcceptanceSuite(
  directory: string,
): Promise<SuiteProjection> {
  try {
    return parseSuite(readAcceptanceManifestText(directory, suiteManifest));
  } catch (error) {
    throw new Error(
      `Invalid generated acceptance suite: ${directory}. Run evidence export --tests. ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
