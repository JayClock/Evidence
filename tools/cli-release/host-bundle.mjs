import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { cp, readFile, writeFile, stat, rm } from 'node:fs/promises';
import path from 'node:path';
import { root, readJson } from './packages.mjs';
const templates = [
  'blank',
  'procurement',
  'service_blueprint',
  'subscription',
].map((id) => 'starter-models/' + id + '.json');
const hash = async (file) =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
export async function buildManifest(dir, version, protocol) {
  const dist = path.join(dir, 'dist');
  for (const file of templates)
    await cp(
      path.join(root, 'apps/desktop/starter-models', path.basename(file)),
      path.join(dist, file),
    );
  const files = {};
  for (const file of ['cli.js', ...templates])
    files[file] = await hash(path.join(dist, file));
  const metadata = { version, protocol, files };
  const buildId = createHash('sha256')
    .update(JSON.stringify(metadata))
    .digest('hex');
  await writeFile(
    path.join(dist, 'host.json'),
    JSON.stringify({ ...metadata, buildId }, null, 2) + '\n',
  );
  return buildId;
}
export async function verifyHost(
  dir,
  platform = process.platform,
  arch = process.arch,
) {
  const dist = path.join(dir, 'dist');
  const { buildId, ...metadata } = await readJson(path.join(dist, 'host.json'));
  if (
    createHash('sha256').update(JSON.stringify(metadata)).digest('hex') !==
    buildId
  )
    throw Error('HOST_MANIFEST_MISMATCH');
  for (const file of ['cli.js', ...templates])
    if ((await hash(path.join(dist, file))) !== metadata.files[file])
      throw Error('HOST_RESOURCE_MISMATCH: ' + file);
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
