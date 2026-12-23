import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { hashFile } from '../../../.github/scripts/release/checksums.mjs';
import { releaseInfo } from '../../../.github/scripts/release/version.mjs';
import {
  cliName,
  cliVersion,
  npmPublic,
  publishedIntegrity,
  tarballDir,
  tarballName,
  verifyReleaseArchive,
} from './packages.mjs';

const { version, tag, distTag } = releaseInfo('cli', await cliVersion());
const spec = `${cliName}@${version}`;
const file = path.join(tarballDir, tarballName(version));
// Nx runs custom targets even on --dry-run. Never contact npm in a preview.
const dryRun = process.env.NX_DRY_RUN === 'true';
if (
  !dryRun &&
  (process.env.GITHUB_ACTIONS !== 'true' ||
    process.env.GITHUB_REPOSITORY !== 'evidence-modeling/Evidence' ||
    process.env.GITHUB_REF !== `refs/tags/${tag}` ||
    process.env.CLI_DRY_RUN !== 'false')
)
  throw new Error(
    'Public publishing is only supported in a non-dry-run release workflow on the matching tag.',
  );

await verifyReleaseArchive(
  file,
  await readFile(path.join(tarballDir, 'SHA256SUMS.txt'), 'utf8'),
);
if (dryRun) {
  console.log(
    `[dry-run] Would publish ${spec} from ${file} with tag ${distTag}.`,
  );
} else {
  await publish();
}

async function publish() {
  const integrity = 'sha512-' + (await hashFile(file, 'sha512', 'base64'));
  const existing = await publishedIntegrity(spec);
  if (existing === integrity) return;
  if (existing)
    throw new Error(
      `${spec} is published with different bytes; npm versions are immutable.`,
    );
  const { stderr, stdout } = await npmPublic([
    'publish',
    file,
    '--tag',
    distTag,
    '--access',
    'public',
    '--provenance',
    '--ignore-scripts',
  ]);
  process.stderr.write(stderr);
  process.stdout.write(stdout);
  for (let i = 0; i < 12; i++) {
    const published = await publishedIntegrity(spec);
    if (published === integrity) return;
    if (published) throw new Error(`Unexpected npm integrity for ${spec}.`);
    await sleep(5000);
  }
  throw new Error(`${spec} did not become visible on npm.`);
}
