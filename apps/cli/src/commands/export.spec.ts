import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  existsSync,
  rmSync,
  writeFileSync,
  symlinkSync,
  statSync,
  mkdirSync,
  realpathSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  readAcceptanceSuite,
  validateImplementationManifest,
  validateImplementationSlice,
} from '@evidence/acceptance';
import {
  initializeWorkspace,
  readModelDirectory,
  workspacePaths,
  writeModelDirectory,
  writeWorkspaceConfig,
  readWorkspaceConfig,
} from '@evidence/model-io';
import { digestBytes, prettyCanonicalJson } from '@evidence/schema';
import { dispatch } from '../router.js';

const source = fileURLToPath(
  new URL(
    '../../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    import.meta.url,
  ),
);
let root: string;
let paths: ReturnType<typeof workspacePaths>;
let implementationDir: string;
beforeEach(async () => {
  root = realpathSync(mkdtempSync(path.join(tmpdir(), 'evidence-export-')));
  paths = await initializeWorkspace(
    root,
    (await readModelDirectory(source)).document,
  );
  implementationDir = path.join(paths.delivery, 'implementation');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const context = () => ({
  cwd: root,
  stdout: () => undefined,
  stderr: () => undefined,
  color: false,
});

it.each(['full', 'openapi', 'tests'])(
  'rebuilds %s Markdown from JSON alone and rejects broken inputs before writing',
  async (scope) => {
    const args = scope === 'full' ? [] : [`--${scope}`];
    expect(await dispatch(['export', ...args], context())).toBe(0);
    const offline = path.join(root, 'offline');
    const manifest = '.evidence/markdown.json';
    const {
      data: { inputs },
    } = JSON.parse(readFileSync(path.join(root, manifest), 'utf8'));
    const copy = (file: string) => {
      const target = path.join(offline, file);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, readFileSync(path.join(root, file)));
    };
    for (const file of [manifest, ...Object.keys(inputs)]) copy(file);
    const errors: string[] = [];
    const rebuild = () =>
      dispatch(['render', '--workspace', offline], {
        ...context(),
        stderr: (msg) => errors.push(msg),
      });
    const agentFile = path.join(offline, 'AGENTS.md');
    writeFileSync(agentFile, 'Keep my instructions.\n\n');
    expect(await rebuild(), errors.join('\n')).toBe(0);
    expect(readFileSync(agentFile, 'utf8')).toBe(
      'Keep my instructions.\n\n' +
        readFileSync(path.join(root, 'AGENTS.md'), 'utf8'),
    );
    const selected = [
      '.evidence/INDEX.md',
      ...(scope === 'tests'
        ? []
        : ['.evidence/stories/story.md', '.evidence/stories/journeys.md']),
      ...(scope === 'openapi'
        ? []
        : [
            '.evidence/delivery/implementation/tasks.md',
            '.evidence/delivery/implementation/interactions.md',
            '.evidence/acceptance/README.md',
          ]),
    ];
    for (const file of selected)
      expect(readFileSync(path.join(offline, file), 'utf8')).toBe(
        readFileSync(path.join(root, file), 'utf8'),
      );
    const input =
      scope === 'openapi'
        ? '.evidence/stories/stories.json'
        : Object.keys(inputs).find((file) => file.includes('/slices/'))!;
    const index = path.join(offline, selected[0]!);
    writeFileSync(index, 'Previous generation');
    rmSync(path.join(offline, input));
    expect(await rebuild()).toBe(1);
    expect(errors.join('\n')).toContain(input);
    errors.length = 0;
    const other = JSON.parse(readFileSync(path.join(root, input), 'utf8'));
    other.source.modelId = 'another-project';
    writeFileSync(path.join(offline, input), JSON.stringify(other));
    expect(await rebuild()).toBe(1);
    expect(errors.join('\n')).toContain(input);
    expect(readFileSync(index, 'utf8')).toBe('Previous generation');
  },
  30000,
);

it('rejects retired client checks before creating any report', async () => {
  const errors: string[] = [];
  expect(
    await dispatch(['verify', 'client'], {
      ...context(),
      stderr: (msg) => errors.push(msg),
    }),
  ).toBe(1);
  expect(errors.join('\n')).toContain('Expected verify contract');
  expect(existsSync(paths.reports)).toBe(false);
});

it('exports validated contracts and native acceptance together, deterministically', async () => {
  const args = ['export'];
  const output: string[] = [];
  expect(
    await dispatch(args, { ...context(), stdout: (msg) => output.push(msg) }),
  ).toBe(0);
  expect(output.join('\n')).toMatch(
    /\(Authored: \d+, Rule counterexamples: \d+, Derived: \d+\)/,
  );
  const out = paths.acceptance;
  expect(readdirSync(out).sort()).toEqual([
    '00-smoke',
    '10-happy-path',
    '20-rule-counterexamples',
    '30-derived-neg',
    'README.md',
    'bruno-tool-binding.json',
    'bruno.json',
    'collection.bru',
    'environments',
    'evidence-acceptance.json',
    'evidence-output-digests.json',
  ]);
  const { data } = validateImplementationManifest(
    JSON.parse(
      readFileSync(path.join(implementationDir, 'manifest.json'), 'utf8'),
    ),
  );
  expect(data.slices.length).toBeGreaterThan(0);
  expect(readdirSync(implementationDir).sort()).toEqual([
    'domain-resources.json',
    'interactions.md',
    'manifest.json',
    'plan.json',
    'protocol.json',
    'slices',
    'tasks.md',
    'triage.json',
  ]);
  expect(readdirSync(path.join(implementationDir, 'slices')).sort()).toEqual(
    data.slices.map(({ file }) => path.basename(file)).sort(),
  );
  const navigation = readFileSync(
    path.join(paths.evidence, 'INDEX.md'),
    'utf8',
  );
  expect(navigation).toContain(
    '.evidence/delivery/implementation/manifest.json',
  );
  expect(navigation).not.toContain('.evidence/acceptance/index/');
  expect(readFileSync(path.join(root, 'AGENTS.md'), 'utf8')).toContain(
    '<!-- EVIDENCE:START -->',
  );
  expect(existsSync(path.join(root, 'CLAUDE.md'))).toBe(false);
  const before = readFileSync(path.join(paths.release, 'openapi.json'), 'utf8');
  expect(JSON.parse(before)).toMatchObject({
    openapi: '3.1.0',
  });
  expect(await dispatch(args, context())).toBe(0);
  expect(readFileSync(path.join(paths.release, 'openapi.json'), 'utf8')).toBe(
    before,
  );
});
it('selects individual artifacts without stale mixed generations', async () => {
  expect(await dispatch(['export', '--openapi'], context())).toBe(0);
  const index = path.join(paths.evidence, 'INDEX.md');
  expect(readFileSync(index, 'utf8')).toContain('.evidence/stories/story.md');
  expect(readFileSync(index, 'utf8')).not.toContain(
    '.evidence/delivery/implementation/manifest.json',
  );
  expect(existsSync(path.join(implementationDir, 'manifest.json'))).toBe(false);
  expect(
    existsSync(path.join(paths.acceptance, 'evidence-acceptance.json')),
  ).toBe(false);
  expect(readdirSync(paths.release).sort()).toEqual([
    'delivery-status.json',
    'interaction-map.json',
    'openapi.json',
    'topology.json',
  ]);
  expect(
    await dispatch(['export', '--tests', '--format', 'bruno'], context()),
  ).toBe(1);
  const documentation = path.join(paths.documentation, 'index.html');
  const before = statSync(documentation).mtimeMs;
  expect(await dispatch(['export', '--tests'], context())).toBe(0);
  expect(statSync(documentation).mtimeMs).toBe(before);
  expect(readFileSync(index, 'utf8')).toContain(
    '.evidence/delivery/implementation/manifest.json',
  );
  expect(readFileSync(index, 'utf8')).toContain(
    'This export did not publish openapi.json.',
  );
  expect(readFileSync(index, 'utf8')).not.toContain(
    '.evidence/delivery/release/',
  );
  expect(await dispatch(['export', '--verify'], context())).toBe(1);
  expect(await dispatch(['export'], context())).toBe(0);
  expect(await dispatch(['export', '--verify'], context())).toBe(0);
  expect(readdirSync(paths.acceptance).sort()).toEqual([
    '00-smoke',
    '10-happy-path',
    '20-rule-counterexamples',
    '30-derived-neg',
    'README.md',
    'bruno-tool-binding.json',
    'bruno.json',
    'collection.bru',
    'environments',
    'evidence-acceptance.json',
    'evidence-output-digests.json',
  ]);
});

it('exports and verifies HAL contracts, acceptance and the generated workflow together', async () => {
  const args = ['export'];
  expect(await dispatch(args, context())).toBe(0);
  const contract = JSON.parse(
    readFileSync(path.join(paths.release, 'openapi.json'), 'utf8'),
  );
  const plan = await readAcceptanceSuite(paths.acceptance);
  expect(plan).toMatchObject({ kind: 'AcceptancePlan' });
  const item = contract.paths['/agreements'];
  expect(item.post.responses['201'].content).toHaveProperty([
    'application/hal+json',
  ]);
  expect(plan.data.flows[0]?.steps[1]?.navigation).toEqual({
    kind: 'follow-location',
    fromStepRef: 'payment#signed',
  });
  expect(plan.data.flows[0]?.steps[2]?.navigation).toEqual({
    kind: 'follow-hal',
    fromStepRef: 'payment#requested#discover',
    rel: 'ev:request-payment',
  });
  expect(
    readFileSync(
      path.join(paths.workflows, 'evidence-contract-gate.yml'),
      'utf8',
    ),
  ).toContain('evidence verify contract');
  expect(await dispatch([...args, '--verify'], context())).toBe(0);
  expect(await dispatch(['export', '--tests', '--verify'], context())).toBe(0);
  expect(await dispatch(['export', '--openapi', '--verify'], context())).toBe(
    0,
  );
  expect(await dispatch(['export', '--verify'], context())).toBe(0);
  expect(
    await dispatch(['export', '--hypermedia', 'hal-forms'], context()),
  ).toBe(1);
});
it('leaves previous output intact if acceptance compilation fails', async () => {
  expect(await dispatch(['export'], context())).toBe(0);
  const suite = path.join(paths.acceptance, 'evidence-acceptance.json');
  const before = readFileSync(suite, 'utf8');
  const broken = (await readModelDirectory(source)).document;
  broken.stories = [];
  await writeModelDirectory(paths.model, broken);
  expect(await dispatch(['export'], context())).toBe(1);
  expect(readFileSync(suite, 'utf8')).toBe(before);
});

it('verifies exact artifacts without writes and diagnoses missing, changed and orphan files', async () => {
  const args = ['export'];
  const errors: string[] = [];
  const ctx = { ...context(), stderr: (text: string) => errors.push(text) };
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.pop()).toContain(
    'MISSING: .evidence/delivery/release/openapi.json',
  );
  expect(readdirSync(root)).toEqual(['.evidence']);
  expect(await dispatch(args, ctx)).toBe(0);
  const out = paths.acceptance;
  const file = path.join(paths.release, 'openapi.json');
  const modified = statSync(file).mtimeMs;
  expect(await dispatch([...args, '--verify'], ctx)).toBe(0);
  expect(statSync(file).mtimeMs).toBe(modified);
  const original = readFileSync(file, 'utf8');
  const handEdit = original.replace(/\n/g, '\r\n');
  writeFileSync(file, handEdit);
  const missing = '00-smoke/flow-001/folder.bru';
  rmSync(path.join(out, missing));
  mkdirSync(path.join(out, 'old'));
  writeFileSync(path.join(out, 'old', 'orphan.hurl'), 'orphan');
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.pop()).toMatch(
    /MODIFIED: .*openapi.json[\s\S]*MISSING: .*folder.bru[\s\S]*EXTRA: .*orphan.hurl/,
  );
  expect(await dispatch(args, ctx)).toBe(1);
  expect(errors.pop()).toContain('OPENAPI_BASELINE_MODIFIED');
  expect(readFileSync(file, 'utf8')).toBe(handEdit);
  writeFileSync(file, original);
  expect(await dispatch(args, ctx)).toBe(1);
  expect(errors.pop()).toContain('old/orphan.hurl');
  expect(readFileSync(path.join(out, 'old', 'orphan.hurl'), 'utf8')).toBe(
    'orphan',
  );
  expect(existsSync(path.join(out, missing))).toBe(false);
  rmSync(path.join(out, 'old'), { recursive: true });
  expect(await dispatch(args, ctx)).toBe(0);
  expect(await dispatch([...args, '--verify'], ctx)).toBe(0);
  rmSync(file);
  symlinkSync(path.join(root, 'missing'), file);
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
});

