import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execute = promisify(execFile);

export const ARCHITECTURE_DIR = 'docs/architecture';
export const SNAPSHOT_PATH = `${ARCHITECTURE_DIR}/c4-snapshot.json`;
export const I18N_ZH_PATH = `${ARCHITECTURE_DIR}/i18n.zh-CN.json`;
export const DIAGRAMS_DIR = 'apps/docs/public/diagrams/c4';

export function sha256Bytes(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Hash the model and the renderer so the offline check also spots tooling drift. */
export function computeSourceDigests(rootDir) {
  const archDir = path.join(rootDir, ARCHITECTURE_DIR);
  const entries = readdirSync(archDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        (entry.name.endsWith('.c4') ||
          entry.name.endsWith('.likec4') ||
          entry.name === 'likec4.config.json' ||
          entry.name === 'i18n.zh-CN.json'),
    )
    .map((entry) => entry.name)
    .sort();

  const digests = {};
  for (const name of entries) {
    digests[name] = sha256Bytes(readFileSync(path.join(archDir, name)));
  }
  for (const file of [
    'tools/architecture/render-c4-svg.mjs',
    'tools/architecture/sync-architecture.mjs',
  ]) {
    digests[file] = sha256Bytes(readFileSync(path.join(rootDir, file)));
  }
  return digests;
}

// Only product projects belong in the architecture model, not Nx tool targets.
function productProjects(nxGraph) {
  return Object.entries(nxGraph.graph.nodes).filter(([, { data }]) =>
    /^(apps|libs)\//.test(data.root),
  );
}

/** Nx's exported graph omits npm nodes; inventory direct package dependencies at its project roots. */
export function collectExternalDependencies(rootDir, nxGraph) {
  const inventory = {};
  for (const [name, node] of productProjects(nxGraph).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const manifest = path.join(rootDir, node.data.root, 'package.json');
    if (!existsSync(manifest)) continue;
    const raw = JSON.parse(readFileSync(manifest, 'utf8'));
    for (const section of [
      'dependencies',
      'devDependencies',
      'peerDependencies',
      'optionalDependencies',
    ]) {
      const entries = Object.entries(raw[section] ?? {}).filter(
        ([, version]) => !String(version).startsWith('workspace:'),
      );
      if (!entries.length) continue;
      inventory[name] ??= {};
      inventory[name][section] = Object.fromEntries(
        entries.sort(([a], [b]) => a.localeCompare(b)),
      );
    }
  }
  return inventory;
}

function parseTagMap(tags) {
  const parsed = { layer: null, platform: null, scope: null, surface: null };
  for (const tag of tags) {
    if (tag.startsWith('layer:')) parsed.layer = tag.slice('layer:'.length);
    if (tag.startsWith('platform:'))
      parsed.platform = tag.slice('platform:'.length);
    if (tag.startsWith('scope:')) parsed.scope = tag.slice('scope:'.length);
    if (tag.startsWith('surface:'))
      parsed.surface = tag.slice('surface:'.length);
  }
  return parsed;
}

/**
 * Evaluate architectural drift between Nx project graph/tags, LikeC4 snapshot,
 * zh-CN localization coverage, and rendered bilingual SVGs.
 */
export function evaluateArchitectureDrift({
  nxGraph,
  snapshot,
  sourceDigests,
  svgDigests,
  i18nZh,
  externalDependencies = {},
}) {
  const errors = [];
  const expectedExternal = snapshot.externalDependencies ?? {};
  for (const project of new Set([
    ...Object.keys(expectedExternal),
    ...Object.keys(externalDependencies),
  ])) {
    if (
      JSON.stringify(expectedExternal[project]) !==
      JSON.stringify(externalDependencies[project])
    )
      errors.push(
        `External dependency inventory drift for "${project}". Run "pnpm exec nx sync".`,
      );
  }

  // 1. Verify .c4, config, and i18n sources match snapshot
  const expectedSources = snapshot.sourceDigests || {};
  const actualSourceKeys = Object.keys(sourceDigests).sort();
  const expectedSourceKeys = Object.keys(expectedSources).sort();
  if (JSON.stringify(actualSourceKeys) !== JSON.stringify(expectedSourceKeys)) {
    errors.push(
      `LikeC4 source files changed (${expectedSourceKeys.join(', ')} -> ${actualSourceKeys.join(', ')}). Run "pnpm exec nx sync".`,
    );
  } else {
    for (const file of actualSourceKeys) {
      if (sourceDigests[file] !== expectedSources[file]) {
        errors.push(
          `LikeC4 source "${file}" was modified without regenerating snapshot/SVGs. Run "pnpm exec nx sync".`,
        );
      }
    }
  }

  // 2. Verify rendered bilingual SVGs match snapshot digests
  const expectedSvgs = snapshot.svgDigests || {};
  const actualSvgKeys = Object.keys(svgDigests).sort();
  const expectedSvgKeys = Object.keys(expectedSvgs).sort();
  if (JSON.stringify(actualSvgKeys) !== JSON.stringify(expectedSvgKeys)) {
    errors.push(
      `Rendered C4 SVG set mismatch (expected [${expectedSvgKeys.join(', ')}], found [${actualSvgKeys.join(', ')}]). Run "pnpm exec nx sync".`,
    );
  } else {
    for (const svgName of actualSvgKeys) {
      if (svgDigests[svgName] !== expectedSvgs[svgName]) {
        errors.push(
          `Rendered SVG "${svgName}" is out of sync with snapshot. Run "pnpm exec nx sync".`,
        );
      }
    }
  }

  for (const viewId of snapshot.views || []) {
    for (const suffix of ['zh', 'en']) {
      const fileName = `${viewId}-${suffix}.svg`;
      if (!svgDigests[fileName]) {
        errors.push(
          `Missing bilingual diagram "${fileName}" in ${DIAGRAMS_DIR}. Run "pnpm exec nx sync".`,
        );
      }
    }
  }

  // 3. Verify zh-CN translation completeness when i18nZh is supplied
  if (i18nZh) {
    for (const viewId of snapshot.views || []) {
      const entry = i18nZh.views?.[viewId];
      if (!entry?.title?.trim() || !entry?.description?.trim()) {
        errors.push(
          `Missing zh-CN view translation for "${viewId}" in ${I18N_ZH_PATH}.`,
        );
      }
    }
    for (const elId of Object.keys(snapshot.elements || {}).sort()) {
      const entry = i18nZh.elements?.[elId];
      if (!entry?.title?.trim() || !entry?.summary?.trim()) {
        errors.push(
          `Missing zh-CN element translation for "${elId}" in ${I18N_ZH_PATH}.`,
        );
      }
    }
    for (const label of snapshot.viewEdgeLabels || []) {
      if (!i18nZh.edgeLabels?.[label]?.trim()) {
        errors.push(
          `Missing zh-CN edge label translation for "${label}" in ${I18N_ZH_PATH}.`,
        );
      }
    }
  }

  // 4. Verify Nx project coverage and tag parity
  const nodes = Object.fromEntries(productProjects(nxGraph));
  const dependencies = nxGraph.graph.dependencies;
  const nxProjectNames = Object.keys(nodes).sort();

  const elementsById = snapshot.elements || {};
  const elementsByNxProject = new Map();
  for (const elem of Object.values(elementsById)) {
    const nxProject = elem.metadata?.nxProject;
    if (!nxProject) continue;
    if (!elementsByNxProject.has(nxProject)) {
      elementsByNxProject.set(nxProject, []);
    }
    elementsByNxProject.get(nxProject).push(elem);
  }

  for (const nxName of nxProjectNames) {
    const mapped = elementsByNxProject.get(nxName);
    if (!mapped || mapped.length === 0) {
      errors.push(
        `Nx project "${nxName}" is missing from docs/architecture/*.c4 (no element with metadata.nxProject = "${nxName}").`,
      );
      continue;
    }

    const { root, tags = [] } = nodes[nxName].data;
    const expectedTags = parseTagMap(tags);
    for (const elem of mapped) {
      const meta = elem.metadata || {};
      for (const field of ['layer', 'platform', 'scope', 'surface']) {
        const expectedValue = expectedTags[field];
        const actualValue = meta[field] ?? null;
        if (expectedValue !== actualValue) {
          errors.push(
            `Tag drift on "${elem.id}" (nxProject=${nxName}): metadata.${field}="${actualValue}" differs from Nx tags for ${root} (${field}:${expectedValue}).`,
          );
        }
      }
    }
  }

  const nxProjectSet = new Set(nxProjectNames);
  for (const [nxName, elems] of elementsByNxProject.entries()) {
    if (!nxProjectSet.has(nxName)) {
      const ids = elems.map((e) => e.id).join(', ');
      errors.push(
        `Stale C4 mapping: [${ids}] references nxProject="${nxName}", which no longer exists in Nx graph.`,
      );
    }
  }

  // 5. Verify dependency edges between Nx projects match C4 model relations
  const actualEdges = new Set();
  for (const source of nxProjectNames) {
    for (const dep of dependencies[source] || []) {
      const target = dep.target;
      if (!nxProjectSet.has(target) || target === source) continue;
      actualEdges.add(`${source} -> ${target}`);
    }
  }

  const modeledEdges = new Set();
  for (const rel of snapshot.relations || []) {
    const srcProj = elementsById[rel.source]?.metadata?.nxProject;
    const tgtProj = elementsById[rel.target]?.metadata?.nxProject;
    if (!srcProj || !tgtProj || srcProj === tgtProj) continue;
    modeledEdges.add(`${srcProj} -> ${tgtProj}`);
  }

  for (const edge of [...actualEdges].sort()) {
    if (!modeledEdges.has(edge)) {
      errors.push(
        `Missing architecture edge in docs/architecture/*.c4: "${edge}" exists in Nx graph.`,
      );
    }
  }
  for (const edge of [...modeledEdges].sort()) {
    if (!actualEdges.has(edge)) {
      errors.push(
        `Stale architecture edge in docs/architecture/*.c4: "${edge}" does not exist in Nx graph.`,
      );
    }
  }

  return errors;
}

export async function loadNxGraph(rootDir, graphFile) {
  if (graphFile) {
    return JSON.parse(readFileSync(path.resolve(rootDir, graphFile), 'utf8'));
  }
  const scratch = mkdtempSync(path.join(tmpdir(), 'evidence-nx-graph-'));
  const outputPath = path.join(scratch, 'nx-graph.json');
  try {
    const nx = fileURLToPath(import.meta.resolve('nx'));
    await execute(process.execPath, [nx, 'graph', `--file=${outputPath}`], {
      cwd: rootDir,
      env: { ...process.env, NX_DAEMON: 'false' },
      maxBuffer: 16 * 1024 * 1024,
    });
    return JSON.parse(readFileSync(outputPath, 'utf8'));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export function readSvgDigests(rootDir) {
  const dir = path.join(rootDir, DIAGRAMS_DIR);
  if (!existsSync(dir)) return {};
  const digests = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.svg'))
    .sort((a, b) => a.name.localeCompare(b.name))) {
    digests[entry.name] = sha256Bytes(readFileSync(path.join(dir, entry.name)));
  }
  return digests;
}

export async function runDriftCheck(rootDir, { nxGraphFile, graph } = {}) {
  const snapshotPath = path.join(rootDir, SNAPSHOT_PATH);
  if (!existsSync(snapshotPath)) {
    return [
      `Missing ${SNAPSHOT_PATH}. Run "pnpm exec nx sync" to generate snapshot and C4 SVGs.`,
    ];
  }
  const i18nPath = path.join(rootDir, I18N_ZH_PATH);
  if (!existsSync(i18nPath)) {
    return [`Missing ${I18N_ZH_PATH} for bilingual C4 diagram rendering.`];
  }

  const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));
  const i18nZh = JSON.parse(readFileSync(i18nPath, 'utf8'));
  const nxGraph = graph ?? (await loadNxGraph(rootDir, nxGraphFile));
  const sourceDigests = computeSourceDigests(rootDir);
  const svgDigests = readSvgDigests(rootDir);
  return evaluateArchitectureDrift({
    nxGraph,
    snapshot,
    sourceDigests,
    svgDigests,
    i18nZh,
    externalDependencies: collectExternalDependencies(rootDir, nxGraph),
  });
}

async function main() {
  const rootDir = fileURLToPath(new URL('../../', import.meta.url));
  const args = process.argv.slice(2);
  const graphIdx = args.indexOf('--nx-graph');
  const nxGraphFile = graphIdx >= 0 ? args[graphIdx + 1] : undefined;

  const errors = await runDriftCheck(rootDir, { nxGraphFile });
  if (errors.length > 0) {
    process.stderr.write(
      `FAIL: C4 architecture drift detected (${errors.length} issue${errors.length === 1 ? '' : 's'}):\n`,
    );
    for (const err of errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    process.exitCode = 1;
    return;
  }

  const snapshot = JSON.parse(
    readFileSync(path.join(rootDir, SNAPSHOT_PATH), 'utf8'),
  );
  const svgCount = Object.keys(snapshot.svgDigests || {}).length;
  const projectCount = new Set(
    Object.values(snapshot.elements || {})
      .map((e) => e.metadata?.nxProject)
      .filter(Boolean),
  ).size;
  process.stdout.write(
    `PASS: C4 model matches Nx graph (${projectCount} projects, ${(snapshot.views || []).length} views / ${svgCount} bilingual SVGs, 0 drift).\n`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
