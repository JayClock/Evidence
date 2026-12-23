import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { checkPencil, controls } from './check-pencil.mjs';
import { checkPatternIndex } from './pattern-index.mjs';
import { checkWorkbench, resolveBoards } from './workbench-contract.mjs';
import { color, designContract, checkDesignTokens } from './design-tokens.mjs';
import {
  checkMotionTokens,
  evaluateDocsDrift,
  extractNxCommandsFromMarkdown,
  extractVitePressSidebarLinks,
  isAllowedMarkdownPath,
  parseFrontmatter,
  runDocsDriftCheck,
} from './check-docs-drift.mjs';

test('rejects unknown patterns and duplicate example evidence offline', () => {
  const file = 'concepts/business-patterns.md';
  const pages = new Map([
    [file, '## Patterns {#patterns}\n### Unknown {#unknown}\n'],
  ]);
  assert.throws(() => checkPatternIndex(pages, {}), /unknown pattern/);
  const evidence =
    '- [`demo` · 1](https://github.com/evidence-modeling/example-demo/blob/pin/.evidence/stories/story.md#story-demo)';
  pages.set(
    file,
    [
      '## Patterns {#patterns}',
      '### Quote {#request-quote}',
      evidence,
      evidence,
    ].join('\n'),
  );
  assert.throws(
    () => checkPatternIndex(pages, { demo: 'pin' }),
    /duplicate association demo\/request-quote/,
  );
});

function sampleInputs() {
  const nxGraph = {
    graph: {
      nodes: {
        'evidence-schema': {
          name: 'evidence-schema',
          data: {
            targets: {
              build: {},
              test: {},
              lint: {},
              typecheck: {},
            },
          },
        },
        cli: {
          name: 'cli',
          data: {
            targets: {
              build: {},
              test: {},
            },
          },
        },
      },
    },
  };

  const docPages = new Map([
    ['index.md', '---\nlayout: home\nhero:\n  name: Evidence\n---\n'],
    ['en/index.md', '---\nlayout: home\nhero:\n  name: Evidence\n---\n'],
    [
      'libraries/evidence-schema.md',
      [
        '---',
        'title: evidence-schema',
        'description: Schema package',
        'docType: library',
        'nxProjects:',
        '  - evidence-schema',
        'nxTargets:',
        '  - evidence-schema:test',
        'covers:',
        '  - libs/evidence-schema/src/index.ts',
        '---',
        '',
        '```sh',
        'pnpm nx test evidence-schema',
        'nx run cli:build',
        '```',
      ].join('\n'),
    ],
    [
      'en/libraries/evidence-schema.md',
      [
        '---',
        'title: evidence-schema',
        'description: Schema package',
        'docType: library',
        'nxProjects: [evidence-schema]',
        'nxTargets: [evidence-schema:test]',
        'covers: [libs/evidence-schema/src/index.ts]',
        '---',
        '',
        '```sh',
        'pnpm nx test evidence-schema',
        '```',
      ].join('\n'),
    ],
    [
      'concepts/philosophy.md',
      [
        '---',
        'title: 哲学',
        'description: 纯理念页面',
        'docType: concept',
        '---',
      ].join('\n'),
    ],
    [
      'en/concepts/philosophy.md',
      [
        '---',
        'title: Philosophy',
        'description: Pure concept page',
        'docType: concept',
        '---',
      ].join('\n'),
    ],
  ]);

  const readmeFiles = new Map([
    [
      'libs/evidence-schema/README.md',
      '# evidence-schema\n\n```sh\nnx test evidence-schema\n```\n',
    ],
  ]);

  const repoMarkdownPaths = [
    'README.md',
    'docs/internal/upgrade-plan.md',
    'libs/evidence-schema/README.md',
    ...[...docPages.keys()].map((p) => `apps/docs/${p}`),
  ];

  const sidebarLinks = {
    root: ['/libraries/evidence-schema', '/concepts/philosophy'],
    en: ['/en/libraries/evidence-schema', '/en/concepts/philosophy'],
  };

  const existingFiles = new Set(['libs/evidence-schema/src/index.ts']);
  const matchCoverFiles = (pattern) =>
    existingFiles.has(pattern) ? [pattern] : [];

  return {
    nxGraph,
    repoMarkdownPaths,
    docPages,
    readmeFiles,
    sidebarLinks,
    matchCoverFiles,
  };
}

const read = (file) =>
  readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');