it('verifies current default files one by one without repairing them or requesting HTTP', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  try {
    // Exercise a missing config and an existing config with unrelated settings.
    rmSync(paths.config, { force: true });
    expect(await dispatch(['export'], context())).toBe(0);
    await writeWorkspaceConfig(root, { acceptance: { timeoutMs: 5000 } });
    expect(await dispatch(['export', '--verify'], context())).toBe(0);
    const files = [
      '.evidence/delivery/release/topology.json',
      '.evidence/delivery/release/interaction-map.json',
      '.evidence/delivery/release/delivery-status.json',
      '.evidence/delivery/docs/index.html',
      '.evidence/delivery/docs/reference.js',
      '.evidence/delivery/docs/scalar.js',
      '.evidence/delivery/docs/scalar.LICENSE.txt',
      '.evidence/stories/story.md',
      '.evidence/stories/journeys.md',
      '.evidence/acceptance/evidence-acceptance.json',
      '.evidence/acceptance/evidence-output-digests.json',
      '.evidence/acceptance/README.md',
      '.evidence/acceptance/bruno-tool-binding.json',
      '.evidence/acceptance/bruno.json',
      '.evidence/acceptance/collection.bru',
      '.evidence/acceptance/environments/test.bru',
      '.evidence/delivery/implementation/manifest.json',
      '.evidence/delivery/implementation/protocol.json',
      '.evidence/delivery/implementation/domain-resources.json',
      '.evidence/delivery/implementation/triage.json',
      '.evidence/delivery/implementation/plan.json',
      '.evidence/delivery/implementation/tasks.md',
      '.evidence/delivery/implementation/interactions.md',
      '.evidence/markdown.json',
      '.evidence/stories/stories.json',
      '.github/workflows/evidence-contract-gate.yml',
      '.github/workflows/evidence-acceptance.yml',
      '.github/workflows/evidence-contract-fuzz.yml',
      '.evidence/INDEX.md',
      'AGENTS.md',
    ];
    for (const name of files) {
      const file = path.join(root, name);
      const original = readFileSync(file);
      rmSync(file);
      const errors: string[] = [];
      expect(
        await dispatch(['export', '--verify'], {
          ...context(),
          stderr: (message) => errors.push(message),
        }),
        name,
      ).toBe(1);
      expect(errors.join('\n')).toContain(`MISSING: ${name}`);
      expect(existsSync(file), name).toBe(false);
      writeFileSync(file, original);
    }
    expect(existsSync(paths.reports)).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
}, 60_000);

