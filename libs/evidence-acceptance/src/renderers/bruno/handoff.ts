import {
  implementationOccurrenceKey,
  implementationSliceKeySchema,
  implementationSliceSchema,
} from '@evidence/acceptance-compiler/implementation';
import { equalJsonData, readContract } from '@evidence/schema';
import { implementationByteDigest } from '../../implementationArtifacts.js';
import { implementationManifestSchema } from '../../implementationManifest.js';
import { readBrunoSlice, type ResolvedBrunoSlice } from './brunoSlices.js';
import {
  brunoCommonFiles,
  type BrunoOccurrenceBinding,
} from './brunoToolBindingSchema.js';
import {
  brunoToolBindingSchema,
  type BrunoToolBinding,
} from './packedBrunoBindings.js';

interface HandoffPublication {
  implementationFiles: Readonly<Record<string, string>>;
  acceptanceFiles: Readonly<Record<string, string>>;
}

function requiredFile(files: Readonly<Record<string, string>>, path: string) {
  if (!Object.hasOwn(files, path))
    throw new Error(`HANDOFF_ASSET_MISSING: ${path}`);
  return files[path]!;
}

const markdown = (text: string) =>
  text.replace(
    /[&<>|`\\*_~[\]\r\n]/g,
    (character) => `&#${character.charCodeAt(0)};`,
  );

function handoffReadme(
  sliceKey: string,
  slice: ResolvedBrunoSlice,
  { environmentFile, isolation, limitations }: BrunoToolBinding['data'],
) {
  const entries = new Map<
    string,
    { occurrence: BrunoOccurrenceBinding; uses: Set<string> }
  >();
  function add(occurrence: BrunoOccurrenceBinding, use: string) {
    const key = implementationOccurrenceKey(occurrence);
    const existing = entries.get(key);
    if (existing) existing.uses.add(use);
    else entries.set(key, { occurrence, uses: new Set([use]) });
  }
  for (const {
    binding,
    detailReads,
    inPlaceNegatives,
    otherNegatives,
  } of slice.cases) {
    add(binding, binding.negativeOf ? 'Negative case' : 'Case');
    for (const read of detailReads) add(read, 'Detail read');
    for (const negative of inPlaceNegatives) add(negative, 'Negative case');
    for (const negative of otherNegatives) add(negative, 'Negative case');
  }
  for (const prefix of slice.prefixes) add(prefix, 'Regression prefix');

  const commands: string[] = [];
  for (const { occurrence, uses } of entries.values()) {
    const {
      flowId,
      occurrenceId,
      method,
      path,
      entry,
      unsupportedObligationIds,
    } = occurrence;
    commands.push(
      `### ${[...uses].join(' / ')} · ${markdown(flowId)} · ${markdown(occurrenceId)}`,
      '',
      `${method} ${markdown(path)}`,
      '',
    );
    if (entry.status === 'available') {
      commands.push(
        '```sh',
        `bru run ${entry.prefixFiles.join(' ')} --env ${slice.environment} --sandbox safe --bail --env-var "host=$BRUNO_TEST_HOST"`,
        '```',
        '',
      );
    } else commands.push(markdown(entry.reason), '');
    if (unsupportedObligationIds.length)
      commands.push(
        'Formal acceptance required for these obligations.',
        '',
        ...unsupportedObligationIds.map((id) => `- ${markdown(id)}`),
        '',
      );
  }

  return [
    '# Bruno handoff',
    '',
    `Open [slice.json](slice.json) for the business inputs, prerequisites, expected outcomes and source references for \`${sliceKey}\`.`,
    '',
    '## Run a case',
    '',
    'Use the official Bruno CLI 4.3.0. Run a command below from this directory against a test service. Set `BRUNO_TEST_HOST` to its origin, for example `http://127.0.0.1:8080`.',
    '',
    `The published [environment](${environmentFile}) carries the scenario clocks and local credential placeholders. Supply credentials used in the request headers with \`--env-var "<Bruno variable>=$LOCAL_TEST_CREDENTIAL"\`. Use independent identities for the primary and foreign slots.`,
    '',
    markdown(isolation),
    '',
    ...(slice.noEntryReason ? [markdown(slice.noEntryReason), ''] : []),
    markdown(slice.formalAcceptance),
    '',
    ...commands,
    '## Troubleshooting',
    '',
    '- Missing navigation link, unbound URI variable or missing ETag. Run the exact ordered prefix and inspect the preceding response for the required link, identity or ETag.',
    '- Unexpected 409 across independent cases. Reset the test ledger and reload its seeds before starting the next case.',
    '- Unexpected 401 or 403. Check the test origin, acting role and credential in the failed request. For a negative case, check the expected problem type and field pointer in the card.',
    '- No requests executed. Start in this directory and use the exact command for the selected occurrence.',
    ...limitations.map((limit) => `- ${markdown(limit)}`),
    '',
  ].join('\n');
}

function sameOccurrences(
  expected: readonly Pick<
    BrunoOccurrenceBinding,
    'flowId' | 'occurrenceId' | 'routeId'
  >[],
  actual: readonly BrunoOccurrenceBinding[],
): boolean {
  return (
    expected.length === actual.length &&
    expected.every((item, index) => {
      const occurrence = actual[index]!;
      return (
        item.flowId === occurrence.flowId &&
        item.occurrenceId === occurrence.occurrenceId &&
        item.routeId === occurrence.routeId
      );
    })
  );
}

/** Select one file closure from a publication already verified against its model. */
export function renderBrunoSliceHandoff(
  sliceKey: string,
  { implementationFiles, acceptanceFiles }: HandoffPublication,
): ReadonlyMap<string, string> {
  if (!implementationSliceKeySchema.safeParse(sliceKey).success)
    throw new Error(`HANDOFF_SLICE_KEY: ${sliceKey}`);
  const manifest = readContract(
    implementationManifestSchema,
    JSON.parse(requiredFile(implementationFiles, 'manifest.json')),
    'HANDOFF_MANIFEST_SHAPE',
  );
  const cardEntry = manifest.data.slices.find(
    (entry) => entry.sliceKey === sliceKey,
  );
  if (!cardEntry) throw new Error(`HANDOFF_SLICE_NOT_FOUND: ${sliceKey}`);
  const cardBytes = requiredFile(implementationFiles, cardEntry.file);
  if (implementationByteDigest(cardBytes) !== cardEntry.byteDigest)
    throw new Error(`HANDOFF_ASSET_BYTES: ${cardEntry.file}`);
  const brunoProduct = manifest.data.products['bruno.collection'];
  if (!brunoProduct) throw new Error('HANDOFF_BRUNO_PRODUCT_MISSING');
  function readBrunoFile(path: string) {
    const bytes = requiredFile(acceptanceFiles, path);
    if (implementationByteDigest(bytes) !== brunoProduct!.files[path])
      throw new Error(`HANDOFF_ASSET_BYTES: ${path}`);
    return bytes;
  }
  const card = readContract(
    implementationSliceSchema,
    JSON.parse(cardBytes),
    'HANDOFF_CARD_SHAPE',
  );
  const binding = readContract(
    brunoToolBindingSchema,
    JSON.parse(readBrunoFile('bruno-tool-binding.json')),
    'HANDOFF_BINDING_SHAPE',
  );
  const slice = readBrunoSlice(binding, sliceKey);
  if (
    !slice ||
    card.data.sliceKey !== sliceKey ||
    card.source.modelId !== manifest.source.modelId ||
    card.source.contentDigest !== cardEntry.semanticDigest ||
    !equalJsonData(binding.source, manifest.source) ||
    binding.data.planDigest !== manifest.data.planDigest ||
    !sameOccurrences(
      card.data.cases.map(({ flowId, occurrenceId, step }) => ({
        flowId,
        occurrenceId,
        routeId: step.route.id,
      })),
      slice.cases.map(({ binding }) => binding),
    ) ||
    !sameOccurrences(card.data.derivedPrefixes, slice.prefixes)
  )
    throw new Error(`HANDOFF_SLICE_BINDING: ${sliceKey}`);

  const paths = new Set<string>(brunoCommonFiles);
  for (const { entry } of slice.flows) {
    if (entry.status !== 'available') continue;
    for (const file of entry.configFiles) paths.add(file);
    for (const file of entry.requestFiles) paths.add(`${entry.folder}/${file}`);
  }
  const files = new Map<string, string>([
    ['slice.json', cardBytes],
    ['README.md', handoffReadme(sliceKey, slice, binding.data)],
  ]);
  for (const path of paths) files.set(path, readBrunoFile(path));
  return files;
}
