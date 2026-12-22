import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { cp, readFile, writeFile, stat, rm } from 'node:fs/promises';
import path from 'node:path';
import scalarAssets from '../../libs/evidence-delivery-pipeline/src/scalarAssets.json' with { type: 'json' };
import inventory from '../../apps/desktop/delivery-resources.json' with { type: 'json' };
import { root, readJson } from './packages.mjs';
const templates = [
  'blank',
  'procurement',
  'service_blueprint',
  'subscription',
].map((id) => `dist/starter-models/${id}.json`);
// The npm package's dist/browser/standalone.js and LICENSE ship beside dist/.
const scalarDigests = new Map(
  Object.entries(scalarAssets.files).map(([name, digest]) => [
    `scalar/${name}`,
    digest,
  ]),
);
const { workflowFiles, schemaFiles } = inventory;
export { workflowFiles };
const deliveryResources = new Map([
  ...[
    ...scalarDigests.keys(),
    ...workflowFiles,
    ...inventory.developmentFiles,
  ].map((file) => [file, `libs/evidence-delivery-pipeline/${file}`]),
  ...Object.entries(schemaFiles).flatMap(([owner, files]) =>
    files.map((file) => [`schemas/${file}`, `libs/${owner}/schemas/${file}`]),
  ),
]);
export const deliveryFiles = [...deliveryResources.keys()];
export const hostFiles = ['dist/cli.js', ...templates, ...deliveryFiles];

async function resourceDigest(dir, file) {
  const digest = createHash('sha256')
    .update(await readFile(path.join(dir, file)))
    .digest('hex');
  const pinned = scalarDigests.get(file);
  if (pinned !== undefined && digest !== pinned)
    throw Error('HOST_RESOURCE_MISMATCH: ' + file);
  return digest;
}

export async function buildManifest(dir, version, protocol) {
  for (const file of templates)
    await cp(
      path.join(root, 'apps/desktop/starter-models', path.basename(file)),
      path.join(dir, file),
    );
  for (const [file, source] of deliveryResources)
    await cp(path.join(root, source), path.join(dir, file));
  const files = {};
  for (const file of hostFiles) files[file] = await resourceDigest(dir, file);
  const metadata = { version, protocol, files };
  const buildId = createHash('sha256')
    .update(JSON.stringify(metadata))
    .digest('hex');
  await writeFile(
    path.join(dir, 'dist/host.json'),
    JSON.stringify({ ...metadata, buildId }, null, 2) + '\n',
  );
  return buildId;
}
export async function verifyHostResources(dir) {
  const { buildId, ...metadata } = await readJson(
    path.join(dir, 'dist/host.json'),
  );
  if (
    createHash('sha256').update(JSON.stringify(metadata)).digest('hex') !==
    buildId
  )
    throw Error('HOST_MANIFEST_MISMATCH');
  for (const file of hostFiles)
    if ((await resourceDigest(dir, file)) !== metadata.files[file])
      throw Error('HOST_RESOURCE_MISMATCH: ' + file);
  return buildId;
}

export async function verifyHost(
  dir,
  platform = process.platform,
  arch = process.arch,
) {
  const buildId = await verifyHostResources(dir);
  const deployment = await readJson(path.join(dir, 'deployment.json'));
  if (
    deployment.platform !== platform ||
    deployment.arch !== arch ||
    deployment.buildId !== buildId
  )
    throw Error('HOST_PLATFORM_MISMATCH');
  return buildId;
}
// The workspace uses a hoisted linker. Mirror the resolved runtime closure,
// preserving nested versions without copying workspace links or development tools.
export async function deployHost(source, target) {
  const modules = path.join(root, 'node_modules');
  const seen = new Set();
  const pkg = await readJson(path.join(source, 'package.json'));
  await rm(target, { recursive: true, force: true });
  await cp(source, target, { recursive: true });
  async function visit(name, owner, optional) {
    const lookup =
      createRequire(path.join(owner, 'package.json')).resolve.paths(
        name + '/package.json',
      ) ?? [];
    for (const parent of lookup) {
      const dir = path.join(parent, name);
      const rel = path.relative(modules, dir);
      if (rel.startsWith('..') || path.isAbsolute(rel)) continue;
      let item;
      try {
        item = await readJson(path.join(dir, 'package.json'));
      } catch (error) {
        if (error.code === 'ENOENT') continue;
        throw error;
      }
      if (seen.has(rel)) return;
      seen.add(rel);
      if (name.startsWith('@evidence/') || !(await stat(dir)).isDirectory())
        throw Error('Invalid external package ' + name);
      await cp(dir, path.join(target, 'node_modules', rel), {
        recursive: true,
        filter: (file) =>
          path.basename(file) !== 'node_modules' &&
          !/^\.env(?:\.|$)/.test(path.basename(file)),
      });
      for (const key of Object.keys({
        ...item.dependencies,
        ...item.optionalDependencies,
        ...item.peerDependencies,
      })) {
        await visit(
          key,
          dir,
          !!item.optionalDependencies?.[key] ||
            !!item.peerDependenciesMeta?.[key]?.optional,
        );
      }
      return;
    }
    if (!optional)
      throw Error('Missing runtime dependency ' + name + ' from ' + owner);
  }
  for (const key of Object.keys(pkg.dependencies))
    await visit(key, root, false);
  const { buildId } = await readJson(path.join(target, 'dist', 'host.json'));
  await writeFile(
    path.join(target, 'deployment.json'),
    JSON.stringify({
      platform: process.platform,
      arch: process.arch,
      buildId,
      packages: [...seen].sort(),
    }),
  );
  return verifyHost(target);
}