it('locates and restores missing OpenAPI only when the previously owned contract can be reproduced', async () => {
  const errors: string[] = [];
  const cli = {
    ...context(),
    stderr: (message: string) => errors.push(message),
  };
  expect(await dispatch(['export'], cli)).toBe(0);
  const file = path.join(paths.release, 'openapi.json');
  const status = path.join(paths.release, 'delivery-status.json');
  const original = readFileSync(file);
  const previousStatus = readFileSync(status);
  rmSync(file);
  expect(await dispatch(['export', '--verify'], cli)).toBe(1);
  expect(errors.join('\n')).toContain(`MISSING: ${path.relative(root, file)}`);
  expect(existsSync(file)).toBe(false);

  const savedModel = readFileSync(paths.manifest);
  writeFileSync(
    paths.manifest,
    JSON.stringify({
      ...JSON.parse(savedModel.toString('utf8')),
      name: 'Successor without the owned baseline',
    }),
  );
  expect(await dispatch(['export'], cli)).toBe(1);
  expect(errors.at(-1)).toContain('OPENAPI_BASELINE_MISSING');
  expect(readFileSync(status)).toEqual(previousStatus);
  expect(existsSync(file)).toBe(false);

  writeFileSync(paths.manifest, savedModel);
  expect(await dispatch(['export'], cli)).toBe(0);
  expect(readFileSync(file)).toEqual(original);
  expect(readFileSync(status)).toEqual(previousStatus);
});

