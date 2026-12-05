import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { SuiteProjection } from '../compiler/types.js';
import { parseSuite, suiteManifest } from './schema.js';

/** Load the executable manifest independently of any optional debugging files. */
export async function readAcceptanceSuite(
  directory: string,
): Promise<SuiteProjection> {
  try {
    if (!(await lstat(directory)).isDirectory())
      throw new Error('Expected a generated acceptance suite directory');
    const file = path.join(directory, suiteManifest);
    if (!(await lstat(file)).isFile())
      throw new Error(`Expected a regular ${suiteManifest} file`);
    return parseSuite(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(
      `Invalid generated acceptance suite: ${directory}. Run evidence export --tests. ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
