import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  implementationByteDigest,
  readClientBindingTemplate,
  validateImplementationManifest,
  type ClientBinding,
} from '@evidence/acceptance';
import {
  initializeWorkspace,
  readModelRoot,
  readModelRootBytes,
  readStableModelRoot,
  WORKSPACE_RELATIVE_PATHS,
  workspacePaths,
} from '@evidence/model-io';
import {
  compactCanonicalJson,
  digestBytes,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
  verifyWorkspaceImplementation,
} from './syncDeliverables.js';
import {
  createWorkspaceRevisionGuard,
  syncWorkspacePipeline,
} from './syncWorkspacePipeline.js';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';

const assets = [
  { file: 'plan.json', base: 'implementation-root' },
  { file: 'tasks.md', base: 'implementation-root' },
  { file: 'interactions.md', base: 'implementation-root' },
  { file: 'interaction-acceptance.json', base: 'acceptance-root' },
  { file: 'client-binding.example.json', base: 'acceptance-root' },
] as const;

type Asset = (typeof assets)[number];
const full = { openapi: true, tests: true };
const testsOnly = { tests: true };
const openapiOnly = { openapi: true };
const { acceptanceDir, implementationDir, indexFile, releaseDir } =
  WORKSPACE_RELATIVE_PATHS;
const fixture = path.resolve(
  import.meta.dirname,
  '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
);

let root: string;
let document: DomainModelDocument;

beforeEach(async () => {
  root = await mkdtemp(
    path.join(tmpdir(), 'evidence-implementation-delivery-'),
  );
  ({ document } = await readModelRoot(fixture));
  await initializeWorkspace(root, document);
});

afterEach(async () => rm(root, { recursive: true, force: true }));

const manifestPath = () => path.join(root, implementationDir, 'manifest.json');
const openapiPath = () => path.join(root, releaseDir, 'openapi.json');
const assetPath = ({ file, base }: Asset) =>
  path.join(
    root,
    base === 'implementation-root' ? implementationDir : acceptanceDir,
    file,
  );
const publishedPaths = () => [
  ...assets.map(assetPath),
  manifestPath(),
  openapiPath(),
  path.join(root, indexFile),
];
const readFiles = (files: readonly string[]) =>
  Promise.all(files.map((file) => readFile(file)));
const parseManifest = (bytes: Buffer) =>
  validateImplementationManifest(JSON.parse(bytes.toString('utf8')));

it.each(assets)(
  'detects missing or edited $file and rebuilds it even after its manifest reference is removed',
  async (asset) => {
    const workspace = workspacePaths(root);
    const { file, base } = asset;
    const absolute = assetPath(asset);
    const relative = path.relative(workspace.root, absolute);
    const diagnosticPath =
      base === 'implementation-root' ? file : `${acceptanceDir}/${file}`;
    const plan = await planWorkspaceDeliverables(workspace, document, full);
    expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
    const original = await readFile(absolute, 'utf8');
    const originalManifest = await readFile(manifestPath());
    const manifest = parseManifest(originalManifest);
    const reference = Object.values(manifest.data.products).find(
      (product) => product.base === base && Object.hasOwn(product.files, file),
    );
    if (!reference)
      throw new Error(`Missing ${base} product reference for ${file}`);
    expect(reference.files[file]).toBe(implementationByteDigest(original));

    const moved = path.join(workspace.root, `moved-${file}`);
    await rename(absolute, moved);
    const verify = await planWorkspaceDeliverables(workspace, document, {
      ...full,
      verify: true,
    });
    const verifyMissing = async () => {
      expect(verifyWorkspaceDeliverables(workspace, verify)).toContainEqual({
        kind: 'missing',
        path: relative,
      });
      const report = verifyWorkspaceImplementation(workspace, verify)?.data;
      expect(report).toMatchObject({
        conclusion: 'failed',
        findings: expect.arrayContaining([
          expect.objectContaining({
            code: 'IMPLEMENTATION_ASSET_MISSING',
            file: diagnosticPath,
          }),
        ]),
      });
      await expect(readFile(absolute)).rejects.toMatchObject({
        code: 'ENOENT',
      });
      return report;
    };
    await verifyMissing();
    expect(await readFile(manifestPath())).toEqual(originalManifest);

    delete reference.files[file];
    const withoutReference = `${compactCanonicalJson(manifest)}\n`;
    await writeFile(manifestPath(), withoutReference);
    const missingFromManifest = await verifyMissing();
    expect(missingFromManifest?.findings).toContainEqual(
      expect.objectContaining({
        code: 'IMPLEMENTATION_ASSET_INVENTORY',
        file: 'manifest.json',
      }),
    );
    expect(await readFile(manifestPath(), 'utf8')).toBe(withoutReference);

    const rebuild = await planWorkspaceDeliverables(workspace, document, full);
    expect(await commitWorkspaceDeliverables(workspace, rebuild)).toBe(true);
    expect(await readFile(absolute, 'utf8')).toBe(original);
    expect(await readFile(moved, 'utf8')).toBe(original);
    expect(await readFile(manifestPath())).toEqual(originalManifest);
    expect(verifyWorkspaceDeliverables(workspace, verify)).toEqual([]);
    expect(
      verifyWorkspaceImplementation(workspace, verify)?.data.conclusion,
    ).toBe('passed');

    const edited = file.endsWith('.json')
      ? `${JSON.stringify(JSON.parse(original), null, 4)}\n`
      : `${original}\nOwner note: keep the original approval record.\n`;
    await writeFile(absolute, edited);
    expect(verifyWorkspaceDeliverables(workspace, verify)).toContainEqual({
      kind: 'modified',
      path: relative,
    });
    expect(
      verifyWorkspaceImplementation(workspace, verify)?.data.conclusion,
    ).toBe('failed');
    const beforeBlockedExport = await readFiles(publishedPaths());
    await expect(
      commitWorkspaceDeliverables(workspace, rebuild),
    ).rejects.toThrow(
      base === 'implementation-root' ? 'IMPLEMENTATION_OUTPUT_UNOWNED' : file,
    );
    expect(await readFiles(publishedPaths())).toEqual(beforeBlockedExport);
    expect(await readFile(absolute, 'utf8')).toBe(edited);

    if (base === 'acceptance-root') {
      const ledgerPath = path.join(
        workspace.acceptance,
        'evidence-output-digests.json',
      );
      const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'));
      ledger[file] = digestBytes(edited);
      const editedLedger = prettyCanonicalJson(ledger);
      await writeFile(ledgerPath, editedLedger);
      await expect(
        commitWorkspaceDeliverables(workspace, rebuild),
      ).rejects.toThrow(file);
      expect(await readFiles(publishedPaths())).toEqual(beforeBlockedExport);
      expect(await readFile(ledgerPath, 'utf8')).toBe(editedLedger);
      expect(await readFile(manifestPath())).toEqual(originalManifest);
    }
  },
  15_000,
);