it('restores missing delivery status only when the whole surviving release is reproduced exactly', async () => {
  const errors: string[] = [];
  const ctx = {
    ...context(),
    stderr: (message: string) => errors.push(message),
  };
  expect(await dispatch(['export'], ctx)).toBe(0);
  const status = path.join(paths.release, 'delivery-status.json');
  const entry = path.join(paths.release, 'openapi.json');
  const topology = path.join(paths.release, 'topology.json');
  const suite = path.join(paths.acceptance, 'evidence-acceptance.json');
  const previousStatus = readFileSync(status);
  const previousOpenApi = readFileSync(entry);
  const previousTopology = readFileSync(topology);
  const previousSuite = readFileSync(suite);
  rmSync(status);
  expect(await dispatch(['export', '--verify'], ctx)).toBe(1);
  expect(errors.pop()).toContain(
    'MISSING: .evidence/delivery/release/delivery-status.json',
  );
  expect(existsSync(status)).toBe(false);

  const edited = JSON.parse(previousOpenApi.toString('utf8'));
  edited.info.description = 'user-edited contract';
  writeFileSync(entry, JSON.stringify(edited));
  expect(await dispatch(['export'], ctx)).toBe(1);
  expect(errors.pop()).toContain('DELIVERY_RELEASE_UNOWNED');
  expect(JSON.parse(readFileSync(entry, 'utf8'))).toEqual(edited);
  expect(existsSync(status)).toBe(false);
  writeFileSync(entry, previousOpenApi);

  const notes = path.join(paths.release, 'user-notes.md');
  writeFileSync(notes, 'keep these notes');
  expect(await dispatch(['export'], ctx)).toBe(1);
  expect(readFileSync(notes, 'utf8')).toBe('keep these notes');
  expect(existsSync(status)).toBe(false);
  rmSync(notes);
  rmSync(topology);
  expect(await dispatch(['export'], ctx)).toBe(1);
  expect(existsSync(topology)).toBe(false);
  expect(existsSync(status)).toBe(false);
  writeFileSync(topology, previousTopology);

  expect(await dispatch(['export'], ctx)).toBe(0);
  expect(readFileSync(status)).toEqual(previousStatus);
  expect(readFileSync(entry)).toEqual(previousOpenApi);
  expect(readFileSync(topology)).toEqual(previousTopology);
  expect(readFileSync(suite)).toEqual(previousSuite);
  expect(await dispatch(['export', '--verify'], ctx)).toBe(0);
});

it('removes retired Bruno exports only when the digest manifest owns their exact bytes', async () => {
  const messages: string[] = [];
  const ctx = {
    ...context(),
    stderr: (message: string) => messages.push(message),
  };
  expect(await dispatch(['export'], ctx)).toBe(0);
  const planFile = path.join(paths.acceptance, 'evidence-acceptance.json');
  const current = readFileSync(planFile);
  const retired = {
    'PLAN.md': 'legacy guide',
    'plan/index.json': '{}',
    'index/manifest.json': '{}',
    'index/triage.json': '{}',
    'index/slices/legacy.json': '{}',
  };
  for (const [name, bytes] of Object.entries(retired)) {
    const file = path.join(paths.acceptance, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  expect(await dispatch(['export', '--verify'], ctx)).toBe(1);
  expect(readFileSync(planFile)).toEqual(current);
  for (const [name, bytes] of Object.entries(retired)) {
    const file = path.join(paths.acceptance, name);
    expect(messages.at(-1)).toContain(`EXTRA: ${path.relative(root, file)}`);
    expect(readFileSync(file, 'utf8')).toBe(bytes);
  }
  expect(await dispatch(['export'], ctx)).toBe(1);
  for (const [name, bytes] of Object.entries(retired)) {
    expect(messages.at(-1)).toContain(name);
    expect(readFileSync(path.join(paths.acceptance, name), 'utf8')).toBe(bytes);
  }

  const digests = path.join(paths.acceptance, 'evidence-output-digests.json');
  writeFileSync(
    digests,
    prettyCanonicalJson({
      ...JSON.parse(readFileSync(digests, 'utf8')),
      ...Object.fromEntries(
        Object.entries(retired).map(([name, bytes]) => [
          name,
          digestBytes(bytes),
        ]),
      ),
    }),
  );
  const legacyCard = path.join(paths.acceptance, 'index/slices/legacy.json');
  writeFileSync(legacyCard, 'user-edited card');
  expect(await dispatch(['export', '--tests'], ctx)).toBe(1);
  expect(messages.at(-1)).toContain('index/slices/legacy.json');
  expect(readFileSync(legacyCard, 'utf8')).toBe('user-edited card');
  writeFileSync(legacyCard, retired['index/slices/legacy.json']);
  expect(await dispatch(['export'], ctx)).toBe(0);
  for (const name of ['PLAN.md', 'plan', 'index'])
    expect(existsSync(path.join(paths.acceptance, name))).toBe(false);
  expect(readFileSync(planFile)).toEqual(current);
  expect(await dispatch(['export', '--verify'], ctx)).toBe(0);
});

it('merges both agent files, preserving surrounding bytes and verifying only the Evidence section', async () => {
  const args = ['export', '--no-github'];
  const agents = path.join(root, 'AGENTS.md');
  const claude = path.join(root, 'CLAUDE.md');
  const start = '<!-- EVIDENCE:START -->';
  const end = '<!-- EVIDENCE:END -->';
  const prefix = Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf, 0xff]),
    Buffer.from('# Agent guide\r\n\r\n'),
  ]);
  const suffix = Buffer.from('\r\n\r\nKeep this too.');
  writeFileSync(
    agents,
    Buffer.concat([prefix, Buffer.from(`${start}\r\nold\r\n${end}`), suffix]),
  );
  writeFileSync(claude, 'Claude guide');
  expect(await dispatch(args, context())).toBe(0);
  const index = path.join(paths.evidence, 'INDEX.md');
  const indexBytes = readFileSync(index);
  writeFileSync(
    index,
    Buffer.concat([indexBytes, Buffer.from('\nTampered navigation.')]),
  );
  const navigationErrors: string[] = [];
  expect(
    await dispatch([...args, '--verify'], {
      ...context(),
      stderr: (message) => navigationErrors.push(message),
    }),
  ).toBe(1);
  expect(navigationErrors.at(-1)).toContain('MODIFIED: .evidence/INDEX.md');
  writeFileSync(index, indexBytes);
  const merged = readFileSync(agents);
  expect(merged.subarray(0, prefix.length)).toEqual(prefix);
  expect(merged.subarray(-suffix.length)).toEqual(suffix);
  const block = merged.subarray(prefix.length, -suffix.length);
  expect(readFileSync(claude)).toEqual(
    Buffer.concat([Buffer.from('Claude guide\n\n'), block, Buffer.from('\n')]),
  );
  expect(await dispatch(args, context())).toBe(0);
  expect(readFileSync(agents)).toEqual(merged);
  writeFileSync(
    claude,
    Buffer.concat([Buffer.from('Changed user instructions\n'), block]),
  );
  expect(await dispatch([...args, '--verify'], context())).toBe(0);
  writeFileSync(claude, `${start}\nOld\n${end}`);
  const errors: string[] = [];
  const ctx = { ...context(), stderr: (msg: string) => errors.push(msg) };
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.at(-1)).toContain('MODIFIED: CLAUDE.md (Evidence section)');
  writeFileSync(
    agents,
    Buffer.concat([
      merged.subarray(0, prefix.length),
      Buffer.from(`${start}\r\nChanged\r\n${end}`),
      merged.subarray(-suffix.length),
    ]),
  );
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.at(-1)).toContain('MODIFIED: AGENTS.md (Evidence section)');
  rmSync(agents);
  expect(await dispatch([...args, '--verify'], ctx)).toBe(1);
  expect(errors.at(-1)).toContain('MISSING: AGENTS.md (Evidence section)');
  expect(await dispatch([...args, '--verify', '--no-agents-md'], ctx)).toBe(0);
  expect(existsSync(agents)).toBe(false);
  expect(readFileSync(claude, 'utf8')).toContain('Old');
});