function pair() {
  const library = {
    variables: {
      ink: { type: 'color', value: '#fff' },
      body: { type: 'color', value: '$ink' },
    },
    children: [
      {
        type: 'frame',
        id: 'btn',
        reusable: true,
        children: [
          { type: 'text', id: 'label', fill: '$body', content: '#fff' },
        ],
      },
    ],
  };
  const instance = {
    type: 'ref',
    id: 'cta',
    ref: 'ui:btn',
    descendants: { 'ui:label': { content: '$sample #eee' } },
  };
  const canvas = {
    imports: { ui: 'ui.lib.pen' },
    variables: { accent: { type: 'color', value: '$ui:ink' } },
    children: [
      {
        type: 'frame',
        id: 'home',
        name: 'Dashboard',
        fill: '$accent',
        children: [instance],
      },
    ],
  };
  return { canvas, library, instance };
}

test('resolves local and imported bindings, rejects cycles, shadowing, missing libraries and stale IDs', () => {
  const { canvas, library, instance } = pair();
  const check = () => checkPencil(canvas, library).errors.join('\n');
  assert.equal(check(), '');
  assert.match(checkPencil(canvas).errors.join('\n'), /missing ui.lib.pen/);
  library.variables.ink.value = '$body';
  assert.match(check(), /cyclic alias/);
  canvas.variables.ink = { type: 'color', value: '#fff' };
  assert.match(check(), /shadowed/);
  canvas.children[0].fill = '$ui:absent';
  assert.match(check(), /Dashboard.*home.*absent.*missing/);
  instance.ref = 'ui:deleted';
  assert.match(check(), /unknown descendant/);
  library.variables.ink = { type: 'number', value: 42 };
  assert.match(check(), /number, expected color/);
});

