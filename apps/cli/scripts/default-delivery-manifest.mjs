import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  cp,
  lstat,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const release = '.evidence/delivery/release';
const implementation = '.evidence/delivery/implementation';
const acceptance = '.evidence/acceptance';
const docs = '.evidence/delivery/docs';
export const openApi = `${release}/openapi.json`;
export const acceptancePlan = `${acceptance}/evidence-acceptance.json`;
export const brunoBinding = `${acceptance}/bruno-tool-binding.json`;
export const workflowStages = {
  '.github/workflows/evidence-contract-gate.yml': 'contract',
  '.github/workflows/evidence-acceptance.yml': 'acceptance',
  '.github/workflows/evidence-contract-fuzz.yml': 'contract-fuzz',
};

// Release oracle: authored separately from the product registry and renderers.
// Paths are project-relative on every platform, including in test evidence.
export const defaultDeliveryAssets = {
  openapi: [openApi],
  releaseMetadata: [
    `${release}/topology.json`,
    `${release}/interaction-map.json`,
    `${release}/delivery-status.json`,
  ],
  stories: [
    '.evidence/stories/stories.json',
    '.evidence/stories/story.md',
    '.evidence/stories/journeys.md',
  ],
  capabilityCards: [
    `${implementation}/manifest.json`,
    `${implementation}/protocol.json`,
    `${implementation}/domain-resources.json`,
    `${implementation}/triage.json`,
  ],
  tasks: [`${implementation}/plan.json`, `${implementation}/tasks.md`],
  interactions: [`${implementation}/interactions.md`],
  acceptancePlan: [
    acceptancePlan,
    `${acceptance}/evidence-output-digests.json`,
  ],
  binding: [brunoBinding, `${acceptance}/README.md`],
  bruno: [
    `${acceptance}/bruno.json`,
    `${acceptance}/collection.bru`,
    `${acceptance}/environments/test.bru`,
    `${acceptance}/00-smoke/folder.bru`,
    `${acceptance}/10-happy-path/folder.bru`,
    `${acceptance}/20-rule-counterexamples/folder.bru`,
    `${acceptance}/30-derived-neg/folder.bru`,
  ],
  documentation: [
    `${docs}/index.html`,
    `${docs}/reference.js`,
    `${docs}/scalar.js`,
    `${docs}/scalar.LICENSE.txt`,
  ],
  navigation: ['.evidence/INDEX.md', '.evidence/markdown.json'],
  workflows: Object.keys(workflowStages),
  agents: ['AGENTS.md'],
};

export const defaultDeliveryCases = [
  { id: 'no-config', authoredFlow: 'payment' },
  {
    id: 'legacy-config',
    authoredFlow: 'payment',
    config: {
      delivery: { auth: { scheme: 'header' } },
      acceptance: { timeoutMs: 5000 },
    },
  },
  { id: 'new-valid-model', authoredFlow: 'whole-shipment' },
];

export const modelManifest = '.evidence/model/model.json';
export const configFile = '.evidence/config.json';
const modelFixtures = new URL(
  '../../../libs/evidence-model-core/tests/fixtures/',
  import.meta.url,
);