it('verifies the workspace index even when agent entries are disabled', async () => {
  const args = ['export', '--openapi', '--no-agents-md', '--no-github'];
  expect(await dispatch(args, context())).toBe(0);
  expect(existsSync(path.join(root, 'AGENTS.md'))).toBe(false);
  const index = path.join(paths.evidence, 'INDEX.md');
  const verify = [...args, '--verify'];
  const errors: string[] = [];
  const ctx = { ...context(), stderr: (msg: string) => errors.push(msg) };
  expect(await dispatch(verify, ctx)).toBe(0);
  writeFileSync(index, 'stale');
  expect(await dispatch(verify, ctx)).toBe(1);
  expect(errors.at(-1)).toBe('MODIFIED: .evidence/INDEX.md');
  rmSync(index);
  expect(await dispatch(verify, ctx)).toBe(1);
  expect(errors.at(-1)).toBe('MISSING: .evidence/INDEX.md');
  expect(existsSync(index)).toBe(false);
});

it('respects configured agent opt-out and carries explicit overrides into the contract gate', async () => {
  const agents = path.join(root, 'AGENTS.md');
  const gate = path.join(paths.workflows, 'evidence-contract-gate.yml');
  const args = ['export', '--no-agents-md'];
  expect(await dispatch(args, context())).toBe(0);
  expect(readFileSync(gate, 'utf8')).toContain(
    'verify contract "${args[@]}" --no-agents-md',
  );
  expect(await dispatch([...args, '--verify'], context())).toBe(0);
  await writeWorkspaceConfig(root, {
    delivery: { agentsMd: false },
  });
  expect(await dispatch(['export'], context())).toBe(0);
  expect(await dispatch(['export', '--verify'], context())).toBe(0);
  expect(existsSync(agents)).toBe(false);
  expect(await dispatch(['export', '--agents-md'], context())).toBe(0);
  expect(readFileSync(agents, 'utf8')).toContain('<!-- EVIDENCE:START -->');
  expect(readFileSync(gate, 'utf8')).toContain(
    'verify contract "${args[@]}" --agents-md',
  );
  expect(await dispatch(['export', '--agents-md', '--verify'], context())).toBe(
    0,
  );
});

it('refuses symlinked agent entries and does not publish artifacts over a malformed section', async () => {
  const agents = path.join(root, 'AGENTS.md');
  const other = path.join(root, 'user.md');
  writeFileSync(other, 'user file');
  symlinkSync(other, agents);
  expect(await dispatch(['export'], context())).toBe(1);
  expect(readFileSync(other, 'utf8')).toBe('user file');
  expect(existsSync(paths.release)).toBe(false);
  rmSync(agents);
  writeFileSync(agents, '<!-- EVIDENCE:START -->\nDo not replace');
  expect(await dispatch(['export'], context())).toBe(1);
  expect(existsSync(paths.release)).toBe(false);
  expect(readFileSync(agents, 'utf8')).toContain('Do not replace');
});

it('refuses arbitrary outputs and symlinked destinations', async () => {
  expect(await dispatch(['export', '--out', 'src'], context())).toBe(1);
  const code = path.join(root, 'src');
  mkdirSync(code);
  writeFileSync(path.join(code, 'keep'), 'code');
  symlinkSync(code, paths.delivery, 'junction');
  expect(await dispatch(['export'], context())).toBe(1);
  expect(readdirSync(code)).toEqual(['keep']);
});

it('manages only owned workflows, verifies their bytes and supports opting out', async () => {
  mkdirSync(paths.workflows, { recursive: true });
  const userFile = path.join(paths.workflows, 'release.yml');
  const customEvidence = path.join(paths.workflows, 'evidence-custom.yml');
  writeFileSync(userFile, 'user release');
  writeFileSync(customEvidence, 'user evidence');
  expect(await dispatch(['export', '--no-github'], context())).toBe(0);
  expect(readdirSync(paths.workflows).sort()).toEqual([
    'evidence-custom.yml',
    'release.yml',
  ]);
  expect(await dispatch(['export', '--github-only'], context())).toBe(0);
  const gate = path.join(paths.workflows, 'evidence-contract-gate.yml');
  const previous = readFileSync(gate, 'utf8');
  expect(previous).toContain('evidence verify contract');
  expect(
    await dispatch(['export', '--github-only', '--verify'], context()),
  ).toBe(0);
  writeFileSync(gate, `${previous}\n`);
  const messages: string[] = [];
  const cli = {
    ...context(),
    stderr: (message: string) => messages.push(message),
  };
  expect(await dispatch(['export', '--github-only', '--verify'], cli)).toBe(1);
  expect(messages.pop()).toBe(
    'MODIFIED: .github/workflows/evidence-contract-gate.yml',
  );
  expect(await dispatch(['export', '--github-only'], cli)).toBe(1);
  expect(messages.pop()).toContain('WORKFLOW_NOT_MANAGED');
  expect(readFileSync(gate, 'utf8')).toBe(`${previous}\n`);
  writeFileSync(gate, 'user contract gate');
  expect(await dispatch(['export', '--github-only'], cli)).toBe(1);
  expect(messages.pop()).toContain('WORKFLOW_NOT_MANAGED');
  expect(readFileSync(gate, 'utf8')).toBe('user contract gate');
  expect(readFileSync(userFile, 'utf8')).toBe('user release');
  expect(readFileSync(customEvidence, 'utf8')).toBe('user evidence');
  expect(await dispatch(['export', '--no-github', '--verify'], cli)).toBe(0);
  expect(await dispatch(['export', '--no-github', '--github-only'], cli)).toBe(
    1,
  );
});

