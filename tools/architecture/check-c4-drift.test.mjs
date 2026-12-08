import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateArchitectureDrift, runDriftCheck } from './check-c4-drift.mjs';
import { renderViewSvg, visualUnits, wrapLines } from './render-c4-svg.mjs';

function sampleInputs() {
  const sourceDigests = {
    'i18n.zh-CN.json': 'iii',
    'likec4.config.json': 'aaa',
    'model.c4': 'bbb',
  };
  const svgDigests = {
    'index-en.svg': 'ccc-en',
    'index-zh.svg': 'ccc-zh',
  };
  const projectTags = {
    'evidence-schema': {
      manifest: 'libs/evidence-schema/package.json',
      tags: ['type:lib', 'layer:schema', 'platform:universal', 'scope:shared'],
    },
    'evidence-cel': {
      manifest: 'libs/evidence-cel/package.json',
      tags: ['type:lib', 'layer:domain', 'platform:universal', 'scope:model'],
    },
    cli: {
      manifest: 'apps/cli/package.json',
      tags: ['type:app', 'layer:app', 'platform:node', 'scope:cli'],
    },
  };
  const nxGraph = {
    graph: {
      nodes: {
        'evidence-schema': { name: 'evidence-schema' },
        'evidence-cel': { name: 'evidence-cel' },
        cli: { name: 'cli' },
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
    views: ['index'],
    viewEdgeLabels: ['Validates schema'],
    svgDigests,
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
    projectTags,
    snapshot,
    sourceDigests,
    svgDigests,
    i18nZh,
  };
}

test('passes when Nx graph, tags, sources, translations, and bilingual SVGs match', () => {
  const errors = evaluateArchitectureDrift(sampleInputs());
  assert.deepEqual(errors, []);
});

test('requires the snapshot to track direct external dependency changes', () => {
  const inputs = sampleInputs();
  const externalDependencies = { cli: { dependencies: { cac: '7.0.0' } } };
  assert.deepEqual(
    evaluateArchitectureDrift({ ...inputs, externalDependencies }),
    ['External dependency inventory drift for "cli". Run "pnpm c4:sync".'],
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
  input.nxGraph.graph.nodes['evidence-api'] = { name: 'evidence-api' };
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

test('detects stale digests, missing bilingual SVGs, and missing zh-CN translations', () => {
  const input = sampleInputs();
  input.sourceDigests = { ...input.sourceDigests, 'model.c4': 'changed' };
  input.svgDigests = { 'index-en.svg': 'changed-svg' };
  delete input.i18nZh.edgeLabels['Validates schema'];

  const errors = evaluateArchitectureDrift(input);
  assert.ok(
    errors.some((e) => e.includes('LikeC4 source "model.c4" was modified')),
  );
  assert.ok(errors.some((e) => e.includes('Rendered C4 SVG set mismatch')));
  assert.ok(
    errors.some((e) => e.includes('Missing bilingual diagram "index-zh.svg"')),
  );
  assert.ok(
    errors.some((e) => e.includes('Missing zh-CN edge label translation')),
  );
});

test('renders bilingual SVGs and wraps CJK text by visual width units', () => {
  assert.ok(visualUnits('中文字符') > visualUnits('abcd'));
  const wrapped = wrapLines(
    '这是一段用于测试中文视觉换行宽度预算的长文本内容',
    16,
    3,
  );
  assert.ok(wrapped.length >= 2);
  assert.ok(wrapped.every((line) => visualUnits(line) <= 18));

  const elementView = {
    id: 'index',
    _type: 'element',
    title: 'L1 Context',
    description: { txt: 'Overview' },
    bounds: { x: 0, y: 0, width: 400, height: 220 },
    nodes: [
      {
        id: 'evidence',
        title: 'Evidence Framework',
        kind: 'system',
        notation: 'Software System',
        color: 'primary',
        shape: 'rectangle',
        x: 20,
        y: 20,
        width: 320,
        height: 180,
        level: 0,
      },
    ],
    edges: [],
  };

  const zhSvg = renderViewSvg(
    elementView,
    { evidence: { summary: { txt: 'Modeling workbench' } } },
    {
      notations: { 'Software System': '软件系统' },
      views: { index: { title: '系统上下文', description: '架构总览' } },
      elements: {
        evidence: { title: 'Evidence 框架', summary: 'AI 原生业务建模工作台' },
      },
    },
  );
  assert.ok(zhSvg.includes('系统上下文'));
  assert.ok(zhSvg.includes('软件系统'));
  assert.ok(zhSvg.includes('AI 原生业务建模工作台'));

  const seqSvg = renderViewSvg(
    {
      id: 'flow',
      _type: 'dynamic',
      variant: 'sequence',
      title: 'Pipeline Flow',
      bounds: { x: 0, y: 0, width: 700, height: 420 },
      nodes: [],
      edges: [
        { id: 'step-01', label: 'Load AST', color: 'sky' },
        { id: 'step-02', label: 'Return model', dir: 'back', color: 'green' },
      ],
      sequenceLayout: {
        actors: [
          {
            id: 'a',
            x: 0,
            y: 0,
            width: 320,
            height: 180,
            ports: [
              { id: 's1', cx: 160, cy: 230, height: 40, type: 'source' },
              { id: 't2', cx: 160, cy: 310, height: 24, type: 'target' },
            ],
          },
          {
            id: 'b',
            x: 400,
            y: 0,
            width: 320,
            height: 180,
            ports: [
              { id: 't1', cx: 160, cy: 230, height: 24, type: 'target' },
              { id: 's2', cx: 160, cy: 310, height: 40, type: 'source' },
            ],
          },
        ],
        steps: [
          { id: 'step-01', sourceHandle: 's1', targetHandle: 't1' },
          { id: 'step-02', sourceHandle: 's2', targetHandle: 't2' },
        ],
        bounds: { x: 0, y: 0, width: 720, height: 420 },
      },
    },
    {},
    {
      views: { flow: { title: '动态序列流', description: '端到端流程' } },
      edgeLabels: {
        'Load AST': '加载模型 AST',
        'Return model': '返回已校验模型',
      },
    },
  );
  assert.ok(seqSvg.includes('1. 加载模型 AST'));
  assert.ok(seqSvg.includes('2. 返回已校验模型'));
});

test('repository architecture matches live Nx graph and zh-CN coverage with zero drift', async () => {
  const rootDir = new URL('../..', import.meta.url).pathname;
  const errors = await runDriftCheck(rootDir);
  assert.deepEqual(errors, []);
});
