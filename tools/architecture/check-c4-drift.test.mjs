import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  checkArchitectureReferences,
  evaluateArchitectureDrift,
  likec4Version,
  runDriftCheck,
} from './check-c4-drift.mjs';
import { checkLocalizedModel } from './sync-architecture.mjs';

function sampleInputs() {
  const sourceDigests = {
    'i18n.zh-CN.json': 'iii',
    'likec4.config.json': 'aaa',
    'model.c4': 'bbb',
  };
  const nxGraph = {
    graph: {
      nodes: {
        'evidence-schema': {
          data: {
            root: 'libs/evidence-schema',
            tags: ['layer:schema', 'platform:universal', 'scope:shared'],
          },
        },
        'evidence-cel': {
          data: {
            root: 'libs/evidence-cel',
            tags: ['layer:domain', 'platform:universal', 'scope:model'],
          },
        },
        cli: {
          data: {
            root: 'apps/cli',
            tags: ['layer:app', 'platform:node', 'scope:cli'],
          },
        },
        workspace: { data: { root: 'tools/workspace-rules' } },
      },
      dependencies: {
        'evidence-schema': [],
        'evidence-cel': [{ target: 'evidence-schema' }],
        cli: [{ target: 'evidence-cel' }, { target: 'evidence-schema' }],
      },
    },
  };
  const snapshot = {
    sourceDigests,
    likec4Version,
    views: ['index'],
    viewEdgeLabels: ['Validates schema'],
    elements: {
      'evidence.libs.evidence-schema': {
        id: 'evidence.libs.evidence-schema',
        metadata: {
          nxProject: 'evidence-schema',
          layer: 'schema',
          platform: 'universal',
          scope: 'shared',
        },
      },
      'evidence.libs.evidence-cel': {
        id: 'evidence.libs.evidence-cel',
        metadata: {
          nxProject: 'evidence-cel',
          layer: 'domain',
          platform: 'universal',
          scope: 'model',
        },
      },
      'evidence.cli': {
        id: 'evidence.cli',
        metadata: {
          nxProject: 'cli',
          layer: 'app',
          platform: 'node',
          scope: 'cli',
        },
      },
    },
    relations: [
      {
        source: 'evidence.libs.evidence-cel',
        target: 'evidence.libs.evidence-schema',
      },
      {
        source: 'evidence.cli',
        target: 'evidence.libs.evidence-cel',
      },
      {
        source: 'evidence.cli',
        target: 'evidence.libs.evidence-schema',
      },
    ],
  };

  const i18nZh = {
    project: { title: 'Evidence Architecture' },
    views: {
      index: { title: '系统总览', description: '核心边界' },
    },
    elements: {
      'evidence.libs.evidence-schema': {
        title: 'evidence-schema',
        summary: '模型 AST 与校验',
      },
      'evidence.libs.evidence-cel': {
        title: 'evidence-cel',
        summary: '原生 CEL 求值器',
      },
      'evidence.cli': {
        title: 'Evidence CLI',
        summary: '统一命令行入口',
      },
    },
    edgeLabels: {
      'Validates schema': '校验模型 Schema',
    },
  };

  return {
    nxGraph,
    snapshot,
    sourceDigests,
    i18nZh,
  };
}

test('passes when Nx graph, tags, sources, and translations match', () => {
  const errors = evaluateArchitectureDrift(sampleInputs());
  assert.deepEqual(errors, []);
});

test('requires the snapshot to track direct external dependency changes', () => {
  const inputs = sampleInputs();
  const externalDependencies = { cli: { dependencies: { cac: '7.0.0' } } };
  assert.deepEqual(
    evaluateArchitectureDrift({ ...inputs, externalDependencies }),
    ['External dependency inventory drift for "cli". Run "pnpm exec nx sync".'],
  );
  assert.deepEqual(
    evaluateArchitectureDrift({
      ...inputs,
      snapshot: { ...inputs.snapshot, externalDependencies },
      externalDependencies,
    }),
    [],
  );
});

test('detects missing and stale Nx projects, tag drift, and edge drift', () => {
  const input = sampleInputs();
  input.nxGraph.graph.nodes['evidence-api'] = {
    data: { root: 'libs/evidence-api' },
  };
  input.nxGraph.graph.dependencies.cli.push({ target: 'evidence-api' });
  input.snapshot.elements['evidence.libs.old-pkg'] = {
    id: 'evidence.libs.old-pkg',
    metadata: { nxProject: 'old-pkg' },
  };
  input.snapshot.elements['evidence.libs.evidence-cel'].metadata.scope = 'api';
  input.snapshot.relations.push({
    source: 'evidence.libs.evidence-schema',
    target: 'evidence.cli',
  });

  const errors = evaluateArchitectureDrift(input);
  assert.ok(
    errors.some((e) => e.includes('Nx project "evidence-api" is missing')),
  );
  assert.ok(errors.some((e) => e.includes('references nxProject="old-pkg"')));
  assert.ok(
    errors.some((e) => e.includes('Tag drift on "evidence.libs.evidence-cel"')),
  );
  assert.ok(
    errors.some(
      (e) =>
        e.includes('Missing architecture edge') &&
        e.includes('cli -> evidence-api'),
    ),
  );
  assert.ok(
    errors.some(
      (e) =>
        e.includes('Stale architecture edge') &&
        e.includes('evidence-schema -> cli'),
    ),
  );
});