it('preserves an unverifiable legacy workflow even if its old header remains', async () => {
  mkdirSync(paths.workflows, { recursive: true });
  const gate = path.join(paths.workflows, 'evidence-contract-gate.yml');
  writeFileSync(
    gate,
    '# Generated by Evidence Framework. Do not edit manually.\nname: Previous gate\n',
  );

  const args = ['export', '--github-only'];
  expect(await dispatch([...args, '--verify'], context())).toBe(1);
  expect(await dispatch(args, context())).toBe(1);
  expect(readFileSync(gate, 'utf8')).toContain('name: Previous gate');
});

it('refuses symlinks at every managed workflow path component', async () => {
  const elsewhere = path.join(root, 'elsewhere');
  mkdirSync(elsewhere);
  writeFileSync(path.join(elsewhere, 'evidence-contract-gate.yml'), 'external');
  const github = path.dirname(paths.workflows);
  symlinkSync(elsewhere, github, 'junction');
  expect(await dispatch(['export', '--github-only'], context())).toBe(1);
  rmSync(github);
  mkdirSync(github);
  symlinkSync(elsewhere, paths.workflows, 'junction');
  expect(await dispatch(['export', '--github-only'], context())).toBe(1);
  rmSync(paths.workflows);
  mkdirSync(paths.workflows);
  symlinkSync(
    path.join(elsewhere, 'evidence-contract-gate.yml'),
    path.join(paths.workflows, 'evidence-contract-gate.yml'),
  );
  expect(
    await dispatch(['export', '--github-only', '--verify'], context()),
  ).toBe(1);
  expect(
    readFileSync(path.join(elsewhere, 'evidence-contract-gate.yml'), 'utf8'),
  ).toBe('external');
});

it('diffs read stories independently and detects stale exported bytes', async () => {
  const other = path.join(root, 'baseline');
  mkdirSync(other);
  const sourceModel = (await readModelDirectory(paths.model)).document;
  sourceModel.readStories = [];
  await writeModelDirectory(paths.model, sourceModel);
  const original = await initializeWorkspace(other, sourceModel);
  expect(
    await dispatch(
      ['story', 'sync-reads', '--workspace', original.root],
      context(),
    ),
  ).toBe(0);
  const diff: string[] = [];
  const ctx = { ...context(), stdout: (message: string) => diff.push(message) };
  expect(await dispatch(['diff', other, root, '--format', 'json'], ctx)).toBe(
    1,
  );
  expect(JSON.parse(diff.at(-1)!)).toMatchObject({ hasBreakingChanges: true });
  expect(await dispatch(['diff', root, other, '--format', 'json'], ctx)).toBe(
    0,
  );
  const args = ['export', '--openapi', '--no-github'];
  expect(await dispatch(args, context())).toBe(0);
  expect(await dispatch(['story', 'sync-reads'], context())).toBe(0);
  expect(await dispatch([...args, '--verify'], context())).toBe(1);
  expect(await dispatch(args, context())).toBe(0);
  expect(await dispatch([...args, '--verify'], context())).toBe(0);
});

it('reports retired release artifacts as EXTRA and preserves unowned files', async () => {
  expect(await dispatch(['export'], context())).toBe(0);
  const retired = [
    'contexts/old/openapi.json',
    'deployments/old/openapi.json',
    'projection.json',
  ];
  for (const name of retired) {
    const file = path.join(paths.release, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, '{}');
  }
  const errors: string[] = [];
  expect(
    await dispatch(['export', '--verify'], {
      ...context(),
      stderr: (message) => errors.push(message),
    }),
  ).toBe(1);
  for (const file of retired)
    expect(errors.join('\n')).toContain(
      'EXTRA: ' + path.join('.evidence/delivery/release', file),
    );
  expect(await dispatch(['export'], context())).toBe(1);
  for (const file of retired)
    expect(readFileSync(path.join(paths.release, file), 'utf8')).toBe('{}');
});

it('protects acceptance edits and regenerates missing artifacts with workflows disabled', async () => {
  expect(await dispatch(['export'], context())).toBe(0);
  const collection = path.join(paths.acceptance, 'collection.bru');
  const workflow = path.join(paths.workflows, 'evidence-contract-gate.yml');
  const previous = readFileSync(workflow, 'utf8');
  writeFileSync(collection, 'owner edit');
  await writeWorkspaceConfig(root, {
    delivery: {
      githubWorkflows: false,
    },
    acceptance: { concurrency: 7 },
  });
  expect(await dispatch(['export'], context())).toBe(1);
  expect(readFileSync(collection, 'utf8')).toBe('owner edit');
  const digests = path.join(paths.acceptance, 'evidence-output-digests.json');
  const priorDigests = readFileSync(digests);
  rmSync(digests);
  expect(await dispatch(['export'], context())).toBe(1);
  expect(readFileSync(collection, 'utf8')).toBe('owner edit');
  writeFileSync(digests, priorDigests);
  rmSync(collection);
  expect(await dispatch(['export'], context())).toBe(0);
  rmSync(digests);
  expect(await dispatch(['export'], context())).toBe(0);
  expect(await dispatch(['export', '--verify'], context())).toBe(0);
  expect(readFileSync(workflow, 'utf8')).toBe(previous);
  expect(await dispatch(['export', '--github'], context())).toBe(0);
  expect(
    readFileSync(path.join(paths.workflows, 'evidence-acceptance.yml'), 'utf8'),
  ).toContain('default: 7');
});