test('rejects relocated paints, gradients, shadows, transparent and visual instance overrides but not examples', () => {
  const { canvas, library, instance } = pair();
  const root = canvas.children[0];
  // Moving an existing literal is not remediation. No per-node exemptions remain.
  root.fill = '#fff';
  assert.match(checkPencil(canvas, library).errors[0], /home.*fill.*#fff/);
  root.children.push({
    type: 'text',
    id: 'new',
    fill: '#fff',
    stroke: 'transparent',
    effect: [{ color: 'rgb(0 0 0 / 0)' }],
    content: 'sample #fff',
  });
  root.fill = [{ type: 'gradient', colors: [{ color: 'red' }] }];
  instance.cornerRadius = 3;
  instance.descendants['ui:label'].fontSize = 11;
  const { errors } = checkPencil(canvas, library);
  for (const pattern of [
    /new.*fill.*#fff/,
    /stroke.*transparent/,
    /effect.*rgb/,
    /colors.*red/,
    /cta.*cornerRadius/,
    /label.*fontSize/,
  ])
    assert.match(errors.join('\n'), pattern);
  assert.equal(errors.length, 6);
});

test('checks slot content across layout wrappers, including numeric size fallbacks', () => {
  const { canvas, library, instance } = pair();
  library.variables.control = { type: 'number', value: 28 };
  library.children[0].children.push({
    id: 'layout',
    type: 'frame',
    children: [{ id: 'slot', type: 'frame', slot: [] }],
  });
  const child = {
    id: 'child',
    type: 'frame',
    fill: '$accent',
    height: 28,
    metadata: { type: 'studioSize', height: 'control' },
  };
  instance.descendants['ui:slot'] = { children: [child] };
  assert.deepEqual(checkPencil(canvas, library).errors, []);
  child.stroke = 'transparent';
  child.height = 32;
  library.children[0].width = '$control';
  const errors = checkPencil(canvas, library).errors.join('\n');
  assert.match(errors, /child.*stroke.*transparent/);
  assert.match(errors, /child.*height.*32.*28/);
  assert.match(errors, /btn.*width.*numeric/);
});

test('rejects same-valued semantic substitutions and fixed control overrides', () => {
  const { canvas, library, instance } = pair();
  library.variables.foreground = { type: 'color', value: '#fff' };
  library.variables['spacing-control'] = { type: 'number', value: 28 };
  library.variables['radius-control'] = { type: 'number', value: 6 };
  Object.assign(library.children[0], {
    id: 'Delivery',
    fill: '$ink',
    height: 28,
    cornerRadius: '$radius-control',
    metadata: { type: 'studioSize', height: 'spacing-control' },
  });
  instance.ref = 'ui:Delivery';
  instance.height = 28;
  const errors = checkPencil(canvas, library).errors.join('\n');
  assert.match(errors, /Delivery.*fill.*ink.*foreground/);
  assert.match(errors, /cta.*height.*control size/);
});

test('rejects font drift and fixed dimensions hidden in nested instances', () => {
  const canvas = JSON.parse(read('docs/workbench.pen'));
  const library = JSON.parse(read('docs/ui.lib.pen'));
  const nodes = (node) => [node, ...(node.children ?? []).flatMap(nodes)];
  nodes(library).find((n) => n.id === 'ButtonMdLabel').fontSize =
    '$text-control';
  const shell = nodes(library).find((n) => n.id === 'Toolbar');
  shell.children.push({ id: 'testControl', type: 'ref', ref: 'ButtonMd' });
  canvas.children[0].children[0].children.push({
    id: 'injected',
    type: 'ref',
    ref: 'ui:Toolbar',
    descendants: { 'ui:testControl': { height: 32 } },
  });
  const errors = checkPencil(canvas, library).errors.join('\n');
  assert.match(errors, /ButtonMd.*label.fontSize.*expected \$text-control-md/);
  assert.match(errors, /injected.*ui:testControl.height.*control size/);
});

function shippedPair() {
  const canvas = JSON.parse(read('docs/workbench.pen'));
  const library = JSON.parse(read('docs/ui.lib.pen'));
  function find(node, id) {
    if (node.id === id) return node;
    for (const parent of [node, ...Object.values(node.descendants ?? {})]) {
      for (const child of parent.children ?? []) {
        const found = find(child, id);
        if (found) return found;
      }
    }
  }
  return {
    board: (id) => find(canvas, id),
    master: (id) => find(library, id),
    check: () => checkWorkbench(canvas, library).join('\n'),
  };
}

test('checks the actual navbar row, not instance totals or layer names', () => {
  const { board, master, check } = shippedPair();
  const open = master('r6Bwq4');
  board('mgEWn').children.push({
    ...open,
    id: 'elsewhere',
    ref: `ui:${open.ref}`,
  });
  delete open.ref;
  open.type = 'frame';
  assert.match(check(), /mgEWn.*DashboardNavbar\/actions.*frame.*outline md/);
});

test('accepts copy overrides but not a hidden or undersized submit', () => {
  const { board, check } = shippedPair();
  const submit = board('studio305').children[0];
  submit.descendants['ui:ButtonMdLabel'].content = '打开本机草稿';
  assert.equal(check(), '');
  submit.enabled = false;
  assert.match(check(), /B2l59.*ComposerBody\/submit.*missing/);
  submit.enabled = true;
  submit.ref = 'ui:ButtonDefault';
  assert.match(check(), /B2l59.*submit.*ButtonDefault.*ButtonMd/);
});

test('checks Rail slots and nested filters rather than unused defaults', () => {
  const { board, master, check } = shippedPair();
  const slot = board('studio345').descendants['ui:Rail'];
  const [rail] = slot.children;
  master('Rail').children = [rail];
  slot.children = [];
  assert.match(check(), /FCNn1.*Workbench\/Rail.*missing.*FlowNavigatorRail/);
  slot.children = [rail];
  rail.descendants['ui:vnYh0/ui:MVvhK'] = { enabled: false };
  assert.match(check(), /FCNn1.*filters.*expected Input/);
  delete rail.descendants['ui:vnYh0/ui:MVvhK'];
  master('G7iho').ref = 'ButtonOutline';
  assert.match(check(), /filters.*ButtonOutline.*ButtonXs/);
});

test('keeps search before shortcut help in the comparison toolbar', () => {
  const { board, check } = shippedPair();
  const [toolbar] = board('PtRp2').descendants['ui:Bar'].children;
  const actions = toolbar.descendants['ui:Actions'].children;
  [actions[0], actions[1]] = [actions[1], actions[0]];
  assert.match(
    check(),
    /storyFirst417.*Toolbar\/Actions.*circle-help.*expected search/,
  );
});

test('requires the pending action separately from delivery, only before confirmation', () => {
  const { board, check } = shippedPair();
  const pending = board('studio516').descendants['ui:Actions'].children;
  const complete = board('studio531').descendants['ui:Actions'].children;
  complete.splice(1, 0, ...pending.splice(1, 1));
  assert.equal(check().match(/vhH3v.*Toolbar\/Actions/g)?.length, 2);
});

test('keeps inline chat, chain run states and route-only actions distinct', () => {
  const { board, check } = shippedPair();
  board('E42tn1').children.push(
    {
      id: 'illustration',
      type: 'text',
      content: '系统对话框示意：在实体检查器查看（已移除）',
    },
    { id: 'connector', type: 'line' },
  );
  assert.equal(check(), '');
  board('y7o4C').children.push({ id: 'read', type: 'frame' });
  board('HeO9N').children[1].ref = 'ui:ButtonXs';
  board('WHKEz').children.push({
    ...structuredClone(board('T5PZ7u')),
    id: 'misplaced',
  });
  board('T5PZ7u').descendants['ui:ButtonXsLabel'].content = '在实体检查器查看';
  const errors = check();
  assert.match(errors, /N1Js7.*clear-close/);
  assert.match(errors, /fAkV7.*address\/run/);
  assert.match(errors, /E42tn1.*在实体检查器查看/);
  assert.match(errors, /E42tn1.*定位到画布实体/);
});

test('rejects lost draft content, duplicate actions and a disconnected stage', () => {
  const { board, check } = shippedPair();
  board('studio482').descendants['ui:TextareaLabel'].content = '内容被替换';
  board('mgEWn').children.push({
    id: 'second',
    type: 'ref',
    ref: `ui:${controls.outlineMd}`,
  });
  delete board('studio345').descendants['ui:Stage'];
  const errors = check();
  assert.match(errors, /04a.*Stage\/source.*01d/);
  assert.match(errors, /01a.*DashboardNavbar\/open.*expected one/);
  assert.match(errors, /02a.*Workbench\/Stage.*slot content/);
});

test('reskins control fallbacks on the library alone, including nested slots on every board', () => {
  const canvas = JSON.parse(read('docs/workbench.pen'));
  const library = JSON.parse(read('docs/ui.lib.pen'));
  const original = JSON.stringify(canvas);
  function* nodes(root) {
    yield root;
    for (const child of root.children ?? []) yield* nodes(child);
  }
  for (const [sm, md] of [
    [32, 32],
    [28, 36],
  ]) {
    const theme = structuredClone(library);
    const sizes = {
      'spacing-control': sm,
      'spacing-control-md': md,
      'spacing-control-xs': 24,
    };
    for (const [key, value] of Object.entries(sizes))
      theme.variables[key].value = value;
    for (const node of nodes(theme)) {
      if (node.metadata?.type !== 'studioSize') continue;
      for (const dimension of ['width', 'height']) {
        const key = node.metadata[dimension];
        if (Object.hasOwn(sizes, key)) node[dimension] = sizes[key];
      }
    }
    assert.deepEqual(checkPencil(canvas, theme).errors, []);
    assert.deepEqual(checkWorkbench(canvas, theme), []);
    const boards = resolveBoards(canvas, theme);
    assert.deepEqual(
      boards.map((board) => board.id),
      canvas.children.flatMap((page) => page.children.map((board) => board.id)),
    );
    const medium = new Map();
    for (const board of boards) {
      for (const node of nodes(board)) {
        const metric = node.metadata?.height;
        if (!Object.hasOwn(sizes, metric)) continue;
        assert.equal(node.height, sizes[metric], `${board.id}/${node.id}`);
        if (metric === 'spacing-control-md')
          medium.set(board.id, (medium.get(board.id) ?? 0) + 1);
      }
    }
    assert.deepEqual(Object.fromEntries(medium), {
      mgEWn: 1,
      qaVpw: 2,
      xDejW: 2,
      B2l59: 3,
    });
    assert.equal(JSON.stringify(canvas), original);
  }
});

test('retains the shared shells, unsent source and settings actions on the shipped boards', () => {
  const canvas = JSON.parse(read('docs/workbench.pen'));
  const boards = canvas.children.flatMap((p) => p.children);
  function instances(node) {
    return [
      node,
      ...(node.children ?? []).flatMap(instances),
      ...Object.values(node.descendants ?? {}).flatMap((change) =>
        (change.children ?? []).flatMap(instances),
      ),
    ];
  }
  const on = (id) => instances(boards.find((n) => n.id === id));
  const find = (id, master) => on(id).find((n) => n.ref === `ui:${master}`);
  for (const id of [
    'FCNn1',
    'l31VsX',
    'DLhc4',
    'storyFirst331',
    'storyFirst417',
    'localDraft',
  ]) {
    const shell = find(id, 'Workbench');
    for (const slot of ['Bar', 'Rail', 'Stage', 'Graph'])
      assert(
        shell?.descendants[`ui:${slot}`]?.children.length,
        `${id} missing ${slot}`,
      );
  }
  const source = (id) =>
    find(id, 'Textarea').descendants['ui:TextareaLabel'].content;
  assert(source('B2l59').length > 0);
  assert.equal(source('localDraft'), source('B2l59'));
  for (const id of ['pBmYf', 'R1yB5n', 'I3Nm0w', 'f1hGyz', 'J4xECm']) {
    const actions = find(id, 'Settings').descendants['ui:SettingsActions']
      .children;
    const labels = actions.map(
      (action) => action.descendants['ui:ButtonOutlineLabel'].content,
    );
    assert.equal(labels.includes('预览 config.json'), id !== 'I3Nm0w');
    assert.equal(
      labels.includes('刷新配置'),
      id === 'I3Nm0w' || id === 'f1hGyz',
    );
  }
});

test('compares semantic alias targets and scoped overrides, not only resolved colors', () => {
  assert.equal(color('#fff'), color('#ffffffff'));
  assert.equal(color('#64748b59'), color('rgb(100 116 139 / 35%)'));
  const contract = designContract(read('DESIGN.md'));
  const css =
    read('apps/desktop/src/renderer/styles.css') +
    '\n' +
    read('libs/desktop/ui-kit/src/tokens/dev-mode.css');
  const check = (value) =>
    checkDesignTokens(contract, value, contract.variables);
  assert.deepEqual(check(css), []);
  assert.match(
    check(
      css.replace(
        '--color-card: var(--color-surface)',
        '--color-card: var(--color-card)',
      ),
    ).join('\n'),
    /cyclic alias/,
  );
  assert.match(
    check(
      css.replace(
        '--color-card: var(--color-surface)',
        '--color-card: var(--color-missing)',
      ),
    ).join('\n'),
    /color-missing/,
  );
  assert.match(
    check(
      css.replace(
        '--color-card: var(--color-surface)',
        '--color-card: var(--color-primary-foreground)',
      ),
    )[0],
    /color-card/,
  );
  assert.match(
    check(
      css.replace(
        '--color-primary: var(--color-code-key)',
        '--color-primary: #fff',
      ),
    )[0],
    /contract-cel/,
  );
  assert.match(
    check(
      css.replace(
        'theme(categoryVisuals.context.stroke)',
        'theme(categoryVisuals.context.text)',
      ),
    )[0],
    /context-border/,
  );
});

test('detects a motion token drifting from the design contract', () => {
  const design = read('DESIGN.md');
  const css = read('apps/desktop/src/renderer/styles.css');
  const canvas = JSON.parse(read('docs/workbench.pen'));
  const { variables } = checkPencil(
    canvas,
    canvas.imports && JSON.parse(read('docs/ui.lib.pen')),
  );
  assert.deepEqual(checkMotionTokens(design, css, variables), []);
  const missing = { ...variables };
  delete missing['motion-duration-state-ms'];
  assert.match(
    checkMotionTokens(design, css, missing)[0],
    /motion-duration-state/,
  );
  assert.match(
    checkMotionTokens(
      design,
      css.replace('--duration-flow: 1100ms', '--duration-flow: 1s'),
      variables,
    )[0],
    /--duration-flow/,
  );
  assert.match(
    checkMotionTokens(design, css, {
      ...variables,
      'motion-ease-exit': { type: 'string', value: 'linear' },
    })[0],
    /motion-ease-exit/,
  );
});

test('passes when allowlist, frontmatter, Nx targets, covers, commands, mirrors, and sidebars align', () => {
  const errors = evaluateDocsDrift(sampleInputs());
  assert.deepEqual(errors, []);
});

test('Rule 1: blocks stray markdown files outside allowlisted roots', () => {
  assert.equal(isAllowedMarkdownPath('docs/internal/rfc.md'), true);
  assert.equal(isAllowedMarkdownPath('libs/evidence-schema/README.md'), true);
  assert.equal(isAllowedMarkdownPath('docs/stray-guide.md'), false);
  assert.equal(
    isAllowedMarkdownPath('libs/evidence-schema/HANDBOOK.md'),
    false,
  );
  assert.equal(isAllowedMarkdownPath('RANDOM_NOTE.md'), false);

  const input = sampleInputs();
  input.repoMarkdownPaths.push(
    'docs/new-stray.md',
    'libs/evidence-schema/NOTES.md',
  );
  const errors = evaluateDocsDrift(input);
  assert.ok(errors.some((e) => e.includes('"docs/new-stray.md"')));
  assert.ok(errors.some((e) => e.includes('"libs/evidence-schema/NOTES.md"')));
});

test('Rule 1: allows the generated desktop changelog but not arbitrary desktop docs', () => {
  const input = sampleInputs();
  input.repoMarkdownPaths.push('apps/desktop/CHANGELOG.md');
  assert.deepEqual(evaluateDocsDrift(input), []);
  assert.equal(isAllowedMarkdownPath('apps/desktop/NOTES.md'), false);
});

test('Rule 2: validates frontmatter schema and section matrix rules', () => {
  const input = sampleInputs();
  input.docPages.set('guide/quickstart.md', '# No frontmatter\n');
  input.docPages.set(
    'en/guide/quickstart.md',
    '---\ntitle: Quickstart\ndescription: Guide\ndocType: reference\n---\n',
  );
  input.docPages.set(
    'guide/missing-targets.md',
    '---\ntitle: 指南\ndescription: 缺 targets\ndocType: guide\n---\n',
  );
  input.docPages.set(
    'en/guide/missing-targets.md',
    '---\ntitle: Guide\ndescription: Missing targets\ndocType: guide\n---\n',
  );
  input.docPages.set(
    'how-to/exempt.md',
    '---\ntitle: 豁免\ndescription: 流程说明\ndocType: how-to\ntargetsExempt: true\n---\n',
  );
  input.docPages.set(
    'en/how-to/exempt.md',
    '---\ntitle: Exempt\ndescription: Process guide\ndocType: how-to\ntargetsExempt: true\n---\n',
  );
  input.sidebarLinks.root.push(
    '/guide/quickstart',
    '/guide/missing-targets',
    '/how-to/exempt',
  );
  input.sidebarLinks.en.push(
    '/en/guide/quickstart',
    '/en/guide/missing-targets',
    '/en/how-to/exempt',
  );

  const errors = evaluateDocsDrift(input);
  assert.ok(
    errors.some((e) =>
      e.includes('apps/docs/guide/quickstart.md: missing YAML frontmatter'),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes('docType="reference" does not match section "guide"'),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes('reference docs must declare both nxProjects and nxTargets'),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes('guide docs must declare at least 1 nxTargets entry'),
    ),
  );
  assert.ok(!errors.some((e) => e.includes('how-to/exempt.md')));
});

test('Rule 3 & Rule 4: catches unknown Nx projects/targets and dead covers patterns', () => {
  const input = sampleInputs();
  input.docPages.set(
    'libraries/evidence-schema.md',
    [
      '---',
      'title: evidence-schema',
      'description: Schema package',
      'docType: library',
      'nxProjects:',
      '  - wrong-project',
      'nxTargets:',
      '  - evidence-schema:missing-target',
      'covers:',
      '  - libs/evidence-schema/src/deleted.ts',
      '  - ../escape.ts',
      '---',
    ].join('\n'),
  );
  const errors = evaluateDocsDrift(input);
  assert.ok(
    errors.some((e) => e.includes('must declare exactly 1 nxProjects item')),
  );
  assert.ok(
    errors.some((e) => e.includes('unknown Nx project "wrong-project"')),
  );
  assert.ok(
    errors.some((e) =>
      e.includes('Nx target "evidence-schema:missing-target" does not exist'),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes(
        'covers pattern "libs/evidence-schema/src/deleted.ts" matches no files',
      ),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes('must be a repository-relative path without ".."'),
    ),
  );
});

test('Rule 5: validates fenced code block nx commands and ignores builtins/prose', () => {
  const parsed = parseFrontmatter(
    '---\ntitle: "A: B"\ndescription: \'C # keep\'\ndocType: concept # comment\n---\n',
  );
  assert.equal(parsed.data.title, 'A: B');
  assert.equal(parsed.data.description, 'C # keep');
  assert.equal(parsed.data.docType, 'concept');

  const commands = extractNxCommandsFromMarkdown(
    [
      'Prose mention: `pnpm nx fake-target fake-proj` is outside fences.',
      '```sh',
      'pnpm nx graph',
      'pnpm exec nx sync:check',
      'pnpm nx run-many --target=test',
      'pnpm nx test evidence-schema # comment',
      'nx run cli:build',
      'pnpm exec nx run-many -t lint,test -p evidence-schema',
      'pnpm nx bogus-target evidence-schema',
      '```',
    ].join('\n'),
  );
  assert.equal(commands.length, 5);
  assert.deepEqual(
    commands.map((c) => `${c.project}:${c.target}`),
    [
      'evidence-schema:test',
      'cli:build',
      'evidence-schema:lint',
      'evidence-schema:test',
      'evidence-schema:bogus-target',
    ],
  );

  const input = sampleInputs();
  input.readmeFiles.set(
    'libs/evidence-schema/README.md',
    '```sh\nnx run evidence-schema:removed\n```\n',
  );
  const errors = evaluateDocsDrift(input);
  assert.ok(
    errors.some((e) =>
      e.includes(
        'libs/evidence-schema/README.md:2 (`nx run evidence-schema:removed`): Nx target "evidence-schema:removed" does not exist',
      ),
    ),
  );
});

test('frontmatter preserves scalar lists and reports ambiguous fields in either YAML style', () => {
  for (const covers of [
    `covers: ['first,#.ts', 'second.ts'] # trailing comment`,
    `covers:\n  - 'first,#.ts' # item comment\n  - second.ts`,
  ]) {
    const block = [
      '---',
      'title: "A \\"quoted\\" title"',
      'description: >-',
      '  one line',
      '  folded onto the next',
      'targetsExempt: true',
      covers,
    ].join('\n');
    assert.deepEqual(parseFrontmatter(`${block}\n---`), {
      present: true,
      data: {
        title: 'A "quoted" title',
        description: 'one line folded onto the next',
        targetsExempt: true,
        covers: ['first,#.ts', 'second.ts'],
      },
      error: null,
    });
    assert.match(
      parseFrontmatter(`${block}\ncovers: []\n---`).error,
      /keys must be unique/i,
    );
  }
});

test('Rule 6: catches missing bilingual mirrors, metadata mismatches, orphan docs, and sidebar errors', () => {
  const input = sampleInputs();
  input.docPages.set(
    'en/libraries/evidence-schema.md',
    [
      '---',
      'title: evidence-schema',
      'description: Schema package',
      'docType: library',
      'nxProjects: [evidence-schema]',
      'nxTargets: [evidence-schema:build]',
      'covers: [libs/evidence-schema/src/index.ts]',
      '---',
    ].join('\n'),
  );
  input.docPages.set(
    'concepts/only-zh.md',
    '---\ntitle: 孤立页\ndescription: 缺英文与侧边栏\ndocType: concept\n---\n',
  );
  input.sidebarLinks.root.push('/concepts/broken-link');

  const errors = evaluateDocsDrift(input);
  assert.ok(
    errors.some((e) =>
      e.includes(
        'Bilingual metadata mismatch on "libraries/evidence-schema.md": nxTargets',
      ),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes(
        'Missing English mirror page "apps/docs/en/concepts/only-zh.md"',
      ),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes('Orphan documentation page "apps/docs/concepts/only-zh.md"'),
    ),
  );
  assert.ok(
    errors.some((e) =>
      e.includes(
        'VitePress root sidebar link "/concepts/broken-link" points to missing file',
      ),
    ),
  );
});

test('extractVitePressSidebarLinks ignores search.options.locales and parses root/en sidebars', () => {
  const configText = `
    export default defineConfig({
      themeConfig: {
        search: {
          provider: 'local',
          options: { locales: { root: { translations: {} }, en: { translations: {} } } }
        }
      },
      locales: {
        root: {
          themeConfig: {
            sidebar: [{ text: 'Guide', items: [{ text: 'Q', link: '/guide/quickstart' }] }]
          }
        },
        en: {
          themeConfig: {
            sidebar: [{ text: 'Guide', items: [{ text: 'Q', link: '/en/guide/quickstart' }] }]
          }
        }
      }
    });
  `;
  const misleading = "locales: {root: {sidebar: [{link: '/fake'}]}}";
  for (const prefix of [
    '',
    `/* ${misleading} */`,
    `// ${misleading}`,
    `const text = ${JSON.stringify(misleading)};`,
  ]) {
    assert.deepEqual(extractVitePressSidebarLinks(`${prefix}\n${configText}`), {
      root: ['/guide/quickstart'],
      en: ['/en/guide/quickstart'],
    });
  }
});

function createDocsWorkspace(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'docs-drift-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  mkdirSync(path.join(root, 'apps/docs/.vitepress'), { recursive: true });
  mkdirSync(path.join(root, 'apps/docs/concepts'), { recursive: true });
  mkdirSync(path.join(root, 'apps/docs/en/concepts'), { recursive: true });
  mkdirSync(path.join(root, 'libs/evidence-schema/src'), { recursive: true });

  writeFileSync(
    path.join(root, 'nx-graph.json'),
    JSON.stringify(sampleInputs().nxGraph),
  );
  writeFileSync(
    path.join(root, 'apps/docs/.vitepress/config.mts'),
    `export default { locales: { root: { themeConfig: { sidebar: [{ items: [{ link: '/concepts/a' }] }] } }, en: { themeConfig: { sidebar: [{ items: [{ link: '/en/concepts/a' }] }] } } } };`,
  );
  writeFileSync(
    path.join(root, 'apps/docs/index.md'),
    '---\nlayout: home\n---\n',
  );
  writeFileSync(
    path.join(root, 'apps/docs/en/index.md'),
    '---\nlayout: home\n---\n',
  );
  writeFileSync(
    path.join(root, 'apps/docs/concepts/a.md'),
    '---\ntitle: 概念\ndescription: 摘要\ndocType: concept\n---\n',
  );
  writeFileSync(
    path.join(root, 'apps/docs/en/concepts/a.md'),
    '---\ntitle: Concept\ndescription: Summary\ndocType: concept\n---\n',
  );

  return root;
}

const fixtureOptions = { nxGraphFile: 'nx-graph.json' };

test('runDocsDriftCheck verifies a temporary workspace fixture end-to-end', async (t) => {
  const root = createDocsWorkspace(t);
  const host = path.join(root, 'apps/desktop/out/check/resources/cli-host');
  mkdirSync(host, { recursive: true });
  writeFileSync(path.join(host, 'README.md'), '# Bundled CLI');
  assert.deepEqual(await runDocsDriftCheck(root, fixtureOptions), []);

  const hidden = path.join(root, 'apps/desktop/.untracked');
  mkdirSync(hidden);
  writeFileSync(path.join(hidden, 'stray.md'), '# Outside the allowlist');
  writeFileSync(
    path.join(root, 'apps/docs/concepts/a.md'),
    '---\ntitle: [broken\n---\n',
  );
  const errors = await runDocsDriftCheck(root, fixtureOptions);
  assert.ok(
    errors.some((error) => error.includes('apps/desktop/.untracked/stray.md')),
  );
  assert.ok(
    errors.some((error) => error.startsWith('apps/docs/concepts/a.md:')),
  );
});

test('Markdown discovery ignores non-Markdown files in .md directories and finds nested hidden Markdown', async (t) => {
  const root = createDocsWorkspace(t);
  const guide = path.join(root, 'apps/docs/concepts/guide.md');
  mkdirSync(guide);
  writeFileSync(path.join(guide, 'example.json'), '{}');
  writeFileSync(path.join(guide, 'example.MD'), '# Not a docs page');
  assert.deepEqual(await runDocsDriftCheck(root, fixtureOptions), []);

  writeFileSync(path.join(guide, '.hidden.md'), '# Missing frontmatter');
  const errors = await runDocsDriftCheck(root, fixtureOptions);
  assert.ok(
    errors.some((error) =>
      error.startsWith('apps/docs/concepts/guide.md/.hidden.md:'),
    ),
  );
});

test(
  'Markdown discovery ignores file and directory symlinks inside the site',
  { skip: process.platform === 'win32' },
  async (t) => {
    const root = createDocsWorkspace(t);
    const concepts = path.join(root, 'apps/docs/concepts');
    const elsewhere = path.join(root, 'external');
    mkdirSync(elsewhere);
    writeFileSync(path.join(elsewhere, 'broken.md'), '# Missing frontmatter');
    symlinkSync(
      path.join(elsewhere, 'broken.md'),
      path.join(concepts, 'linked.md'),
    );
    symlinkSync(elsewhere, path.join(concepts, 'linked-directory'));
    symlinkSync(
      path.join(elsewhere, 'missing.md'),
      path.join(concepts, 'dangling.md'),
    );
    assert.deepEqual(await runDocsDriftCheck(root, fixtureOptions), []);
  },
);

test(
  'Markdown discovery rejects unreadable site and repository directories',
  { skip: process.platform === 'win32' || process.getuid?.() === 0 },
  async (t) => {
    const root = createDocsWorkspace(t);
    const directories = ['apps/docs/concepts/private', 'libs/private'];
    for (const rel of directories) {
      const dir = path.join(root, rel);
      mkdirSync(dir);
      writeFileSync(path.join(dir, 'broken.md'), '# Missing frontmatter');
      chmodSync(dir, 0o000);
      try {
        await assert.rejects(runDocsDriftCheck(root, fixtureOptions), {
          code: 'EACCES',
          path: dir,
        });
      } finally {
        chmodSync(dir, 0o700);
        rmSync(dir, { recursive: true });
      }
    }
  },
);

test('Markdown discovery rejects a file in place of a workspace directory', async (t) => {
  const root = createDocsWorkspace(t);
  const dir = path.join(root, 'templates');
  writeFileSync(dir, 'Not a directory');
  await assert.rejects(runDocsDriftCheck(root, fixtureOptions), {
    code: 'ENOTDIR',
    path: dir,
  });
});

test('Markdown discovery ignores a file in place of the optional examples directory', async (t) => {
  const root = createDocsWorkspace(t);
  writeFileSync(path.join(root, 'examples'), 'External checkout unavailable');
  assert.deepEqual(await runDocsDriftCheck(root, fixtureOptions), []);
});

test('external example Markdown is outside the allowlist scan and cannot satisfy covers', async (t) => {
  const root = createDocsWorkspace(t);
  const external = path.join(root, 'examples', 'snapshot');
  mkdirSync(external, { recursive: true });
  writeFileSync(
    path.join(external, 'external-guide.md'),
    '# Missing frontmatter',
  );
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  execFileSync('git', ['add', 'examples/snapshot/external-guide.md'], {
    cwd: root,
  });

  mkdirSync(path.join(root, 'docs'));
  writeFileSync(
    path.join(root, 'docs/examples.md'),
    '# Built-in examples index',
  );
  for (const [locale, title] of [
    ['', '概念'],
    ['en/', 'Concept'],
  ]) {
    writeFileSync(
      path.join(root, `apps/docs/${locale}concepts/a.md`),
      `---\ntitle: ${title}\ndescription: Summary\ndocType: concept\ncovers:\n  - docs/examples*.md\n  - '**/external-guide.md'\n---\n`,
    );
  }

  assert.deepEqual(await runDocsDriftCheck(root, fixtureOptions), [
    'apps/docs/concepts/a.md: covers pattern "**/external-guide.md" matches no files in the repository.',
    'apps/docs/en/concepts/a.md: covers pattern "**/external-guide.md" matches no files in the repository.',
  ]);
});

test('repository documentation passes all anti-drift checks with zero errors', async () => {
  const rootDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname),
    '../..',
  );
  const errors = await runDocsDriftCheck(rootDir);
  assert.deepEqual(errors, []);
});
