import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import ProductChangelogRenderer from './changelog-renderer.mjs';

it('keeps product notes, breaking changes and credits in the right changelog', async (t) => {
  const original = process.cwd();
  const repo = mkdtempSync(path.join(tmpdir(), 'product-notes-'));
  t.after(() => {
    process.chdir(original);
    rmSync(repo, { recursive: true, force: true });
  });
  process.chdir(repo);
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'commit.gpgSign', 'false');
  function change(scope, description, ...files) {
    for (const file of files) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, description);
    }
    git('add', '--', ...files);
    git('commit', '-qm', description);
    return {
      type: 'fix',
      scope,
      description,
      shortHash: git('rev-parse', '--short', 'HEAD'),
      affectedProjects: '*',
    };
  }
  const changes = [
    {
      ...change('desktop', 'new window', 'libs/evidence-runtime/editor.ts'),
      isBreaking: true,
      authors: [{ name: 'Window Author' }],
    },
    change('cli', 'terminal flags', 'pnpm-lock.yaml'),
    change('cli,desktop', 'joint release', 'package.json'),
    change('canvas', 'zoom', 'libs/evidence-canvas-interaction/view.ts'),
    change('', 'panels', 'libs/desktop/ui-kit/panel.ts', 'pnpm-lock.yaml'),
    change('', 'arguments', 'apps/cli/src/args.ts', 'README.md'),
    change('runtime', 'session fix', 'libs/evidence-runtime/session.ts'),
    change('', 'templates', 'apps/desktop/starter-models/blank.json'),
    change('', 'both apps', 'apps/cli/src/a.ts', 'apps/desktop/src/a.ts'),
    change('infra', 'unrelated', 'nx.json', 'libs/evidence-evals/suite.ts'),
  ];
  const render = (project) =>
    new ProductChangelogRenderer({
      project,
      changes,
      changelogEntryVersion: '0.1.1',
      changelogRenderOptions: { authors: true },
      conventionalCommitsConfig: {
        types: { fix: { changelog: { title: 'Fixes' } } },
      },
      remoteReleaseClient: { getRemoteRepoData: () => null },
    }).render();
  const cli = await render('cli');
  const desktop = await render('desktop');
  for (const note of [
    'new window',
    'Window Author',
    'Breaking Changes',
    'panels',
    'zoom',
  ]) {
    assert.ok(desktop.includes(note), note);
    assert.ok(!cli.includes(note), note);
  }
  for (const note of ['terminal flags', 'arguments']) {
    assert.ok(cli.includes(note), note);
    assert.ok(!desktop.includes(note), note);
  }
  for (const notes of [cli, desktop]) {
    for (const note of [
      'joint release',
      'session fix',
      'templates',
      'both apps',
    ])
      assert.equal(notes.split(note).length - 1, 1, note);
    assert.doesNotMatch(notes, /unrelated/);
  }
});