it.each(['--bruno', '--no-bruno'])(
  'rejects the retired %s option',
  async (flag) => {
    expect(await dispatch(['export', flag], context())).toBe(1);
    expect(existsSync(paths.acceptance)).toBe(false);
  },
);

it.each(['--verify', '--tests', '--openapi', '--no-github', '--agents-md'])(
  'rejects combining --watch with %s',
  async (flag) => {
    expect(await dispatch(['export', '--watch', flag], context())).toBe(1);
    expect(existsSync(paths.acceptance)).toBe(false);
  },
);

it('records the GitHub opt-out during initialization', async () => {
  const child = path.join(root, 'no-github');
  mkdirSync(child);
  expect(
    await dispatch(['init', '--no-github'], { ...context(), cwd: child }),
  ).toBe(0);
  expect(readWorkspaceConfig(child)).toEqual({
    delivery: { githubWorkflows: false },
  });
  expect(() => statSync(workspacePaths(child).workflows)).toThrow();
});

it('syncs read sources idempotently and preserves authored bytes', async () => {
  const reads = path.join(paths.model, 'read-stories');
  const name = path.join(reads, readdirSync(reads)[0]!);
  const original = JSON.parse(readFileSync(name, 'utf8'));
  const authored = {
    ...original,
    id: 'read.audit',
    origin: 'authored',
    steps: [original.steps[0]],
  };
  const file = path.join(reads, 'read-story--audit.json');
  const bytes = JSON.stringify(authored) + '\n';
  writeFileSync(file, bytes);
  const sync = ['story', 'sync-reads'];
  expect(await dispatch(sync, context())).toBe(0);
  const first = await readModelDirectory(paths.model);
  expect(first.document.readStories).toContainEqual(authored);
  expect(await dispatch(sync, context())).toBe(0);
  expect((await readModelDirectory(paths.model)).files).toEqual(first.files);
  expect(readFileSync(file, 'utf8')).toBe(bytes);
});

function expectUnpublishedReleaseLinks() {
  const manifest = validateImplementationManifest(
    JSON.parse(
      readFileSync(path.join(implementationDir, 'manifest.json'), 'utf8'),
    ),
  );
  expect(manifest).toMatchObject({
    data: {
      openApiBase: 'model-projection',
      openApi: { byteDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/) },
    },
  });
  expect(manifest.data.openApi).not.toHaveProperty('file');
  expect(JSON.stringify(manifest)).not.toMatch(
    /delivery\/release|topology\.json/,
  );
  expect(manifest.data.slices.length).toBeGreaterThan(0);
  for (const { file, sliceKey } of manifest.data.slices) {
    const content = readFileSync(path.join(implementationDir, file), 'utf8');
    const { data } = validateImplementationSlice(JSON.parse(content));
    expect(data.sliceKey).toBe(sliceKey);
    for (const { operation, operationId, pointer } of data.operations) {
      expect(pointer).toMatch(/^#\/paths\//);
      expect(operation).toMatchObject({ operationId });
    }
    expect(content).not.toContain('.evidence/delivery/release/');
  }
  expect(
    readFileSync(path.join(paths.evidence, 'INDEX.md'), 'utf8'),
  ).not.toContain('.evidence/delivery/release/');
}

it.each(['missing', 'stale'] as const)(
  'keeps tests-only links honest when a single-document release is %s',
  async (state) => {
    const run = (...args: string[]) => dispatch(args, context());
    const entry = path.join(paths.release, 'openapi.json');
    const status = path.join(paths.release, 'delivery-status.json');
    let previous: Buffer | undefined;
    let recorded: Buffer | undefined;
    let fullIndex: Buffer | undefined;
    const index = path.join(paths.evidence, 'INDEX.md');
    if (state === 'stale') {
      expect(await run('export')).toBe(0);
      previous = readFileSync(entry);
      recorded = readFileSync(status);
      fullIndex = readFileSync(index);
      const { document } = await readModelDirectory(paths.model);
      document.manifest.name += ' (revised)';
      await writeModelDirectory(paths.model, document);
    }
    expect(await run('export', '--tests')).toBe(0);
    expectUnpublishedReleaseLinks();
    expect(await run('export', '--tests', '--verify')).toBe(0);
    if (previous && recorded && fullIndex) {
      expect(readFileSync(entry)).toEqual(previous);
      expect(readFileSync(status)).toEqual(recorded);
      const partialIndex = readFileSync(index);
      writeFileSync(index, fullIndex);
      expect(await run('export', '--tests', '--verify')).toBe(1);
      expect(readFileSync(index)).toEqual(fullIndex);
      writeFileSync(index, partialIndex);
    } else {
      expect(existsSync(paths.release)).toBe(false);
    }
  },
);

it('keeps current OpenAPI links when only the published topology was touched', async () => {
  expect(await dispatch(['export'], context())).toBe(0);
  const topology = path.join(paths.release, 'topology.json');
  const handEdit = readFileSync(topology, 'utf8') + '\n';
  writeFileSync(topology, handEdit);
  expect(await dispatch(['export', '--tests'], context())).toBe(0);
  const manifest = validateImplementationManifest(
    JSON.parse(
      readFileSync(path.join(implementationDir, 'manifest.json'), 'utf8'),
    ),
  );
  expect(manifest).toMatchObject({
    data: { openApiBase: 'release-root', openApi: { file: 'openapi.json' } },
  });
  const card = validateImplementationSlice(
    JSON.parse(
      readFileSync(
        path.join(implementationDir, manifest.data.slices[0]!.file),
        'utf8',
      ),
    ),
  );
  const { path: routePath, method, operationId } = card.data.operations[0]!;
  if (manifest.data.openApiBase !== 'release-root')
    throw Error('Expected the published OpenAPI document');
  const openapi = JSON.parse(
    readFileSync(path.join(paths.release, manifest.data.openApi.file), 'utf8'),
  );
  expect(openapi.paths[routePath][method.toLowerCase()].operationId).toBe(
    operationId,
  );
  expect(
    readFileSync(path.join(paths.evidence, 'INDEX.md'), 'utf8'),
  ).not.toContain('topology.json');
  expect(readFileSync(topology, 'utf8')).toBe(handEdit);
  expect(await dispatch(['export', '--tests', '--verify'], context())).toBe(0);
});

