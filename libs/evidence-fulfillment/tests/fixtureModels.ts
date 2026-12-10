import { parseModelSourceFiles } from '@evidence/model-core';

const fixtureFiles = import.meta.glob<string>(
  [
    '../../../examples/{column-subscription,commodity-rfp}/.evidence/model/**/*.json',
    '../../evidence-model-core/tests/fixtures/acceptance/home-renovation/.evidence/model/**/*.json',
    '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model/**/*.json',
    '../../evidence-model-core/tests/fixtures/models/shared-evidence-performance/**/*.json',
  ],
  { query: '?raw', import: 'default' },
);

export async function readFixtureModel(prefix: string) {
  const files = Object.entries(fixtureFiles).filter(([path]) =>
    path.startsWith(prefix),
  );
  return parseModelSourceFiles(
    await Promise.all(
      files.map(async ([path, load]) => ({
        path: path.slice(prefix.length),
        content: await load(),
      })),
    ),
  );
}
