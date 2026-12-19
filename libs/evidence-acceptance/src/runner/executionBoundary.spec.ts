import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it('keeps the acceptance executor independent of workspaces and credential discovery', () => {
  const files = readdirSync(import.meta.dirname, {
    recursive: true,
    encoding: 'utf8',
  }).filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'));
  expect(files).toContain('index.ts');
  for (const name of files) {
    const code = readFileSync(resolve(import.meta.dirname, name), 'utf8');
    expect(code, name).not.toMatch(
      /@evidence\/(runtime|delivery-pipeline|model-io)|node:(fs|path)|suite\/io|readAcceptanceSuite|readPublishedContract|loadModel|readWorkspaceConfig/,
    );
    // Interactive debug sessions have a separate credential resolver.
    if (name !== 'chainSession.ts')
      expect(code, name).not.toMatch(/process\.env/);
  }
});