test('detects stale source digests and missing zh-CN translations', () => {
  const input = sampleInputs();
  input.sourceDigests = { ...input.sourceDigests, 'model.c4': 'changed' };
  delete input.i18nZh.edgeLabels['Validates schema'];

  const errors = evaluateArchitectureDrift(input);
  assert.ok(
    errors.some((e) => e.includes('LikeC4 source "model.c4" was modified')),
  );
  assert.ok(
    errors.some((e) => e.includes('Missing zh-CN edge label translation')),
  );
});

test('detects a LikeC4 tool version drift as a negative control', () => {
  const input = sampleInputs();
  input.snapshot = { ...input.snapshot, likec4Version: '0.0.0' };
  assert.ok(
    evaluateArchitectureDrift(input).some((e) =>
      e.includes('LikeC4 version drift'),
    ),
  );
});

test('requires explicit LikeC4 HTML entrypoints in both locales', (t) => {
  const root = mkdtempSync(path.join(tmpdir(), 'evidence-c4-references-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const sites = [
    ['en', 'apps/docs/en/architecture', 'README.en.md'],
    ['zh', 'apps/docs/architecture', 'README.md'],
  ];
  const published = 'https://evidence-modeling.github.io/Evidence';
  const view = 'index';
  const expectedErrors = [];

  for (const [locale, docs, readme] of sites) {
    const link = `/diagrams/c4/${locale}/index.html#/view/index/`;
    const image = `/diagrams/c4/static/${locale}/index.png`;
    mkdirSync(path.join(root, docs), { recursive: true });
    writeFileSync(
      path.join(root, docs, 'index.md'),
      `<a :href="withBase('${link}')" target="_self">LikeC4</a>\n<img :src="withBase('${image}')" alt="System context" />\n`,
    );
    writeFileSync(
      path.join(root, readme),
      `[LikeC4](${published}${link})\n![System context](${published}${image})\n`,
    );
  }
  assert.deepEqual(checkArchitectureReferences(root, [view]), []);

  for (const [locale, docs, readme] of sites) {
    const oldLink = `/diagrams/c4/${locale}/#/view/index/`;
    const image = `/diagrams/c4/static/${locale}/index.png`;
    writeFileSync(
      path.join(root, docs, 'detail.md'),
      `<a :href="withBase('${oldLink}')" target="_self">LikeC4</a>\n<img :src="withBase('${image}')" alt="System context" />\n`,
    );
    writeFileSync(
      path.join(root, readme),
      `[LikeC4](${published}${oldLink})\n![System context](${published}${image})\n`,
    );
    expectedErrors.push(
      `${docs}/detail.md: unknown or wrong-language LikeC4 URL "${oldLink}".`,
      `${docs}/detail.md: missing interactive link for "index".`,
      `${readme}: missing LikeC4 URL "/diagrams/c4/${locale}/index.html#/view/index/".`,
    );
  }
  assert.deepEqual(checkArchitectureReferences(root, [view]), expectedErrors);
});

test('ignores model relationship order but rejects changed relationships and sequence order', () => {
  const calls = {
    source: { model: 'client' },
    target: { model: 'server' },
    kind: 'http',
  };
  const stores = {
    source: { model: 'server' },
    target: { model: 'store' },
    kind: 'sql',
  };
  const sequence = {
    title: 'Delivery',
    description: 'Deliver the order',
    variant: 'sequence',
    nodes: [{ id: 'client' }, { id: 'server' }],
    edges: [
      { source: 'client', target: 'server', dir: 'forward', label: 'Order' },
      { source: 'server', target: 'client', dir: 'forward', label: 'Receipt' },
    ],
  };
  const dictionary = {
    views: { delivery: { title: '交付', description: '交付订单' } },
    edgeLabels: { Order: '订单', Receipt: '回执' },
  };
  const en = {
    project: { id: 'evidence' },
    elements: {},
    relations: { calls, stores },
    views: { delivery: sequence },
  };
  const translated = {
    ...sequence,
    ...dictionary.views.delivery,
    edges: sequence.edges.map((edge) => ({
      ...edge,
      label: dictionary.edgeLabels[edge.label],
    })),
  };
  const zh = {
    ...en,
    relations: { stores, calls },
    views: { delivery: translated },
  };
  checkLocalizedModel(en, zh, dictionary);
  assert.throws(
    () => checkLocalizedModel(en, { ...zh, relations: { stores } }, dictionary),
    /Localized model relationships differ/,
  );
  assert.throws(
    () =>
      checkLocalizedModel(
        en,
        {
          ...zh,
          views: {
            delivery: { ...translated, edges: translated.edges.toReversed() },
          },
        },
        dictionary,
      ),
    { code: 'ERR_ASSERTION', message: /^delivery\b/ },
  );
});

test('repository architecture matches live Nx graph and zh-CN coverage with zero drift', async () => {
  const rootDir = new URL('../..', import.meta.url).pathname;
  const errors = await runDriftCheck(rootDir);
  assert.deepEqual(errors, []);
});
