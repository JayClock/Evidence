import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  checkMotionTokens,
  evaluateDocsDrift,
  extractNxCommandsFromMarkdown,
  extractVitePressSidebarLinks,
  isAllowedMarkdownPath,
  parseFrontmatter,
  runDocsDriftCheck,
} from './check-docs-drift.mjs';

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

test('detects a motion token drifting from the design contract', () => {
  const read = (file) =>
    readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
  const design = read('DESIGN.md');
  const css = read('apps/desktop/src/renderer/styles.css');
  const { variables } = JSON.parse(read('docs/workbench.pen'));
  assert.deepEqual(checkMotionTokens(design, css, variables), []);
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
      'pnpm nx run-many --target=test --all',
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

test('runDocsDriftCheck verifies a temporary workspace fixture end-to-end', async (t) => {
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

  const errors = await runDocsDriftCheck(root, {
    nxGraphFile: 'nx-graph.json',
  });
  assert.deepEqual(errors, []);
});

test('repository documentation passes all anti-drift checks with zero errors', async () => {
  const rootDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname),
    '../..',
  );
  const errors = await runDocsDriftCheck(rootDir);
  assert.deepEqual(errors, []);
});
