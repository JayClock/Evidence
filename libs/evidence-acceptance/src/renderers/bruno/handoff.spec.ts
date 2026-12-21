import { beforeAll, expect, it } from 'vitest';
import { buildAcceptancePlan } from '@evidence/acceptance-compiler';
import { loadExample } from '../../../tests/support/fulfillmentExamples.js';
import { projectImplementationArtifacts } from '../../extensions.js';
import {
  implementationByteDigest,
  type ImplementationArtifacts,
} from '../../implementationArtifacts.js';
import { renderBrunoSliceHandoff } from './handoff.js';
import type { BrunoToolBinding } from './packedBrunoBindings.js';

let publication: ImplementationArtifacts;
let sliceKey: string;

beforeAll(async () => {
  const fixture = await loadExample('commodity-rfp');
  publication = projectImplementationArtifacts({
    model: fixture.document,
    delivery: fixture.snapshot,
    plan: buildAcceptancePlan(
      fixture.document,
      fixture.projection,
      { kind: 'workspace' },
      fixture.deliveryPolicy,
    ),
  });
  sliceKey = publication.manifest.data.slices.find(({ operations }) =>
    operations.some(
      ({ method, path }) => method === 'POST' && path === '/commodity-orders',
    ),
  )!.sliceKey;
});

it('copies unchanged request prefixes, independent detail reads and negative cases for both signing entries', () => {
  const bundle = renderBrunoSliceHandoff(sliceKey, {
    implementationFiles: publication.files,
    acceptanceFiles: publication.acceptanceFiles,
  });
  const readme = bundle.get('README.md')!;
  expect(bundle.get('slice.json')).toBe(
    publication.files[`slices/${sliceKey}.json`],
  );
  expect(readme).toContain('## Troubleshooting');
  expect(readme).toContain('### Case · direct-order · direct-order#sign');
  expect(readme).toContain(
    '### Case · order-from-quotation · order-from-quotation#sign',
  );
  expect(readme).toContain('### Detail read · direct-order');
  expect(readme).toContain('### Detail read · order-from-quotation');
  expect(readme).toContain('input-forbidden-field-total&#95;amount&#95;minor');
  expect(bundle.has('bruno-tool-binding.json')).toBe(false);
  for (const file of ['bruno.json', 'collection.bru', 'environments/test.bru'])
    expect(bundle.get(file)).toBe(publication.acceptanceFiles[file]);

  const commands = readme.match(/^bru run .+$/gm)!;
  expect(commands).toContain(
    'bru run 00-smoke/flow-002/001-sign.bru --env test --sandbox safe --bail --env-var "host=$BRUNO_TEST_HOST"',
  );
  expect(commands).toContain(
    'bru run 10-happy-path/flow-002/001-inquire.bru 10-happy-path/flow-002/002-discover.bru 10-happy-path/flow-002/003-quote.bru 10-happy-path/flow-002/004-discover.bru 10-happy-path/flow-002/005-sign.bru --env test --sandbox safe --bail --env-var "host=$BRUNO_TEST_HOST"',
  );
  const requested = new Set(
    commands.flatMap((command) =>
      command.split(' --env ')[0]!.slice('bru run '.length).split(' '),
    ),
  );
  for (const file of requested)
    expect(bundle.get(file)).toBe(publication.acceptanceFiles[file]);
  const bundledRequests = [...bundle.keys()].filter((file) =>
    /\/\d+-[^/]+\.bru$/.test(file),
  );
  expect(new Set(bundledRequests)).toEqual(requested);
  expect(
    Object.keys(publication.acceptanceFiles).some(
      (file) => /^\d.*\/\d+-[^/]+\.bru$/.test(file) && !bundle.has(file),
    ),
  ).toBe(true);
});

it('rejects a missing prerequisite and a mapping that exchanges case identities', () => {
  const acceptanceFiles = { ...publication.acceptanceFiles };
  const absent = '10-happy-path/flow-002/003-quote.bru';
  delete acceptanceFiles[absent];
  const implementationFiles = { ...publication.files };
  const input = { implementationFiles, acceptanceFiles };
  expect(() => renderBrunoSliceHandoff(sliceKey, input)).toThrow(
    `HANDOFF_ASSET_MISSING: ${absent}`,
  );
  acceptanceFiles[absent] = publication.acceptanceFiles[absent]!;

  const bindingPath = 'bruno-tool-binding.json';
  const binding: BrunoToolBinding = JSON.parse(acceptanceFiles[bindingPath]!);
  const cases = binding.data.bySlice[sliceKey]!.cases;
  [cases[0]!.binding, cases[1]!.binding] = [
    cases[1]!.binding,
    cases[0]!.binding,
  ];
  acceptanceFiles[bindingPath] = JSON.stringify(binding);
  const manifest = structuredClone(publication.manifest);
  manifest.data.products['bruno.collection']!.files[bindingPath] =
    implementationByteDigest(acceptanceFiles[bindingPath]!);
  implementationFiles['manifest.json'] = JSON.stringify(manifest);
  expect(() => renderBrunoSliceHandoff(sliceKey, input)).toThrow(
    `HANDOFF_SLICE_BINDING: ${sliceKey}`,
  );
});
