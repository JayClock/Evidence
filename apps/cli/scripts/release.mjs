import { appendFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  cliName,
  cliVersion,
  execute,
  hashFile,
  npm,
  publicRegistry,
  releaseTag,
  root,
  tarballDir,
  tarballName,
  verifyReleaseArchive,
} from './packages.mjs';

const npmPublic = (args) =>
  npm([...args, '--registry', publicRegistry, '--fetch-retries=1'], {
    cwd: root,
    timeout: 90_000,
    maxBuffer: 4 * 1024 * 1024,
  });
const git = (...args) => execute('git', args, { cwd: root, timeout: 30_000 });
const [command, argument] = process.argv.slice(2);
const version = await cliVersion();
const { tag, distTag } = releaseTag(version);

switch (command) {
  case 'verify': {
    const dryRun = process.env.CLI_DRY_RUN === 'true';
    if (!dryRun && process.env.GITHUB_REF !== `refs/tags/${tag}`)
      throw new Error(
        `Publishing requires the tag ${tag}, matching apps/cli/package.json.`,
      );
    if (!dryRun) await notesFor(version);
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `tag=${tag}\nprerelease=${distTag === 'next'}\n`,
    );
    break;
  }
  case 'preflight': {
    const candidate = argument ?? version;
    const planned = releaseTag(candidate);
    if ((await git('status', '--porcelain')).stdout.trim())
      throw new Error('Use a clean working tree for CLI release preflight.');
    if ((await git('tag', '--list', planned.tag)).stdout.trim())
      throw new Error(`${planned.tag} already exists locally.`);
    try {
      await git(
        'ls-remote',
        '--exit-code',
        '--tags',
        'origin',
        `refs/tags/${planned.tag}`,
      );
      throw new Error(`${planned.tag} already exists on origin.`);
    } catch (error) {
      if (error.code !== 2) throw error; // git ls-remote: no matching ref
    }
    const { stdout } = await npmPublic(['whoami']);
    const user = stdout.trim();
    const org = cliName.split('/')[0].slice(1);
    const members = JSON.parse(
      (await npmPublic(['org', 'ls', org, '--json'])).stdout,
    );
    if (!['owner', 'admin', 'developer'].includes(members[user]))
      throw new Error(
        `${user} is not a publishing member of npm scope @${org}.`,
      );
    const access = JSON.parse(
      (await npmPublic(['access', 'list', 'packages', user, '--json'])).stdout,
    );
    if ((await lookup(cliName, 'versions')) && access[cliName] !== 'read-write')
      throw new Error(`${user} does not have write access to ${cliName}.`);
    const spec = `${cliName}@${candidate}`;
    if (await lookup(spec, 'version'))
      throw new Error(`${spec} is already published.`);
    console.log(`Tag and registry preflight passed for ${planned.tag}.`);
    break;
  }
  case 'publish': {
    // Nx executes custom publish targets even during a dry run.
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
    const file = path.join(tarballDir, tarballName(version));
    await verifyReleaseArchive(
      file,
      await readFile(path.join(tarballDir, 'SHA256SUMS.txt'), 'utf8'),
    );
    const spec = `${cliName}@${version}`;
    if (dryRun) {
      console.log(
        `[dry-run] Would publish ${spec} from ${file} with tag ${distTag}.`,
      );
      break;
    }
    const integrity = 'sha512-' + (await hashFile(file, 'sha512', 'base64'));
    const existing = await lookup(spec);
    if (existing) {
      if (existing !== integrity)
        throw new Error(
          `${spec} is published with different bytes; npm versions are immutable.`,
        );
      break;
    }
    await publish(file, spec, integrity);
    break;
  }
  case 'notes':
    if (!argument) throw new Error('Supply a path for the release notes.');
    await writeFile(argument, await notesFor(version));
    break;
  default:
    throw new Error(
      'Usage: release.mjs verify | preflight [version] | publish | notes <file>',
    );
}

async function lookup(spec, field = 'dist.integrity') {
  try {
    const { stdout } = await npmPublic([
      'view',
      spec,
      field,
      '--json',
      '--prefer-online',
    ]);
    return stdout.trim() ? JSON.parse(stdout) : undefined;
  } catch (error) {
    if (/\bE404\b/.test(error.stderr ?? '')) return undefined;
    throw error;
  }
}

async function publish(file, spec, integrity) {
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
    const published = await lookup(spec);
    if (published === integrity) return;
    if (published) throw new Error(`Unexpected npm integrity for ${spec}.`);
    await sleep(5000);
  }
  throw new Error(`${spec} did not become visible on npm.`);
}

async function notesFor(version) {
  const changelog = await readFile(
    path.join(root, 'apps/cli/CHANGELOG.md'),
    'utf8',
  );
  const sections = changelog.split(/^## \s*/m).slice(1);
  const notes = sections.find((section) => {
    const heading = section.split('\n', 1)[0].trim();
    const token = heading.startsWith('[')
      ? heading.slice(1, heading.indexOf(']'))
      : heading.split(/\s/)[0];
    return [version, `v${version}`, `cli-v${version}`].includes(token);
  });
  if (!notes)
    throw new Error(`apps/cli/CHANGELOG.md is missing the ${version} section.`);
  return notes.slice(notes.indexOf('\n') + 1).trim() + '\n';
}
