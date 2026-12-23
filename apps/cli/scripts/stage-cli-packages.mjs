import {
  buildManifest,
  deployHost,
  deliveryFiles,
  hostFiles,
} from './host-bundle.mjs';
import { createRequire, isBuiltin } from 'node:module';
import {
  chmod,
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';
import { VERSION } from '@evidence/protocol';
import { checksumLine } from '../../../.github/scripts/release/checksums.mjs';
import { releaseInfo } from '../../../.github/scripts/release/version.mjs';
import {
  cliName,
  cliVersion,
  npm,
  readJson,
  root,
  stageDir as npmStage,
  tarballDir,
  tarballName,
} from './packages.mjs';

const host = process.argv.includes('--host');
const stageDir = host ? path.join(root, 'dist/cli-stage') : npmStage;
const version = await cliVersion();
releaseInfo('cli', version);
const cliDir = path.join(stageDir, 'cli');
const dist = path.join(cliDir, 'dist');
const repo = 'https://github.com/evidence-modeling/Evidence';
const manifest = {
  version,
  license: 'MIT',
  engines: { node: '>=22.22.2' },
  repository: { type: 'git', url: `git+${repo}.git` },
  homepage: `${repo}#readme`,
  bugs: { url: `${repo}/issues` },
  publishConfig: { access: 'public' },
  name: cliName,
  hostBundle: true,
  description: 'Model-driven contracts and black-box HTTP acceptance',
  type: 'module',
  bin: { evidence: './dist/cli.js' },
  files: ['dist/', ...deliveryFiles],
  dependencies: await runtimeDependencies(),
};
const prismManifest = '@stoplight/prism-http/package.json';
const { dependencies: prismDependencies } = await readJson(
  createRequire(import.meta.url).resolve(prismManifest),
);
await rm(stageDir, { recursive: true, force: true });
if (!host) await mkdir(tarballDir, { recursive: true });
const { metafile } = await build({
  absWorkingDir: root,
  entryPoints: ['apps/cli/src/cli.ts'],
  outdir: dist,
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  conditions: ['@evidence/source'],
  banner: {
    js: `import { createRequire as createRuntimeRequire } from 'node:module';
const require = createRuntimeRequire(createRuntimeRequire(import.meta.url).resolve(${JSON.stringify(prismManifest)}));`,
  },
  metafile: true,
  plugins: [
    {
      name: 'lazy-conf',
      setup(builder) {
        // A static import in a single-file bundle initializes conf's signal
        // handlers even for export --watch, interrupting its graceful stop.
        builder.onResolve({ filter: /^conf$/ }, () => ({
          path: 'conf',
          namespace: 'lazy-conf',
        }));
        builder.onLoad({ filter: /.*/, namespace: 'lazy-conf' }, () => ({
          contents: `import { createRequire } from 'node:module';
const requireConfig = createRequire(import.meta.url);
export default function Conf(options) {
  const { default: Config } = requireConfig('conf');
  return new Config(options);
}`,
        }));
      },
    },
    {
      name: 'external-npm-packages',
      setup(builder) {
        builder.onResolve({ filter: /^[\w@]/ }, ({ path: specifier, kind }) => {
          // npm receives upstream Prism. Embed the patched validator's own
          // modules and load its dependencies from the installed Prism tree.
          if (specifier === '@stoplight/prism-http/dist/validator/index.js')
            return;
          if (kind !== 'entry-point' && !specifier.startsWith('@evidence/'))
            return { path: specifier, external: true };
        });
      },
    },
  ],
});
for (const input of Object.keys(metafile.inputs)) {
  if (/^(?:apps|libs)[/]desktop[/]|^libs[/]evidence-evals[/]/.test(input))
    throw Error('Unexpected CLI input ' + input);
}
for (const output of Object.values(metafile.outputs)) {
  for (const reference of output.imports.filter(({ external }) => external)) {
    const name = packageName(reference.path);
    if (['electron', 'react', 'react-dom'].includes(name))
      throw Error('Unexpected desktop dependency in CLI: ' + name);
    if (
      !isBuiltin(reference.path) &&
      !Object.hasOwn(manifest.dependencies, name) &&
      !(
        reference.kind === 'require-call' &&
        Object.hasOwn(prismDependencies, name)
      )
    )
      throw new Error(`Unexpected external import: ${reference.path}`);
  }
}
const bin = path.join(dist, 'cli.js');
const source = await readFile(bin, 'utf8');
if (!source.startsWith('#!/usr/bin/env node\n') || source.includes('\r'))
  throw new Error('dist/cli.js must have a Node shebang and LF line endings.');
await chmod(bin, 0o755);
if (process.platform !== 'win32' && ((await stat(bin)).mode & 0o777) !== 0o755)
  throw new Error('dist/cli.js must have mode 0755.');
await copyFile(path.join(root, 'LICENSE'), path.join(cliDir, 'LICENSE'));
await copyFile(
  path.join(root, 'apps/cli/README.md'),
  path.join(cliDir, 'README.md'),
);
await writeFile(
  path.join(cliDir, 'package.json'),
  JSON.stringify(manifest, null, 2) + '\n',
);

await buildManifest(cliDir, version, VERSION);
if (host) {
  const buildId = await deployHost(cliDir, path.join(root, 'dist/cli-host'));
  console.log('CLI host ' + buildId);
} else {
  const { stdout } = await npm(
    ['pack', '--json', '--ignore-scripts', '--pack-destination', tarballDir],
    { cwd: cliDir },
  );
  const [result] = JSON.parse(stdout);
  const filename = tarballName(version);
  const files = [
    'package.json',
    'README.md',
    'LICENSE',
    'dist/host.json',
    ...hostFiles,
  ];
  if (
    result.filename !== filename ||
    result.files
      .map(({ path }) => path)
      .sort()
      .join('\n') !== files.sort().join('\n')
  )
    throw new Error(`Unexpected contents in ${result.filename}.`);
  await writeFile(
    path.join(tarballDir, 'SHA256SUMS.txt'),
    await checksumLine(path.join(tarballDir, filename)),
  );
  console.log(filename);
}
function packageName(specifier) {
  return specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');
}

async function runtimeDependencies() {
  const libs = path.join(root, 'libs');
  const manifests = new Map();
  for (const entry of await readdir(libs, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith('evidence-')) continue;
    try {
      const pkg = await readJson(path.join(libs, entry.name, 'package.json'));
      manifests.set(pkg.name, pkg);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const external = new Map();
  const seen = new Set();
  function visit(pkg) {
    if (seen.has(pkg.name)) return;
    seen.add(pkg.name);
    for (const [name, range] of Object.entries(pkg.dependencies ?? {})) {
      if (name === 'tslib') continue; // esbuild emits its own helpers
      if (name.startsWith('@evidence/')) {
        if (!manifests.has(name) || !range.startsWith('workspace:'))
          throw new Error(
            `Expected a workspace dependency: ${pkg.name} → ${name}`,
          );
        visit(manifests.get(name));
      } else {
        const existing = external.get(name);
        if (existing && existing.range !== range)
          throw new Error(
            `Conflicting ${name} ranges: ${existing.owner} (${existing.range}), ${pkg.name} (${range}).`,
          );
        external.set(name, { range, owner: pkg.name });
      }
    }
  }
  visit(await readJson(path.join(root, 'apps/cli/package.json')));
  return Object.fromEntries(
    [...external.keys()].sort().map((name) => [name, external.get(name).range]),
  );
}
