import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseDocument } from 'yaml';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
it('keeps teaching examples outside the pnpm and Nx project graphs', () => {
  const workspace = readFileSync(
    path.join(root, 'pnpm-workspace.yaml'),
    'utf8',
  );
  expect(parseDocument(workspace).toJS().packages).not.toContain('examples/**');
  const nx = JSON.parse(readFileSync(path.join(root, 'nx.json'), 'utf8'));
  for (const plugin of nx.plugins)
    expect(plugin.exclude).toContain('examples/**');
});