it('publishes all five assets in the tests scope and leaves them outside the OpenAPI scope', async () => {
  const workspace = workspacePaths(root);
  const tests = await planWorkspaceDeliverables(workspace, document, testsOnly);
  expect(await commitWorkspaceDeliverables(workspace, tests)).toBe(true);
  await expect(readFile(openapiPath())).rejects.toMatchObject({
    code: 'ENOENT',
  });
  expect(parseManifest(await readFile(manifestPath())).data).toMatchObject({
    openApiBase: 'model-projection',
  });
  const testsIndex = await readFile(workspace.index, 'utf8');
  for (const { file } of assets) expect(testsIndex).toContain(`/${file}`);
  expect(testsIndex).not.toContain(`${releaseDir}/openapi.json`);

  const verifyTests = await planWorkspaceDeliverables(workspace, document, {
    ...testsOnly,
    verify: true,
  });
  expect(verifyWorkspaceDeliverables(workspace, verifyTests)).toEqual([]);
  expect(
    verifyWorkspaceImplementation(workspace, verifyTests)?.data.conclusion,
  ).toBe('passed');
  await expect(readFile(openapiPath())).rejects.toMatchObject({
    code: 'ENOENT',
  });

  const testsPaths = [...assets.map(assetPath), manifestPath()];
  const testsBytes = await readFiles(testsPaths);
  const next = structuredClone(document);
  next.manifest.name = 'OpenAPI-only revision';
  const openapi = await planWorkspaceDeliverables(workspace, next, openapiOnly);
  expect(await commitWorkspaceDeliverables(workspace, openapi)).toBe(true);
  expect(await readFile(openapiPath(), 'utf8')).toContain(
    'OpenAPI-only revision',
  );
  expect(await readFiles(testsPaths)).toEqual(testsBytes);
  const apiIndex = await readFile(workspace.index, 'utf8');
  expect(apiIndex).toContain(`${releaseDir}/openapi.json`);
  for (const { file } of assets) expect(apiIndex).not.toContain(`/${file}`);

  const omitted = assetPath(assets[0]);
  await rm(omitted);
  const verifyOpenapi = await planWorkspaceDeliverables(workspace, next, {
    ...openapiOnly,
    verify: true,
  });
  expect(verifyWorkspaceDeliverables(workspace, verifyOpenapi)).toEqual([]);
  await expect(readFile(omitted)).rejects.toMatchObject({ code: 'ENOENT' });
}, 15_000);