/** Populate a new workspace; `initialize` may create it through packaged `init`. */
export async function prepareDefaultDeliveryCase(
  root,
  testCase,
  { initialize, target, modelId } = {},
) {
  const fresh = testCase.id === 'new-valid-model';
  const fixture = new URL(
    fresh
      ? 'regression/order-evolution/v1/.evidence/model/'
      : 'acceptance/procurement/.evidence/model/',
    modelFixtures,
  );
  await mkdir(root, { recursive: true });
  let initial;
  if (fresh && initialize) {
    await initialize(root);
    initial = JSON.parse(
      await readFile(path.join(root, modelManifest), 'utf8'),
    );
    await rm(path.join(root, '.evidence/model'), { recursive: true });
  }
  await cp(fileURLToPath(fixture), path.join(root, '.evidence/model'), {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  if (initial || modelId) {
    const file = path.join(root, modelManifest);
    const model = JSON.parse(await readFile(file, 'utf8'));
    await writeFile(
      file,
      `${JSON.stringify({ ...model, id: modelId ?? initial.id }, null, 2)}\n`,
    );
  }
  if (testCase.config) {
    const config = target
      ? {
          ...testCase.config,
          acceptance: { ...testCase.config.acceptance, targetHost: target },
        }
      : testCase.config;
    await writeFile(
      path.join(root, configFile),
      `${JSON.stringify(config, null, 2)}\n`,
      { flag: 'wx' },
    );
  }
}

const kinds = {
  [acceptancePlan]: 'AcceptancePlan',
  [brunoBinding]: 'BrunoToolBinding',
  [`${implementation}/manifest.json`]: 'ImplementationManifest',
  [`${implementation}/protocol.json`]: 'ImplementationProtocol',
  [`${implementation}/domain-resources.json`]: 'ImplementationDomainResources',
  [`${implementation}/triage.json`]: 'ImplementationTriage',
  [`${implementation}/plan.json`]: 'ImplementationPlan',
};

const navigation = [
  openApi,
  `${release}/topology.json`,
  `${release}/interaction-map.json`,
  '.evidence/stories/story.md',
  '.evidence/stories/journeys.md',
  `${implementation}/tasks.md`,
  `${implementation}/interactions.md`,
  `${implementation}/plan.json`,
  `${implementation}/manifest.json`,
  `${implementation}/triage.json`,
  `${acceptance}/README.md`,
  brunoBinding,
  `${docs}/index.html`,
];

export const hashBytes = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');

export async function snapshotFiles(
  root,
  directory = '',
  { includeWriteMetadata = false } = {},
) {
  const files = {};
  async function walk(relative) {
    for (const entry of await readdir(path.join(root, relative), {
      withFileTypes: true,
    })) {
      const file = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await walk(file);
      else {
        assert(entry.isFile(), `Expected a regular file: ${file}`);
        const absolute = path.join(root, file);
        const digest = hashBytes(await readFile(absolute));
        if (includeWriteMetadata) {
          const { ino, mtimeNs, ctimeNs } = await lstat(absolute, {
            bigint: true,
          });
          files[file] = `${digest}:${ino}:${mtimeNs}:${ctimeNs}`;
        } else {
          files[file] = digest;
        }
      }
    }
  }
  await walk(directory);
  return files;
}

const within = (base, file) => {
  assert(
    typeof file === 'string' && !file.includes('\\') && !file.includes(':'),
  );
  assert(
    file
      .split('/')
      .every((segment) => segment && segment !== '..' && segment !== '.'),
  );
  return `${base}/${file}`;
};

/** Assert a complete story-bearing default publication, then return comparable evidence. */
export async function assertDefaultDelivery(
  root,
  { workflows = true, agents = true, authoredFlow } = {},
) {
  const files = {};
  const read = async (file, text = true) => {
    const known = Object.hasOwn(files, file);
    if (known && !text) return;
    const absolute = path.join(root, file);
    if (!known)
      assert(
        (await lstat(absolute)).isFile(),
        `Expected a regular file: ${file}`,
      );
    const bytes = await readFile(absolute);
    assert(bytes.length > 0, `Empty default asset: ${file}`);
    if (!known) files[file] = hashBytes(bytes);
    if (text) return bytes.toString('utf8');
  };
  for (const [key, paths] of Object.entries(defaultDeliveryAssets)) {
    if ((key === 'workflows' && !workflows) || (key === 'agents' && !agents))
      continue;
    for (const file of paths) await read(file, false);
  }
  const json = async (file) => {
    const value = JSON.parse(await read(file));
    if (kinds[file]) assert.equal(value.kind, kinds[file], file);
    return value;
  };

  // Only one OpenAPI entry and no split or external schema references.
  const contract = await json(openApi);
  assert.match(contract.openapi, /^3\.1\./);
  const releaseFiles = await snapshotFiles(root, release);
  assert.deepEqual(
    Object.keys(releaseFiles).sort(),
    [
      ...defaultDeliveryAssets.openapi,
      ...defaultDeliveryAssets.releaseMetadata,
    ].sort(),
  );
  const references = [];
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.$ref === 'string') references.push(value.$ref);
    for (const child of Object.values(value)) visit(child);
  }
  visit(contract);
  assert(
    references.length > 0 && references.every((ref) => ref.startsWith('#/')),
    'OpenAPI must be self-contained',
  );
  const operations = new Map();
  for (const [route, methods] of Object.entries(contract.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (operation.operationId)
        operations.set(operation.operationId, [method.toUpperCase(), route]);
    }
  }
  assert(operations.size > 0, 'Expected documented API operations');

  const { data: plan, source: planSource } = await json(acceptancePlan);
  const { data: binding, source: bindingSource } = await json(brunoBinding);
  const manifest = await json(`${implementation}/manifest.json`);
  assert.deepEqual(bindingSource, planSource);
  assert.deepEqual(manifest.source, planSource);
  assert.equal(binding.planDigest, manifest.data.planDigest);
  assert.equal(binding.environmentFile, 'environments/test.bru');
  assert(binding.environmentPlaceholders.includes('host'));
  const environment = await read(`${acceptance}/environments/test.bru`);
  assert.match(environment, /\bhost\s*:/);
  assert.match(
    await read(`${acceptance}/README.md`),
    /official Bruno CLI 4\.3\.0/,
  );
  assert(
    plan.flows.some(
      ({ origin, id }) =>
        origin === 'authored' && (!authoredFlow || authoredFlow === id),
    ),
    `Missing authored acceptance flow: ${authoredFlow ?? '(any)'}`,
  );
  assert.deepEqual(
    binding.flows.map(({ flowId, tier }) => [flowId, tier]),
    plan.flows.map(({ id, tier }) => [id, tier]),
  );
  const byOccurrence = new Map();
  const obligations = {};
  for (const obligation of plan.obligations) {
    const { obligationId, flowId, occurrenceId } = obligation;
    const key = JSON.stringify([flowId, occurrenceId]);
    if (!byOccurrence.has(key)) byOccurrence.set(key, []);
    byOccurrence.get(key).push(obligationId);
    assert(
      !Object.hasOwn(obligations, obligationId),
      `Duplicate obligation: ${obligationId}`,
    );
    obligations[obligationId] = obligation;
  }
  assert(plan.obligations.some(({ assertion }) => assertion.kind === 'status'));
  assert(plan.obligations.some(({ assertion }) => assertion.kind === 'schema'));
  let request;
  for (const [flowIndex, flow] of binding.flows.entries()) {
    assert.deepEqual(
      flow.steps.map(({ occurrenceId }) => occurrenceId),
      plan.flows[flowIndex].steps.map(({ occurrenceId }) => occurrenceId),
    );
    if (flow.entry.status === 'available') {
      for (const file of flow.entry.configFiles)
        await read(within(acceptance, file), false);
      for (const name of flow.entry.requestFiles) {
        const file = within(acceptance, `${flow.entry.folder}/${name}`);
        await read(file, false);
        request ??= file;
      }
    }
    for (const step of flow.steps) {
      const key = JSON.stringify([flow.flowId, step.occurrenceId]);
      const prefix = `${encodeURIComponent(flow.flowId)}/${encodeURIComponent(step.occurrenceId)}/`;
      const expected = byOccurrence.get(key) ?? [];
      assert.deepEqual(
        step.obligations.toSorted(),
        expected
          .map((id) => {
            assert(id.startsWith(prefix), `Invalid obligation identity: ${id}`);
            return id.slice(prefix.length);
          })
          .sort(),
        `Bruno obligation coverage: ${key}`,
      );
      const native = expected.filter(
        (id) =>
          flow.entry.status === 'native-only' ||
          obligations[id].requires.some((capability) =>
            [
              'response.poll',
              'response.schema',
              'response.location',
              'response.identity',
            ].includes(capability),
          ),
      );
      assert.deepEqual(
        step.unsupported.toSorted(),
        native.map((id) => id.slice(prefix.length)).sort(),
        `Native-only obligation coverage: ${key}`,
      );
      byOccurrence.delete(key);
    }
  }
  assert.equal(
    byOccurrence.size,
    0,
    'All acceptance obligations must locate a bound occurrence',
  );
  assert(request, 'Expected at least one runnable Bruno request');

  let card;
  assert.equal(manifest.data.openApi.file, 'openapi.json');
  assert.equal(manifest.data.openApi.byteDigest, `sha256:${files[openApi]}`);
  assert.deepEqual(
    Object.keys(binding.bySlice).sort(),
    manifest.data.slices.map(({ sliceKey }) => sliceKey).sort(),
    'Bruno must provide navigation for every capability card',
  );
  const cardObligations = new Set();
  for (const slice of manifest.data.slices) {
    const file = within(implementation, slice.file);
    assert.match(slice.file, /^slices\/[^/]+\.json$/);
    const document = await json(file);
    assert.equal(document.kind, 'ImplementationSlice');
    assert.equal(document.data.sliceKey, slice.sliceKey);
    assert.equal(slice.byteDigest, `sha256:${files[file]}`);
    for (const operation of document.data.operations) {
      assert.deepEqual(operations.get(operation.operationId), [
        operation.method,
        operation.path,
      ]);
    }
    const bound = binding.bySlice[slice.sliceKey];
    assert.equal(
      bound.cases.length,
      document.data.cases.length,
      slice.sliceKey,
    );
    for (const [index, item] of document.data.cases.entries()) {
      const [flowIndex, stepIndex] = bound.cases[index].binding;
      const flow = binding.flows[flowIndex];
      const step = flow?.steps[stepIndex];
      const pair = [item.flowId, item.occurrenceId];
      assert.deepEqual(
        [flow?.flowId, step?.occurrenceId],
        pair,
        slice.sliceKey,
      );
      if (flow.entry.status === 'available') {
        const file = flow.entry.requestFiles[step.requestCount - 1];
        const command = bound.prefixCommands[JSON.stringify(pair)];
        assert(
          file &&
            command?.includes(flow.entry.folder) &&
            command.includes(`/${file}`),
          `Missing Bruno prefix command for ${pair.join('/')}`,
        );
      }
      for (const obligation of item.obligations) {
        assert.deepEqual(obligation, obligations[obligation.obligationId]);
        cardObligations.add(obligation.obligationId);
      }
    }
    card ??= file;
  }
  assert(
    card && cardObligations.size > 0,
    'Expected capability cards with acceptance obligations',
  );
  const digestsFile = `${acceptance}/evidence-output-digests.json`;
  const acceptanceFiles = await snapshotFiles(root, acceptance);
  delete acceptanceFiles[digestsFile];
  const expectedAcceptanceFiles = Object.fromEntries(
    Object.entries(await json(digestsFile)).map(([file, digest]) => [
      within(acceptance, file),
      digest,
    ]),
  );
  assert.deepEqual(acceptanceFiles, expectedAcceptanceFiles);
  for (const file of Object.keys(acceptanceFiles)) {
    if (Object.hasOwn(files, file)) continue;
    // Bruno appends independent collection-summary requests after ordered flows.
    assert.match(
      file,
      /^\.evidence\/acceptance\/[^/]+\/[^/]+\/\d+-[^/]+\.bru$/,
    );
    assert.match(await read(file), /evidenceChecks\.summary\(/);
  }
  assert.deepEqual(
    await snapshotFiles(root, implementation),
    Object.fromEntries(
      Object.entries(files).filter(([file]) =>
        file.startsWith(`${implementation}/`),
      ),
    ),
  );

  const index = await read('.evidence/INDEX.md');
  for (const file of navigation)
    assert(index.includes(file), `Workspace index is missing ${file}`);
  if (agents) assert((await read('AGENTS.md')).includes('.evidence/INDEX.md'));
  assert.match(await read(`${implementation}/tasks.md`), /\bslices\//);
  const interactions = await read(`${implementation}/interactions.md`);
  assert.match(interactions, /^# \S+/m);
  assert(
    [...operations.keys()].some((id) => interactions.includes(`\`${id}\``)),
    'Interaction guide must locate at least one published operation',
  );
  const html = await read(`${docs}/index.html`);
  assert.deepEqual(
    JSON.parse(
      html.match(
        /<script type="application\/json" id="openapi">([\s\S]*?)<\/script>/,
      )?.[1],
    ),
    contract,
    'Offline documentation embeds the same contract',
  );
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(
    ([, source]) => source,
  );
  assert.deepEqual(scripts, ['./scalar.js', './reference.js']);
  const status = await json(`${release}/delivery-status.json`);
  assert.equal(status.outputs['openapi.json'], files[openApi]);
  assert.deepEqual(
    status.documentation,
    Object.fromEntries(
      defaultDeliveryAssets.documentation.map((file) => [
        path.basename(file),
        files[file],
      ]),
    ),
  );
  if (workflows) {
    for (const [file, stage] of Object.entries(workflowStages)) {
      const workflow = await read(file);
      assert.match(workflow, /^name: Evidence /m);
      assert.match(workflow, /^on:/m);
      assert.match(workflow, /^jobs:/m);
      assert.match(workflow, new RegExp(`evidence verify ${stage}\\s`));
      assert.match(workflow, /\.evidence-cli-version/);
      assert.doesNotMatch(workflow, /@@/);
    }
  }
  const summary = {
    model: contract.info.title,
    endpoints: operations.size,
    flows: plan.flows.length,
    steps: plan.flows.reduce((total, flow) => total + flow.steps.length, 0),
    authored: plan.flows.filter(({ origin }) => origin === 'authored').length,
    ruleCounterexamples: plan.flows.filter(
      ({ origin }) => origin === 'rule_counterexample',
    ).length,
    derived: plan.flows.filter(({ origin }) => origin === 'derived').length,
    cards: manifest.data.slices.length,
    obligations: plan.obligations.length,
  };
  return {
    files,
    summary,
    navigation,
    obligations,
    examples: { card, request },
  };
}
