import { execFileSync } from 'node:child_process';
import renderer from 'nx/release/changelog-renderer';

const productPaths = {
  cli: [
    'apps/cli/',
    'apps/desktop/starter-models/',
    'apps/desktop/delivery-resources.json',
    ':(exclude)libs/evidence-canvas-interaction/',
  ],
  desktop: ['apps/desktop/', 'libs/desktop/'],
};

// Nx collapses affectedProjects to '*' if a commit also touches a root file.
// Query the exact candidate commits in one batch, including deleted paths.
function matchingCommits(hashes, project) {
  if (!hashes.length) return new Set();
  const matches = execFileSync(
    'git',
    [
      'log',
      '--stdin',
      '--no-walk=unsorted',
      '--format=%h',
      '--',
      ...productPaths[project],
      'libs/evidence-*',
      ':(exclude)libs/evidence-evals/',
      ':(exclude)**/*.md',
    ],
    { input: hashes.join('\n') + '\n', encoding: 'utf8' },
  );
  return new Set(matches.trim().split('\n'));
}

export default class ProductChangelogRenderer extends renderer.default {
  filterChanges(changes, project) {
    const scoped = new Set();
    const hashes = [];
    for (const change of changes) {
      const products = change.scope
        .split(',')
        .map((scope) => scope.trim())
        .filter((scope) => Object.hasOwn(productPaths, scope));
      if (products.length) {
        if (products.includes(project)) scoped.add(change);
      } else {
        hashes.push(change.shortHash);
      }
    }
    const matches = matchingCommits(hashes, project);
    return changes.filter(
      (change) => scoped.has(change) || matches.has(change.shortHash),
    );
  }
}