it('keeps the previous publication and owner files when a workspace sync loses its revision during staging', async () => {
  const workspace = workspacePaths(root);
  const inputs = readWorkspaceDeliverableInputs(workspace);
  const { digest: sourceDigest } = await readStableModelRoot(workspace.model);
  let revision = 0;
  const syncInput = (snapshot: DomainModelDocument) => {
    const captured = revision;
    return {
      workspace,
      document: snapshot,
      inputs,
      guard: createWorkspaceRevisionGuard(workspace, {
        inputs,
        sourceDigest,
        isCurrent: () => revision === captured,
      }),
    };
  };
  expect(await syncWorkspacePipeline(syncInput(document))).toMatchObject({
    kind: 'synced',
  });
  const previous = await readFiles(publishedPaths());
  const index = await readFile(workspace.index, 'utf8');

  const originalModel = await readModelRootBytes(workspace.model);
  const draft = path.join(workspace.root, 'drafts', 'pending-model');
  await cp(workspace.model, draft, { recursive: true });
  const originalDraft = await readModelRootBytes(draft);
  const bindingFile = path.join(
    workspace.root,
    'client',
    'client-binding.json',
  );
  const history = path.join(workspace.reports, 'previous-client-run.json');
  const checkpoint = path.join(
    workspace.cache,
    'checkpoints',
    'before-save.json',
  );
  const note = path.join(workspace.root, 'OWNER-NOTES.md');
  const template = readClientBindingTemplate(
    JSON.parse(await readFile(assetPath(assets[4]), 'utf8')),
  );
  const binding: ClientBinding = {
    kind: 'ClientBinding',
    source: template.source,
    data: {
      ...template.data,
      platform: 'web',
      build: {
        id: 'procurement-client',
        version: 'local-build',
        digest: template.data.specificationDigest,
      },
      ready: { testId: 'client-ready' },
      identity: { testId: 'current-user' },
    },
  };
  const ownerFiles = [
    [bindingFile, prettyCanonicalJson(binding)],
    [history, '{"schemaVersion":1,"conclusion":"failed"}\n'],
    [checkpoint, '{"description":"Saved before handoff"}\n'],
    [note, 'Owner approval still pending.\n'],
  ] as const;
  for (const [file, bytes] of ownerFiles) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
  }
  const protectedFiles = [
    ...ownerFiles.map(([file]) => file),
    workspace.config,
  ];
  const protectedBytes = await readFiles(protectedFiles);
  const expectOwnerFiles = async () => {
    expect(await readFiles(protectedFiles)).toEqual(protectedBytes);
    expect(await readModelRootBytes(workspace.model)).toEqual(originalModel);
    expect(await readModelRootBytes(draft)).toEqual(originalDraft);
  };

  const successor = structuredClone(document);
  successor.manifest.name = 'Unpublished revision';
  let stagingReached = false;
  const canceled = await syncWorkspacePipeline({
    ...syncInput(successor),
    async publish(commit) {
      stagingReached = true;
      revision++;
      return commit();
    },
  });
  expect(stagingReached).toBe(true);
  expect(canceled).toBeUndefined();
  expect(await readFiles(publishedPaths())).toEqual(previous);
  await expectOwnerFiles();

  expect(await syncWorkspacePipeline(syncInput(successor))).toMatchObject({
    kind: 'synced',
  });
  expect(await readFile(openapiPath(), 'utf8')).toContain(
    'Unpublished revision',
  );
  await expectOwnerFiles();

  const retired = await planWorkspaceDeliverables(
    workspace,
    { ...successor, stories: [], readStories: [], domainStories: [] },
    { openapi: false, tests: false, clearAcceptance: true },
  );
  const local = path.join(workspace.acceptance, 'owner-notes.md');
  await writeFile(local, 'Local note beside the generated suite.\n');
  const beforeRetirement = await readFiles(publishedPaths());
  await expect(commitWorkspaceDeliverables(workspace, retired)).rejects.toThrow(
    'owner-notes.md',
  );
  expect(await readFile(local, 'utf8')).toBe(
    'Local note beside the generated suite.\n',
  );
  expect(await readFiles(publishedPaths())).toEqual(beforeRetirement);
  const savedNote = path.join(workspace.root, 'acceptance-owner-notes.md');
  await rename(local, savedNote);
  expect(await commitWorkspaceDeliverables(workspace, retired)).toBe(true);
  for (const asset of assets)
    await expect(readFile(assetPath(asset))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  expect(await readFile(savedNote, 'utf8')).toBe(
    'Local note beside the generated suite.\n',
  );
  await expectOwnerFiles();
  for (const { file } of assets) expect(index).toContain(`/${file}`);
}, 15_000);