it('blocks split releases and missing removal baselines while keeping tests-only export independent', async () => {
  const errors: string[] = [];
  const ctx = {
    ...context(),
    stderr: (message: string) => errors.push(message),
  };
  expect(await dispatch(['diff', '--review-removals'], ctx)).toBe(1);
  expect(errors.pop()).toContain('OPENAPI_BASELINE_MISSING');

  const entry = path.join(paths.release, 'openapi.json');
  const unit = path.join(paths.release, 'paths/orders.json');
  mkdirSync(path.dirname(unit), { recursive: true });
  const legacy = JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Released', version: '1' },
    paths: { '/orders': { $ref: './paths/orders.json' } },
  });
  writeFileSync(entry, legacy);
  writeFileSync(unit, 'old release bytes');
  for (const args of [
    ['export', '--openapi'],
    ['export', '--verify'],
    ['diff', '--review-removals'],
    ['export', '--confirm-removal', 'unreviewed'],
  ]) {
    expect(await dispatch(args, ctx)).toBe(1);
    expect(errors.pop()).toContain('OPENAPI_SPLIT_OBSOLETE');
  }
  expect(await dispatch(['export', '--tests'], ctx)).toBe(0);
  expect(await dispatch(['export', '--tests', '--verify'], ctx)).toBe(0);
  expectUnpublishedReleaseLinks();
  expect(readFileSync(entry, 'utf8')).toBe(legacy);
  expect(readFileSync(unit, 'utf8')).toBe('old release bytes');
});

it('protects released agreement operations through deprecation and an acknowledged diff', async () => {
  const { document, issues } = await readModelDirectory(source);
  expect(issues).toEqual([]);
  await writeModelDirectory(paths.model, document);
  const run = (...args: string[]) => dispatch(args, context());
  expect(await run('story', 'sync-reads')).toBe(0);
  expect(await run('export')).toBe(0);
  const published = path.join(paths.release, 'openapi.json');
  const previous = readFileSync(published, 'utf8');
  const reports = ['story.md', 'journeys.md']
    .map((file) => readFileSync(path.join(paths.stories, file), 'utf8'))
    .join('\n');
  const agreementOperations = JSON.parse(previous).paths['/agreements'];
  expect(agreementOperations.get.operationId).toBe('listContractAgreement');
  expect(reports).toContain(
    `[\`${agreementOperations.post.operationId}\`](../delivery/release/openapi.json#/paths/~1agreements/post)`,
  );
  document.readStories = [];
  await writeModelDirectory(paths.model, document);
  const errors: string[] = [];
  expect(
    await dispatch(['export'], { ...context(), stderr: (m) => errors.push(m) }),
  ).toBe(1);
  expect(errors.join('')).toContain('API_CONTRACT_STORY_REMOVED');
  expect(readFileSync(published, 'utf8')).toBe(previous);
  expect(
    await run('export', '--deprecate-removed', '2099-01-01T00:00:00Z'),
  ).toBe(0);
  expect(await run('export', '--verify')).toBe(0);
  expect(await run('export', '--tests', '--verify')).toBe(0);
  const manifest = path.join(implementationDir, 'manifest.json');
  const afterDeprecation = readFileSync(published);
  const implementation = readFileSync(manifest);
  expect(await run('export', '--tests')).toBe(0);
  expect(readFileSync(manifest)).toEqual(implementation);
  expect(readFileSync(published)).toEqual(afterDeprecation);
  expect(await run('export', '--tests', '--verify')).toBe(0);
  const status = path.join(paths.release, 'delivery-status.json');
  const recordedStatus = readFileSync(status);
  rmSync(status);
  expect(await run('export')).toBe(1);
  expect(existsSync(status)).toBe(false);
  expect(readFileSync(published)).toEqual(afterDeprecation);
  writeFileSync(status, recordedStatus);
  const collection = () =>
    JSON.parse(readFileSync(published, 'utf8')).paths['/agreements'];
  expect(collection().get).toMatchObject({
    deprecated: true,
    responses: {
      200: {
        headers: {
          Deprecation: expect.any(Object),
          Sunset: expect.any(Object),
        },
      },
    },
  });
  let review = '';
  expect(
    await dispatch(['diff', '--review-removals', '--format', 'json'], {
      ...context(),
      stdout: (m) => {
        review = m;
      },
    }),
  ).toBe(0);
  const { operations, digest } = JSON.parse(review);
  expect(operations).toContain('GET /agreements');
  expect(digest).toEqual(expect.any(String));
  let reviewText = '';
  expect(
    await dispatch(['diff', '--review-removals'], {
      ...context(),
      stdout: (message) => {
        reviewText = message;
      },
    }),
  ).toBe(0);
  expect(reviewText.split('\n')).toEqual([
    ...operations,
    'evidence export --confirm-removal ' + digest,
  ]);
  const reviewErrors: string[] = [];
  expect(
    await dispatch(['diff', paths.root, '--review-removals'], {
      ...context(),
      stderr: (message) => reviewErrors.push(message),
    }),
  ).toBe(1);
  expect(reviewErrors).toEqual([
    'Error: --review-removals compares the workspace against its published contract',
  ]);
  expect(await run('export', '--confirm-removal', 'wrong')).toBe(1);
  expect(await run('export', '--confirm-removal', digest)).toBe(0);
  expect(collection().get).toBeUndefined();
  expect(collection().post).toBeDefined();
}, 30000);
