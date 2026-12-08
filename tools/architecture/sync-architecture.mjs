import { execFile } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  ARCHITECTURE_DIR,
  collectExternalDependencies,
  computeSourceDigests,
  loadNxGraph,
  DIAGRAMS_DIR,
  I18N_ZH_PATH,
  runDriftCheck,
  sha256Bytes,
  SNAPSHOT_PATH,
} from './check-c4-drift.mjs';
import { renderViewSvg } from './render-c4-svg.mjs';

const execute = promisify(execFile);

const rootDir = path.resolve(
  path.dirname(new URL(import.meta.url).pathname),
  '../..',
);
const archDir = path.join(rootDir, ARCHITECTURE_DIR);
const diagramsDir = path.join(rootDir, DIAGRAMS_DIR);
const snapshotFile = path.join(rootDir, SNAPSHOT_PATH);
const i18nFile = path.join(rootDir, I18N_ZH_PATH);

function textOf(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.txt ?? value.md ?? '';
  return '';
}

async function main() {
  // 1. Validate LikeC4 DSL strictly (fail on errors or warnings)
  const validateResult = await execute(
    'npx',
    [
      '--yes',
      'likec4',
      'validate',
      '--no-layout',
      '--max-warnings',
      '0',
      '--json',
      archDir,
    ],
    { cwd: rootDir, maxBuffer: 16 * 1024 * 1024 },
  );
  const validation = JSON.parse(validateResult.stdout);
  if (!validation.valid || validation.stats?.totalErrors > 0) {
    throw new Error(`LikeC4 validation failed:\n${validateResult.stdout}`);
  }

  // 2. Export layouted JSON using LikeC4's WASM Graphviz layout engine
  const scratch = mkdtempSync(path.join(tmpdir(), 'evidence-likec4-export-'));
  let exported;
  try {
    const exportPath = path.join(scratch, 'likec4.json');
    await execute(
      'npx',
      ['--yes', 'likec4', 'export', 'json', '-o', exportPath, archDir],
      { cwd: rootDir, maxBuffer: 32 * 1024 * 1024 },
    );
    exported = JSON.parse(readFileSync(exportPath, 'utf8'));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  // 3. Load zh-CN localization dictionary and render both -en.svg and -zh.svg
  const i18nZh = JSON.parse(readFileSync(i18nFile, 'utf8'));
  mkdirSync(diagramsDir, { recursive: true });
  const expectedSvgFiles = new Set();
  const svgDigests = {};
  const modelElements = exported.elements || {};
  const viewIds = Object.keys(exported.views || {}).sort();
  const viewEdgeLabelSet = new Set();

  for (const viewId of viewIds) {
    const view = exported.views[viewId];
    for (const edge of view.edges || []) {
      const label = textOf(edge.label)
        .replace(/-\r?\n\s*/g, '-')
        .replace(/\s+/g, ' ')
        .trim();
      if (label) viewEdgeLabelSet.add(label);
    }

    for (const [suffix, i18n] of [
      ['en', null],
      ['zh', i18nZh],
    ]) {
      const svgFileName = `${viewId}-${suffix}.svg`;
      expectedSvgFiles.add(svgFileName);
      const svgContent = renderViewSvg(view, modelElements, i18n);
      writeFileSync(path.join(diagramsDir, svgFileName), svgContent, 'utf8');
      svgDigests[svgFileName] = sha256Bytes(Buffer.from(svgContent, 'utf8'));
    }
  }

  // Remove any stale or monolingual SVG files from diagrams/c4/
  for (const existing of readdirSync(diagramsDir, { withFileTypes: true })) {
    if (
      existing.isFile() &&
      existing.name.endsWith('.svg') &&
      !expectedSvgFiles.has(existing.name)
    ) {
      rmSync(path.join(diagramsDir, existing.name), { force: true });
    }
  }

  // 4. Write compact deterministic snapshot for CI offline drift checks
  const elements = {};
  for (const id of Object.keys(modelElements).sort()) {
    const el = modelElements[id];
    elements[id] = {
      id: el.id,
      kind: el.kind,
      title: el.title,
      tags: [...(el.tags || [])].sort(),
      metadata: el.metadata || {},
    };
  }

  const relations = Object.values(exported.relations || {})
    .map((rel) => ({
      source:
        typeof rel.source === 'string'
          ? rel.source
          : (rel.source?.model ?? null),
      target:
        typeof rel.target === 'string'
          ? rel.target
          : (rel.target?.model ?? null),
      kind: rel.kind || null,
      title:
        typeof rel.title === 'string' ? rel.title : (rel.title?.txt ?? null),
    }))
    .filter((rel) => rel.source && rel.target)
    .sort((a, b) =>
      `${a.source}|${a.target}|${a.kind}|${a.title}`.localeCompare(
        `${b.source}|${b.target}|${b.kind}|${b.title}`,
      ),
    );

  const graph = await loadNxGraph(rootDir);
  const snapshot = {
    schemaVersion: 3,
    externalDependencies: collectExternalDependencies(rootDir, graph),
    project: exported.project?.id || 'evidence-framework',
    sourceDigests: computeSourceDigests(archDir),
    views: viewIds,
    viewEdgeLabels: [...viewEdgeLabelSet].sort(),
    svgDigests,
    elements,
    relations,
  };
  writeFileSync(snapshotFile, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');

  // 5. Verify zero drift against live Nx graph and zh-CN completeness
  const driftErrors = await runDriftCheck(rootDir, { graph });
  if (driftErrors.length > 0) {
    process.stderr.write(
      `WARN/FAIL: Synced C4 artifacts, but Nx/i18n drift check reported ${driftErrors.length} issue(s):\n`,
    );
    for (const err of driftErrors) {
      process.stderr.write(`  - ${err}\n`);
    }
    process.exitCode = 1;
    return;
  }

  process.stdout.write(
    `SYNCED: Validated ${validation.stats.totalFiles} LikeC4 files, rendered ${expectedSvgFiles.size} bilingual SVGs (${viewIds.length} views x EN/ZH), and verified 0 drift.\n`,
  );
}

await main();
