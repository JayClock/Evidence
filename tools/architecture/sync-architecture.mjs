import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  ARCHITECTURE_DIR,
  collectExternalDependencies,
  computeSourceDigests,
  DIAGRAMS_DIR,
  I18N_ZH_PATH,
  evaluateArchitectureDrift,
  sha256Bytes,
  SNAPSHOT_PATH,
} from './check-c4-drift.mjs';
import { renderViewSvg } from './render-c4-svg.mjs';

const execute = promisify(execFile);

const likec4 = 'likec4@1.61.1';

function runLikeC4(cwd, args) {
  const flags = ['--yes', likec4, ...args];
  // Windows npm exposes npx as a cmd shim. Only fixed flags reach the shell;
  // repository and temporary paths are passed through cwd, never interpolated.
  const opts = { cwd, maxBuffer: 16 * 1024 * 1024 };
  return process.platform === 'win32'
    ? execute('cmd.exe', ['/d', '/c', 'npx', ...flags], opts)
    : execute('npx', flags, opts);
}

function textOf(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.txt ?? value.md ?? '';
  return '';
}

export async function createArchitectureArtifacts(rootDir, nxGraph) {
  const archDir = path.join(rootDir, ARCHITECTURE_DIR);
  const artifacts = new Map();

  // LikeC4 only sees a temporary copy and cannot write into the workspace.
  const scratch = mkdtempSync(path.join(tmpdir(), 'evidence-likec4-export-'));
  let exported;
  try {
    cpSync(archDir, scratch, { recursive: true });
    const { stdout } = await runLikeC4(scratch, [
      'validate',
      '--no-layout',
      '--max-warnings',
      '0',
      '--json',
    ]);
    const validation = JSON.parse(stdout);
    if (!validation.valid || validation.stats?.totalErrors > 0) {
      throw new Error(`LikeC4 validation failed:\n${stdout}`);
    }
    await runLikeC4(scratch, ['export', 'json', '-o', 'export.json']);
    exported = JSON.parse(
      readFileSync(path.join(scratch, 'export.json'), 'utf8'),
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }

  // 3. Load zh-CN localization dictionary and render both -en.svg and -zh.svg
  const i18nZh = JSON.parse(
    readFileSync(path.join(rootDir, I18N_ZH_PATH), 'utf8'),
  );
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
      const svgContent = renderViewSvg(view, modelElements, i18n);
      artifacts.set(`${DIAGRAMS_DIR}/${svgFileName}`, svgContent);
      svgDigests[svgFileName] = sha256Bytes(Buffer.from(svgContent, 'utf8'));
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

  const snapshot = {
    schemaVersion: 3,
    externalDependencies: collectExternalDependencies(rootDir, nxGraph),
    project: exported.project?.id || 'evidence',
    sourceDigests: computeSourceDigests(rootDir),
    views: viewIds,
    viewEdgeLabels: [...viewEdgeLabelSet].sort(),
    svgDigests,
    elements,
    relations,
  };
  // Check graph and translations before staging any writes in the Nx tree.
  const errors = evaluateArchitectureDrift({
    nxGraph,
    snapshot,
    sourceDigests: snapshot.sourceDigests,
    svgDigests,
    i18nZh,
    externalDependencies: snapshot.externalDependencies,
  });
  if (errors.length) throw new Error(errors.join('\n'));

  artifacts.set(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
  return artifacts;
}
