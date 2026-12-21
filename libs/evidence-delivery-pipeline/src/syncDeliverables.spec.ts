import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  initializeWorkspace,
  WORKSPACE_RELATIVE_PATHS,
  readModelRoot,
  readPublishedDocumentation,
  verifyDirectoryOutput,
  workspacePaths,
} from '@evidence/model-io';
import {
  compactCanonicalJson,
  createEmptyDomainModel,
  digestBytes,
  prettyCanonicalJson,
  type Assumption,
} from '@evidence/schema';
import {
  implementationByteDigest,
  parseSuite,
  readPublishedImplementation,
  validateImplementationManifest,
  validatePublishedImplementationSlice,
} from '@evidence/acceptance';
import { createScalarDocumentationProjector } from './documentationProjector.js';
import { readImplementationContext } from '@evidence/acceptance-compiler';
import { buildDelivery } from '@evidence/api';
import { pointerTarget } from '@evidence/api/delivery';
import { projectModelStories } from '@evidence/model-core';
import { renderStoryReports } from './storyReferences.js';
import {
  projectDeliverables,
  projectWorkspaceImplementation,
  queryWorkspaceImplementation,
  renderDeliverables,
} from './renderDeliverables.js';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
  verifyWorkspaceImplementation,
} from './syncDeliverables.js';

let workspace: ReturnType<typeof workspacePaths>;
beforeEach(async () => {
  workspace = workspacePaths(
    await realpath(await mkdtemp(path.join(tmpdir(), 'evidence-sync-'))),
  );
});
afterEach(async () => rm(workspace.root, { recursive: true, force: true }));

const readFixture = () =>
  readModelRoot(
    path.resolve(
      import.meta.dirname,
      '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    ),
  );

it('exposes the versioned implementation projection to both readers without publishing workspace files', async () => {
  const { document } = await readFixture();
  const live = await projectWorkspaceImplementation(document, {
    acceptanceSource: { kind: 'live', generation: 'test-session', revision: 7 },
  });
  const staged = await projectWorkspaceImplementation(document, {
    publication: true,
  });
  if (live.kind !== 'live' || staged.kind !== 'publication')
    throw new Error('expected distinct reader entry points');
  expect(live.context.source).toMatchObject({
    kind: 'live',
    generation: 'test-session',
    revision: 7,
  });
  const authored = live.context.slices.find(({ data }) => data.firstCase)!;
  const target = authored.data.firstCase!;
  const { slice } = readImplementationContext(live.context, target);
  const { bindings, ...published } = readPublishedImplementation(
    { readImplementation: (file) => staged.artifacts.files[file] },
    target,
  );
  expect(published).toEqual(slice);
  expect(bindings.bruno.cases).toContainEqual(
    expect.objectContaining({ binding: expect.objectContaining(target) }),
  );
  expect(await readdir(workspace.root)).toEqual([]);
});

it('detects a missing capability card and rebuilds the implementation tree from source', async () => {
  const { document } = await readFixture();
  const output = path.join(workspace.delivery, 'implementation');
  const scope = { openapi: true, tests: true };
  const plan = await planWorkspaceDeliverables(workspace, document, scope);
  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual([]);
  expect(await readdir(workspace.acceptance)).not.toContain('index');

  const manifestFile = 'manifest.json';
  const manifestPath = path.join(output, manifestFile);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const removed = manifest.data.slices.pop().file as string;
  const cardPath = path.join(output, removed);
  await rm(cardPath);
  await writeFile(manifestPath, JSON.stringify(manifest));
  const verify = await planWorkspaceDeliverables(workspace, document, {
    ...scope,
    verify: true,
  });
  expect(verifyWorkspaceImplementation(workspace, verify)?.data).toMatchObject({
    conclusion: 'failed',
    findings: expect.arrayContaining([
      expect.objectContaining({
        file: removed,
        code: 'IMPLEMENTATION_ASSET_MISSING',
      }),
    ]),
  });
  expect(await readFile(manifestPath, 'utf8')).toBe(JSON.stringify(manifest));
  expect(verifyWorkspaceDeliverables(workspace, verify)).toEqual([
    {
      kind: 'missing',
      path: path.join(WORKSPACE_RELATIVE_PATHS.implementationDir, removed),
    },
    {
      kind: 'modified',
      path: path.join(WORKSPACE_RELATIVE_PATHS.implementationDir, manifestFile),
    },
  ]);

  await rm(output, { recursive: true });
  const live = await projectWorkspaceImplementation(document);
  if (live.kind !== 'live') throw Error('Expected live implementation context');
  const {
    data: { sliceKey },
  } = live.context.slices[0]!;
  expect(
    readImplementationContext(live.context, { sliceKey }).slice.data.sliceKey,
  ).toBe(sliceKey);
  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, verify)).toEqual([]);
  expect(
    verifyWorkspaceImplementation(workspace, verify)?.data.conclusion,
  ).toBe('passed');

  // A missing file referenced by an unchanged manifest can be restored in place.
  await rm(cardPath);
  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(await readFile(cardPath, 'utf8')).toBe(
    plan.implementationFiles![removed],
  );

  const bruno = Object.keys(plan.acceptanceFiles!).find((file) =>
    file.endsWith('.bru'),
  )!;
  const brunoPath = path.join(workspace.acceptance, bruno);
  await rm(brunoPath);
  expect(verifyWorkspaceImplementation(workspace, verify)?.data).toMatchObject({
    conclusion: 'failed',
    findings: expect.arrayContaining([
      expect.objectContaining({
        file: `${WORKSPACE_RELATIVE_PATHS.acceptanceDir}/${bruno}`,
        code: 'IMPLEMENTATION_ASSET_MISSING',
      }),
    ]),
  });
  await expect(readFile(brunoPath)).rejects.toMatchObject({ code: 'ENOENT' });
});

it.each(['business data', 'Bruno binding'] as const)(
  'preserves modified %s even when the old manifest repeats its new byte digest',
  async (change) => {
    const { document } = await readFixture();
    const first = await planWorkspaceDeliverables(workspace, document, {});
    expect(await commitWorkspaceDeliverables(workspace, first)).toBe(true);
    const directory = path.join(workspace.delivery, 'implementation');
    const manifestPath = path.join(directory, 'manifest.json');
    const manifest = validateImplementationManifest(
      JSON.parse(await readFile(manifestPath, 'utf8')),
    );
    const entry = manifest.data.slices.find(
      ({ coverage }) => coverage === 'exercised',
    )!;
    const file = path.join(directory, entry.file);
    const card = validatePublishedImplementationSlice(
      JSON.parse(await readFile(file, 'utf8')),
    );
    if (change === 'business data') card.data.summary = 'Local business edit';
    else card.bindings.bruno.formalAcceptance = 'Local acceptance instructions';
    const bytes = `${compactCanonicalJson(card)}\n`;
    entry.byteDigest = implementationByteDigest(bytes);
    const manifestBytes = `${compactCanonicalJson(manifest)}\n`;
    await writeFile(file, bytes);
    await writeFile(manifestPath, manifestBytes);

    document.manifest.name = 'New publication';
    const next = await planWorkspaceDeliverables(workspace, document, {});
    await expect(commitWorkspaceDeliverables(workspace, next)).rejects.toThrow(
      'IMPLEMENTATION_OUTPUT_UNOWNED',
    );
    expect(await readFile(file, 'utf8')).toBe(bytes);
    expect(await readFile(manifestPath, 'utf8')).toBe(manifestBytes);
    expect(
      await readFile(path.join(workspace.release, 'openapi.json'), 'utf8'),
    ).toBe(first.releaseFiles!['openapi.json']);
  },
);

it.each([
  ['protocol', 'credentials'],
  ['domainResources', 'reset'],
  ['triage', 'lookup'],
  ['toolBinding', 'isolation'],
] as const)(
  'preserves edited %s during export and cleanup even with a refreshed byte digest',
  async (key, field) => {
    const { document } = await readFixture();
    const first = await planWorkspaceDeliverables(workspace, document, {});
    expect(await commitWorkspaceDeliverables(workspace, first)).toBe(true);
    const directory = path.join(workspace.delivery, 'implementation');
    const manifestPath = path.join(directory, 'manifest.json');
    const manifest = validateImplementationManifest(
      JSON.parse(await readFile(manifestPath, 'utf8')),
    );
    const entry = manifest.data.shared[key];
    const file = path.join(directory, entry.file);
    const original = JSON.parse(await readFile(file, 'utf8'));
    const format =
      key === 'toolBinding'
        ? (value: unknown) => `${compactCanonicalJson(value)}\n`
        : prettyCanonicalJson;
    const verify = await planWorkspaceDeliverables(workspace, document, {
      verify: true,
    });
    const cleanup = await planWorkspaceDeliverables(
      workspace,
      {
        ...document,
        stories: [],
        domainStories: [],
        readStories: [],
      },
      { clearAcceptance: true, openapi: false, tests: false },
    );
    expect(cleanup.implementationFiles).toEqual({});
    const mutations = [
      {},
      {
        ...original,
        data: { ...original.data, [field]: 'Local operator edit' },
      },
      { ...original, source: { ...original.source, modelId: 'foreign-model' } },
    ];
    for (const asset of mutations) {
      const bytes = format(asset);
      entry.byteDigest = implementationByteDigest(bytes);
      const manifestBytes = `${compactCanonicalJson(manifest)}\n`;
      await writeFile(file, bytes);
      await writeFile(manifestPath, manifestBytes);
      expect(
        verifyWorkspaceImplementation(workspace, verify)?.data,
      ).toMatchObject({
        conclusion: 'failed',
        findings: expect.arrayContaining([
          expect.objectContaining({
            file: entry.file,
            code: 'IMPLEMENTATION_ASSET_IDENTITY',
          }),
        ]),
      });
      for (const plan of [first, cleanup])
        await expect(
          commitWorkspaceDeliverables(workspace, plan),
        ).rejects.toThrow(
          `IMPLEMENTATION_OUTPUT_UNOWNED: Preserve edited or unmanaged implementation files before exporting again. Error: IMPLEMENTATION_ASSET_IDENTITY: ${entry.file}`,
        );
      expect(await readFile(file, 'utf8')).toBe(bytes);
      expect(await readFile(manifestPath, 'utf8')).toBe(manifestBytes);
      expect(
        await readFile(path.join(workspace.release, 'openapi.json'), 'utf8'),
      ).toBe(first.releaseFiles!['openapi.json']);
    }
    await rm(file);
    expect(await commitWorkspaceDeliverables(workspace, first)).toBe(true);
    expect(await readFile(file, 'utf8')).toBe(
      first.implementationFiles![entry.file],
    );
  },
);

it('returns the same partial story frontier for the compiled prefix and an exact uncompiled occurrence', async () => {
  const { document } = await readFixture();
  const signed = { flowId: 'payment', occurrenceId: 'payment#signed' };
  const requested = { flowId: 'payment', occurrenceId: 'payment#requested' };
  const ready = await queryWorkspaceImplementation(workspace.root, document, {
    target: requested,
  });
  expect(ready).toMatchObject({ status: 'available', selection: requested });
  delete document.stories[0]!.steps[1]!.asOf;

  const frontier = expect.objectContaining({
    storyId: 'payment',
    compiledPrefixLength: 1,
    frontierStepId: 'requested',
    steps: expect.arrayContaining([
      expect.objectContaining({
        stepKey: requested.occurrenceId,
        status: 'frontier',
        ownGaps: expect.arrayContaining([
          expect.objectContaining({ kind: 'missing_as_of' }),
        ]),
      }),
    ]),
  });
  for (const audience of ['full', 'frontend', 'backend', 'testing'] as const) {
    const prefix = await queryWorkspaceImplementation(
      workspace.root,
      document,
      { target: signed, audience },
    );
    const missing = await queryWorkspaceImplementation(
      workspace.root,
      document,
      { target: requested, audience },
    );
    expect(prefix).toMatchObject({
      status: 'available',
      audience,
      selection: signed,
      storyReadiness: expect.arrayContaining([frontier]),
    });
    expect(missing).toMatchObject({
      status: 'uncompiled',
      audience,
      selection: requested,
      storyReadiness: [frontier],
      step: { stepKey: requested.occurrenceId, status: 'frontier' },
      snapshot: prefix.snapshot,
      planDigest: prefix.planDigest,
    });
    if (missing.status === 'uncompiled' && missing.full) {
      expect(
        await queryWorkspaceImplementation(
          workspace.root,
          document,
          missing.full,
        ),
      ).toMatchObject({
        status: 'uncompiled',
        audience: 'full',
        storyReadiness: [frontier],
      });
    } else {
      expect(audience).toBe('full');
    }
  }
  await expect(
    queryWorkspaceImplementation(workspace.root, document, {
      target: { ...requested, occurrenceId: 'payment#nonexistent' },
    }),
  ).rejects.toThrow('SLICE_TARGET');
  expect(await readdir(workspace.root)).toEqual([]);
});

it('publishes, verifies, and repairs documentation against the same release snapshot', async () => {
  const { document } = await readFixture();
  await initializeWorkspace(workspace.root, document);
  const options = {
    openapi: true,
    tests: true,
  };
  const first = await planWorkspaceDeliverables(workspace, document, options);
  await commitWorkspaceDeliverables(workspace, first);
  const verify = () =>
    planWorkspaceDeliverables(workspace, document, {
      ...options,
      verify: true,
    });
  expect(verifyWorkspaceDeliverables(workspace, await verify())).toEqual([]);
  expect(await readFile(workspace.index, 'utf8')).toContain(
    '.evidence/delivery/docs/index.html',
  );
  const testsOnly = await planWorkspaceDeliverables(workspace, document, {
    openapi: false,
    tests: true,
    verify: true,
  });
  expect(verifyWorkspaceDeliverables(workspace, testsOnly)).toEqual([]);
  const before = await readFile(
    path.join(workspace.documentation, 'index.html'),
    'utf8',
  );
  const openapi = first.releaseFiles!['openapi.json']!;
  const embedded = before.match(/id="openapi">([^]*?)<\/script>/u)?.[1];
  expect(JSON.parse(embedded!)).toEqual(JSON.parse(openapi));
  const [operationPath, methods] = Object.entries<{
    get?: { operationId?: string };
  }>(JSON.parse(openapi).paths).find(([, value]) => value.get?.operationId)!;
  const identity = {
    method: 'GET',
    path: operationPath,
    operationId: methods.get!.operationId!,
    modelDigest: JSON.parse(first.releaseFiles!['delivery-status.json']!)
      .modelDigest,
    openApiDigest: digestBytes(openapi),
  };
  expect(
    readPublishedDocumentation(workspace.root, identity).matchesCurrentModel,
  ).toBe(true);
  expect(
    readPublishedDocumentation(workspace.root, {
      ...identity,
      openApiDigest: '0'.repeat(64),
    }).matchesCurrentModel,
  ).toBe(false);
  expect(
    readPublishedDocumentation(workspace.root, {
      ...identity,
      modelDigest: `sha256:${'0'.repeat(64)}`,
    }).matchesCurrentModel,
  ).toBe(false);
  expect(() =>
    readPublishedDocumentation(workspace.root, { ...identity, method: 'POST' }),
  ).toThrow('没有所选操作');
  const asset = path.join(workspace.documentation, 'scalar.js');
  await rm(asset);
  expect(verifyWorkspaceDeliverables(workspace, await verify())).toContainEqual(
    {
      kind: 'missing',
      path: '.evidence/delivery/docs/scalar.js',
    },
  );
  await expect(readFile(asset)).rejects.toMatchObject({ code: 'ENOENT' });
  await rm(path.join(workspace.release, 'delivery-status.json'));
  await commitWorkspaceDeliverables(
    workspace,
    await planWorkspaceDeliverables(workspace, document, options),
  );
  expect(verifyWorkspaceDeliverables(workspace, await verify())).toEqual([]);
  await writeFile(asset, 'user edit');
  expect(() => readPublishedDocumentation(workspace.root, identity)).toThrow(
    '已修改',
  );
  await expect(commitWorkspaceDeliverables(workspace, first)).rejects.toThrow(
    'DOCUMENTATION_UNOWNED',
  );
  expect(await readFile(asset, 'utf8')).toBe('user edit');
  expect(
    await readFile(path.join(workspace.documentation, 'index.html'), 'utf8'),
  ).toBe(before);
});

it('rejects older documentation even with matching documentation digests and operation IDs', async () => {
  const { document } = await readFixture();
  await initializeWorkspace(workspace.root, document);
  const options = { openapi: true };
  const first = await planWorkspaceDeliverables(workspace, document, options);
  await commitWorkspaceDeliverables(workspace, first);
  const draft = structuredClone(document);
  draft.manifest.name += ' successor';
  await expect(
    planWorkspaceDeliverables(workspace, draft, {
      ...options,
      documentationProjector: () => first.documentationFiles!,
    }),
  ).rejects.toThrow('DOCUMENTATION_RELEASE_MISMATCH');
  const entry = path.join(workspace.release, 'openapi.json');
  expect(await readFile(entry, 'utf8')).toBe(
    first.releaseFiles!['openapi.json'],
  );

  const next = await planWorkspaceDeliverables(workspace, draft, options);
  await commitWorkspaceDeliverables(workspace, next);
  const contract = next.releaseFiles!['openapi.json']!;
  const status = JSON.parse(next.releaseFiles!['delivery-status.json']!);
  const [operationPath, methods] = Object.entries<{
    get?: { operationId?: string };
  }>(JSON.parse(contract).paths).find(([, value]) => value.get?.operationId)!;
  const identity = {
    path: operationPath,
    method: 'GET',
    operationId: methods.get!.operationId!,
    modelDigest: status.modelDigest,
    openApiDigest: digestBytes(contract),
  };
  expect(
    readPublishedDocumentation(workspace.root, identity).matchesCurrentModel,
  ).toBe(true);
  const stale = first.documentationFiles!['index.html']!;
  await writeFile(path.join(workspace.documentation, 'index.html'), stale);
  status.documentation['index.html'] = digestBytes(stale);
  await writeFile(
    path.join(workspace.release, 'delivery-status.json'),
    JSON.stringify(status),
  );
  expect(() => readPublishedDocumentation(workspace.root, identity)).toThrow(
    '离线 API 文档与已发布 OpenAPI 不一致',
  );
  expect(
    verifyWorkspaceDeliverables(
      workspace,
      await planWorkspaceDeliverables(workspace, draft, {
        ...options,
        verify: true,
      }),
    ),
  ).toContainEqual({
    kind: 'modified',
    path: '.evidence/delivery/docs/index.html',
  });
  expect(
    await readFile(path.join(workspace.documentation, 'index.html'), 'utf8'),
  ).toBe(stale);
});

it('blocks missing and corrupted installed Scalar resources without modifying the prior release', async () => {
  const { document } = await readFixture();
  const options = { openapi: true };
  const first = await planWorkspaceDeliverables(workspace, document, options);
  await commitWorkspaceDeliverables(workspace, first);
  const directory = path.join(workspace.root, 'installed-scalar') + path.sep;
  await mkdir(directory);
  const script = path.join(directory, 'scalar.js');
  await copyFile(new URL('../scalar/scalar.js', import.meta.url), script);
  const project = (verify: boolean) =>
    planWorkspaceDeliverables(workspace, document, {
      ...options,
      verify,
      documentationProjector: createScalarDocumentationProjector(
        pathToFileURL(directory),
      ),
    });
  await expect(project(false)).rejects.toThrow(
    'DOCUMENTATION_ASSETS_MISSING: Scalar scalar.LICENSE.txt',
  );
  await writeFile(script, 'modified asset');
  await expect(project(true)).rejects.toThrow(
    'DOCUMENTATION_ASSET_INTEGRITY: Scalar scalar.js',
  );
  expect(verifyWorkspaceDeliverables(workspace, first)).toEqual([]);
});

it('aborts the release if documentation changes while replacement is staged', async () => {
  const { document } = await readFixture();
  const options = {
    openapi: true,
  };
  const first = await planWorkspaceDeliverables(workspace, document, options);
  await commitWorkspaceDeliverables(workspace, first);
  const release = path.join(workspace.release, 'openapi.json');
  const original = await readFile(release);
  const nextDocument = structuredClone(document);
  nextDocument.manifest.name += ' changed';
  const next = await planWorkspaceDeliverables(
    workspace,
    nextDocument,
    options,
  );
  const extra = path.join(workspace.documentation, 'notes.txt');
  await expect(
    commitWorkspaceDeliverables(workspace, next, {
      async publish(commit) {
        await writeFile(extra, 'keep my notes');
        return commit();
      },
    }),
  ).rejects.toThrow('DELIVERY_OUTPUT_CHANGED');
  expect(await readFile(extra, 'utf8')).toBe('keep my notes');
  expect(await readFile(release)).toEqual(original);
});

it('represents an empty selected implementation scope explicitly', async () => {
  const staged = await projectWorkspaceImplementation(
    createEmptyDomainModel(),
    { publication: true },
  );
  if (staged.kind !== 'publication')
    throw new Error('expected a staged manifest');
  expect(staged.artifacts.manifest.data).toMatchObject({
    slices: [],
    emptyReason: expect.any(String),
    bruno: {
      gates: { full: { flowCount: 0, requestCount: 0, command: null } },
    },
  });
  expect(
    Object.keys(staged.artifacts.files).some((file) =>
      file.startsWith('slices/'),
    ),
  ).toBe(false);
});

it('rejects a renderer that omits a dynamic implementation card', async () => {
  const { document } = await readFixture();
  await expect(
    planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
      async render(...args) {
        const rendered = await renderDeliverables(...args);
        const implementation = { ...rendered.implementationFiles };
        const missing = Object.keys(implementation).find((file) =>
          file.startsWith('slices/'),
        );
        if (!missing)
          throw Error('Procurement fixture has no implementation card');
        delete implementation[missing];
        return { ...rendered, implementationFiles: implementation };
      },
    }),
  ).rejects.toThrow(/IMPLEMENTATION_ASSET_MISSING: slices\/.*\.json/);
});

it.each([false, true])(
  'requires independent acceptance input for a tests-only plan with verify=%s',
  async (verify) => {
    const { document } = await readFixture();
    await expect(
      planWorkspaceDeliverables(workspace, document, {
        openapi: false,
        tests: true,
        verify,
        async render(...args) {
          return {
            ...(await renderDeliverables(...args)),
            acceptanceInput: undefined,
          };
        },
      }),
    ).rejects.toThrow(
      'DEFAULT_PRODUCT_INPUT: required acceptance verification input',
    );
    expect(await readdir(workspace.root)).toEqual([]);
  },
);

it('checks revision currency before writing any artifacts', async () => {
  const { document } = await readFixture();
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  const before = verifyWorkspaceDeliverables(workspace, plan);
  expect(before).toContainEqual({
    kind: 'missing',
    path: '.evidence/delivery/release/openapi.json',
  });
  const committed = await commitWorkspaceDeliverables(workspace, plan, {
    beforeCommit: async () => false,
  });
  expect(committed).toBe(false);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual(before);

  expect(await commitWorkspaceDeliverables(workspace, plan)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual([]);
});

it('retains the acceptance plan when the first payment step and dependent read are unready', async () => {
  const { document } = await readFixture();
  const options = { openapi: true, tests: true };
  const prior = await planWorkspaceDeliverables(workspace, document, options);
  expect(await commitWorkspaceDeliverables(workspace, prior)).toBe(true);
  const manifestPath = path.join(
    workspace.acceptance,
    'evidence-acceptance.json',
  );
  const manifest = await readFile(manifestPath, 'utf8');
  expect(parseSuite(manifest).data.flows.map(({ id }) => id)).toEqual(
    expect.arrayContaining(['payment', document.readStories[0]!.id]),
  );

  delete document.stories[0]!.steps[0]!.asOf;
  const { compiledAcceptance } = await projectDeliverables(document, options);
  expect(compiledAcceptance?.plan.data).toMatchObject({
    flows: [],
    storyReadiness: expect.arrayContaining([
      expect.objectContaining({ storyId: 'payment', compiledPrefixLength: 0 }),
    ]),
  });
  await expect(
    planWorkspaceDeliverables(workspace, document, options),
  ).rejects.toThrow('without executable flows');
  expect(verifyWorkspaceDeliverables(workspace, prior)).toEqual([]);

  const openapi = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: false,
  });
  expect(openapi.releaseFiles?.['openapi.json']).toBeDefined();
  expect(openapi.acceptanceFiles).toBeUndefined();
  expect(await commitWorkspaceDeliverables(workspace, openapi)).toBe(true);
  expect(await readFile(manifestPath, 'utf8')).toBe(manifest);
});

// Regression for f883cd2d2.
it.each([1, 2])(
  'publishes exactly the first %i ready steps in both OpenAPI and Bruno',
  async (frontier) => {
    const { document } = await readFixture();
    const story = document.stories[0]!;
    const initial = await planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
    });
    await commitWorkspaceDeliverables(workspace, initial);
    // The accepted contract can rely on the service stamping the signing time.
    delete story.steps[0]!.values.signed_at;
    delete story.steps[frontier]!.asOf;
    const partial = await planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
    });
    const release = Object.entries(partial.releaseFiles ?? {})
      .filter(([file]) => file !== 'delivery-status.json')
      .map(([, content]) => content)
      .join('\n');
    expect(release).toContain(`"signed_at": "${story.steps[0]!.asOf}"`);
    const acceptance = partial.acceptanceFiles!;
    const requests = Object.entries(acceptance)
      .filter(([path]) => path.startsWith('00-smoke/') && path.endsWith('.bru'))
      .map(([, content]) => content)
      .join('\n');
    for (const [index, step] of story.steps.entries()) {
      const ref = `${story.id}#${step.id}`;
      expect(release.includes(ref), ref).toBe(index < frontier);
      expect(requests.includes(`name: ${ref}\n`), ref).toBe(index < frontier);
    }
    expect(partial.warnings).toContainEqual(
      expect.objectContaining({ code: 'STORY_ACCEPTANCE_FRONTIER' }),
    );
    expect(await commitWorkspaceDeliverables(workspace, partial)).toBe(true);
    expect(verifyWorkspaceDeliverables(workspace, partial)).toEqual([]);
    expect(verifyWorkspaceDeliverables(workspace, initial)).not.toEqual([]);
  },
);

it('publishes all steps with pending assumptions without serializing the review ledger into OpenAPI or Bruno', async () => {
  const { document } = await readFixture();
  const story = document.stories[0]!;
  const [first, second] = story.steps;
  const makeAssumption = (suffix: string, stepId: string): Assumption => ({
    type: 'assumption',
    id: `assumption.${suffix}`,
    impact: 'high',
    status: 'ai_assumed',
    category: 'rights_direction',
    summary: `private-review-summary-${suffix}`,
    rationale: '待明确发出凭证的责任。',
    currentChoice: '经办人发出',
    alternatives: [
      {
        id: 'other-party',
        label: '另一方发出',
        businessEffect: '更换发出凭证的责任人。',
      },
    ],
    targetRefs: [{ storyId: story.id, stepId }],
  });
  const firstDecision = makeAssumption('first', first!.id);
  document.assumptions = [firstDecision, makeAssumption('second', second!.id)];
  document.disputes = [
    {
      type: 'dispute_playback',
      id: 'dispute.proof',
      title: 'private-dispute-title',
      challengerRole: '采购方',
      claim: '10 点前已签单。',
      evidenceChain: [
        {
          stepRef: { storyId: story.id, stepId: first!.id },
          evidenceLabel: '订单',
          proofField: 'asOf',
          explanation: '核对签署时点。',
        },
      ],
      verdict: '查阅签单记录。',
      status: 'pending_review',
    },
  ];
  const plan = () =>
    planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
    });
  const deadline = document.entities
    .find(({ id }) => id === second!.workObjectRef)!
    .attributes!.find(({ timeRole }) => timeRole === 'deadline')!;
  deadline.keyData = true;
  delete deadline.source;
  const partial = await plan();
  expect(partial.stats?.stepCount).toBeGreaterThanOrEqual(story.steps.length);
  const expectedPending = document.assumptions.map(
    ({ id, summary, impact }) => ({
      id,
      summary,
      impact,
      storyIds: [story.id],
    }),
  );
  expect(partial.pendingAssumptions).toEqual(expectedPending);
  expect(await commitWorkspaceDeliverables(workspace, partial)).toBe(true);
  expect(
    JSON.parse(
      await readFile(
        path.join(workspace.release, 'delivery-status.json'),
        'utf8',
      ),
    ).pendingAssumptions,
  ).toEqual(expectedPending);
  const release = Object.entries(partial.releaseFiles ?? {})
    .filter(([file]) => file !== 'delivery-status.json')
    .map(([, content]) => content)
    .join('\n');
  const requests = Object.entries(partial.acceptanceFiles ?? {})
    .filter(([file]) => file.startsWith('00-smoke/') && file.endsWith('.bru'))
    .map(([, content]) => content)
    .join('\n');
  for (const content of [release, requests]) {
    expect(content).toContain(`${story.id}#${first!.id}`);
    expect(content).toContain(`${story.id}#${second!.id}`);
    expect(content).not.toMatch(
      /private-review-summary|private-dispute-title|assumption\.first/,
    );
  }
});

it('replaces generated acceptance and implementation artifacts, but preserves edits and blocks the corresponding release', async () => {
  const { document } = await readFixture();
  const plan = () =>
    planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
    });
  const initial = await plan();
  await commitWorkspaceDeliverables(workspace, initial);
  document.manifest.name = 'Updated procurement';
  const next = await plan();
  for (const name of [
    'evidence-acceptance.json',
    'collection.bru',
    'bruno-tool-binding.json',
  ]) {
    const file = path.join(workspace.acceptance, name);
    const original = await readFile(file, 'utf8');
    await writeFile(file, 'local changes');
    await expect(commitWorkspaceDeliverables(workspace, next)).rejects.toThrow(
      '验收目录含外部修改',
    );
    expect(await readFile(file, 'utf8')).toBe('local changes');
    await writeFile(file, original);
    expect(verifyWorkspaceDeliverables(workspace, initial)).toEqual([]);
  }
  const collection = path.join(workspace.acceptance, 'collection.bru');
  await rm(collection);
  await mkdir(collection);
  const note = path.join(collection, 'notes.md');
  await writeFile(note, 'user file at a managed path');
  await expect(commitWorkspaceDeliverables(workspace, next)).rejects.toThrow(
    'collection.bru/notes.md',
  );
  expect(await readFile(note, 'utf8')).toBe('user file at a managed path');
  await rm(collection, { recursive: true });
  const implementation = path.join(workspace.delivery, 'implementation');
  const manifest = path.join(implementation, 'manifest.json');
  const original = await readFile(manifest, 'utf8');
  const edited = original + '\n';
  await writeFile(manifest, edited);
  await expect(commitWorkspaceDeliverables(workspace, next)).rejects.toThrow(
    'IMPLEMENTATION_OUTPUT_UNOWNED',
  );
  expect(await readFile(manifest, 'utf8')).toBe(edited);
  expect(
    await readFile(path.join(workspace.release, 'openapi.json'), 'utf8'),
  ).toBe(initial.releaseFiles!['openapi.json']);
  await writeFile(manifest, original);
  expect(await commitWorkspaceDeliverables(workspace, next)).toBe(true);
  expect(verifyWorkspaceDeliverables(workspace, next)).toEqual([]);
  expect(verifyWorkspaceDeliverables(workspace, initial)).not.toEqual([]);

  const cleared = await planWorkspaceDeliverables(workspace, document, {
    openapi: false,
    tests: false,
    clearAcceptance: true,
  });
  const extra = path.join(workspace.acceptance, 'notes.md');
  await writeFile(extra, 'owner notes');
  await expect(commitWorkspaceDeliverables(workspace, cleared)).rejects.toThrow(
    'notes.md',
  );
  expect(await readFile(extra, 'utf8')).toBe('owner notes');
  await rm(extra);
  expect(await commitWorkspaceDeliverables(workspace, cleared)).toBe(true);
  expect(await readdir(workspace.acceptance)).toEqual([]);
  expect(await readdir(implementation)).toEqual([]);
});

it('blocks a newly appearing CLAUDE.md during publication', async () => {
  const { document } = await readFixture();
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  await commitWorkspaceDeliverables(workspace, plan);
  const next = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  await expect(
    commitWorkspaceDeliverables(workspace, next, {
      async publish(commit) {
        await writeFile(
          path.join(workspace.root, 'CLAUDE.md'),
          '<!-- EVIDENCE:START -->\ncorrupted\n<!-- EVIDENCE:END -->',
        );
        return commit();
      },
    }),
  ).rejects.toThrow(
    'DELIVERY_OUTPUT_CHANGED: CLAUDE.md changed during staging',
  );
  expect(
    await readFile(path.join(workspace.root, 'CLAUDE.md'), 'utf8'),
  ).toContain('corrupted');
});

it('keeps the previous trees when owner notes change during staging', async () => {
  const { document } = await readFixture();
  const prior = await planWorkspaceDeliverables(workspace, document, {});
  await commitWorkspaceDeliverables(workspace, prior);
  const release = path.join(workspace.release, 'openapi.json');
  const agents = path.join(workspace.root, 'AGENTS.md');
  const originalRelease = await readFile(release);
  const updatedAgents = Buffer.concat([
    await readFile(agents),
    Buffer.from('\nOwner edit.\n'),
  ]);
  const draft = structuredClone(document);
  draft.manifest.name = 'Next release';
  const next = await planWorkspaceDeliverables(workspace, draft, {});
  await expect(
    commitWorkspaceDeliverables(workspace, next, {
      async publish(commit) {
        await writeFile(agents, updatedAgents);
        return commit();
      },
    }),
  ).rejects.toThrow('DELIVERY_OUTPUT_CHANGED: AGENTS.md');
  expect(await readFile(agents)).toEqual(updatedAgents);
  expect(await readFile(release)).toEqual(originalRelease);
});

it('blocks the whole workflow publication if an unmanaged workflow appears after planning', async () => {
  const plan = await planWorkspaceDeliverables(
    workspace,
    createEmptyDomainModel(),
    {
      openapi: false,
      tests: false,
    },
  );
  const gate = path.join(workspace.workflows, 'evidence-contract-gate.yml');
  await mkdir(workspace.workflows, { recursive: true });
  await writeFile(gate, 'user workflow');
  await expect(commitWorkspaceDeliverables(workspace, plan)).rejects.toThrow(
    'WORKFLOW_NOT_MANAGED',
  );
  expect(await readFile(gate, 'utf8')).toBe('user workflow');
  expect(await readdir(workspace.workflows)).toEqual([
    'evidence-contract-gate.yml',
  ]);
});

it('does not turn static prerequisites into implicit journeys', async () => {
  const { document } = await readFixture();
  const story = document.stories[0]!;
  document.stories.push({
    ...story,
    id: 'follow-up',
    prerequisites: [{ storyId: story.id }],
    steps: [story.steps[0]!],
  });
  const { storyFiles } = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: false,
  });
  expect(storyFiles?.['journeys.md']).toContain('当前模型没有显式旅程');
  expect(storyFiles?.['journeys.md']).not.toContain('```mermaid');
  expect(storyFiles?.['story.md']).toContain('id="story-follow-up"');
  expect(storyFiles?.['story.md']).not.toContain('journeys.md#');
});

it('resolves an escaped story link to POST on a Path Item shared with GET', async () => {
  const { document } = await readModelRoot(
    path.resolve(
      import.meta.dirname,
      '../../../examples/workflows/order-evolution/v1/.evidence/model',
    ),
  );
  const snapshot = buildDelivery(document);
  const escaped = '/archive/~orders(1)';
  const item = snapshot.openapi.paths['/orders']!;
  delete snapshot.openapi.paths['/orders'];
  snapshot.openapi.paths[escaped] = item;
  const reports = renderStoryReports(
    document,
    {
      ...snapshot,
      routes: snapshot.routes.map((route) =>
        route.path === '/orders' ? { ...route, path: escaped } : route,
      ),
    },
    projectModelStories(document, { allFlows: true }).projections,
  );
  const output = Object.values(reports).join('\n');
  const pointer = '#/paths/~1archive~1~0orders%281%29/post';
  expect(item.get).toBeDefined();
  expect(output).toContain(
    `[\`${item.post!.operationId}\`](../delivery/release/openapi.json${pointer})`,
  );
  expect(pointerTarget(snapshot.openapi, pointer)).toBe(item.post);
});

it('publishes expanded journey and story links, verifies both reports and preserves source files', async () => {
  const example = workspacePaths(
    path.resolve(import.meta.dirname, '../../../examples/column-subscription'),
  );
  const { document } = await readModelRoot(example.model);
  await initializeWorkspace(workspace.root, document);

  const ids = await readdir(workspace.journeys);
  expect(ids).toHaveLength(document.journeys.length);
  const source = path.join(workspace.journeys, ids[0]!);
  const original = await readFile(source, 'utf8');
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: false,
  });
  await commitWorkspaceDeliverables(workspace, plan);
  expect(await readFile(source, 'utf8')).toBe(original);
  const story = path.join(workspace.stories, 'story.md');
  const journeys = path.join(workspace.stories, 'journeys.md');
  const markdown = await readFile(story, 'utf8');
  const report = await readFile(journeys, 'utf8');
  expect(markdown).not.toContain('前置事实摘要');
  expect(markdown).toContain(
    'journeys.md#journey-journey-subscribe-third-party-step-3',
  );
  expect(markdown).toContain('旅程提供方');
  expect(markdown).not.toContain('端到端分幕总览');
  expect(markdown).not.toContain('id="story-journey-monthly-royalty"');
  expect(report).toContain('端到端分幕总览');
  expect(report).toContain(
    '前置绑定 `sub2` · 第二位订阅读者 · 时钟偏移 `+P2D`',
  );
  const [normal, recovery] = report.split('## 异常与补救旅程');
  expect(normal).toContain('## 正常端到端旅程');
  expect(normal).toContain('### 订阅收入与月度稿酬结算');
  expect(recovery).toContain('### 作者违约与读者退款');
  expect(report.match(/^### /gmu)).toHaveLength(document.journeys.length);
  expect(report).toContain('```mermaid');
  expect(report).toContain(
    'subscribe-core/@payment-proof-slot/third-party-pay#transfer',
  );
  expect(report).toContain('`signContractSubscription`');
  expect(report).toContain('`ev:sign-subscription`');
  expect(report).toContain('sub2#subscribe-1');
  for (const [, anchor] of markdown.matchAll(/journeys\.md#([^)]+)/g))
    expect(report).toContain(`id="${anchor}"`);
  await writeFile(path.join(workspace.stories, 'story.json'), 'separate');
  await writeFile(story, 'stale');
  await rm(journeys);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual(
    expect.arrayContaining([
      { kind: 'modified', path: '.evidence/stories/story.md' },
      { kind: 'missing', path: '.evidence/stories/journeys.md' },
    ]),
  );
  await commitWorkspaceDeliverables(workspace, plan);
  expect(verifyWorkspaceDeliverables(workspace, plan)).toEqual([]);
  expect(
    await readFile(path.join(workspace.stories, 'story.json'), 'utf8'),
  ).toBe('separate');
}, 15000);

it('stages outside the publication lock and rechecks the revision before the first swap', async () => {
  const { document } = await readFixture();
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi: true,
    tests: true,
  });
  let current = true;
  const files = () => readdir(path.dirname(workspace.release));
  expect(
    await commitWorkspaceDeliverables(workspace, plan, {
      beforeCommit: () => current,
      async publish(commit) {
        expect(
          (await files()).some((f) => f.startsWith('.release.stage-')),
        ).toBe(true);
        expect((await files()).includes('release')).toBe(false);
        current = false;
        return commit();
      },
    }),
  ).toBe(false);
  expect(await files()).toEqual([]);
  expect(
    (await readdir(path.dirname(workspace.acceptance))).some((f) =>
      f.includes('.stage-'),
    ),
  ).toBe(false);
});

it('preserves changes made to a previously generated contract while its replacement was staged', async () => {
  const { document } = await readFixture();
  const plan = () =>
    planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: true,
    });
  const first = await plan();
  await commitWorkspaceDeliverables(workspace, first);
  const contract = path.join(workspace.release, 'openapi.json');
  const suite = path.join(workspace.acceptance, 'evidence-acceptance.json');
  const original = await readFile(suite);
  document.manifest.name = 'New name';
  await expect(
    commitWorkspaceDeliverables(workspace, await plan(), {
      async publish(commit) {
        await writeFile(contract, 'changed during stage');
        return commit();
      },
    }),
  ).rejects.toThrow('DELIVERY_OUTPUT_CHANGED');
  expect(await readFile(contract, 'utf8')).toBe('changed during stage');
  expect(await readFile(suite)).toEqual(original);
});

it.each(['topology.json', 'openapi.json', 'delivery-status.json'] as const)(
  'rejects tests-only publication when %s changes after planning',
  async (changedFile) => {
    const { document } = await readFixture();
    const previous = await planWorkspaceDeliverables(workspace, document, {
      tests: true,
    });
    await commitWorkspaceDeliverables(workspace, previous);
    const release = await planWorkspaceDeliverables(workspace, document, {
      openapi: true,
    });
    await commitWorkspaceDeliverables(workspace, release);
    const next = await planWorkspaceDeliverables(workspace, document, {
      tests: true,
    });
    const previousManifest = validateImplementationManifest(
      JSON.parse(previous.implementationFiles!['manifest.json']!),
    );
    const nextManifest = validateImplementationManifest(
      JSON.parse(next.implementationFiles!['manifest.json']!),
    );
    expect(previousManifest.data.openApiBase).toBe('model-projection');
    expect(previousManifest.data.openApi).not.toHaveProperty('file');
    expect(nextManifest.data).toMatchObject({
      openApiBase: 'release-root',
      openApi: { file: 'openapi.json' },
    });
    expect(next.referencedRelease?.digests).toHaveProperty(['topology.json']);
    const index = path.join(workspace.evidence, 'INDEX.md');
    const agents = path.join(workspace.root, 'AGENTS.md');
    const previousIndex = await readFile(index);
    const previousAgents = await readFile(agents);
    const expectedRelease = { ...release.releaseFiles! };

    if (changedFile === 'topology.json') {
      delete expectedRelease[changedFile];
    } else if (changedFile === 'openapi.json') {
      const draft = structuredClone(document);
      draft.manifest.name = 'New published version';
      const replacement = await planWorkspaceDeliverables(workspace, draft, {
        openapi: true,
      });
      Object.assign(expectedRelease, replacement.releaseFiles);
      expect(expectedRelease[changedFile]).not.toBe(
        release.releaseFiles![changedFile],
      );
    } else {
      const status = JSON.parse(expectedRelease[changedFile]!);
      status.modelId = 'different-model';
      expectedRelease[changedFile] = JSON.stringify(status);
    }

    await expect(
      commitWorkspaceDeliverables(workspace, next, {
        async publish(commit) {
          if (changedFile === 'topology.json') {
            await rm(path.join(workspace.release, changedFile));
          } else {
            for (const [name, content] of Object.entries(expectedRelease)) {
              if (content !== release.releaseFiles![name])
                await writeFile(path.join(workspace.release, name), content);
            }
          }
          return commit();
        },
      }),
    ).rejects.toThrow(`DELIVERY_OUTPUT_CHANGED: ${changedFile}`);
    expect(
      verifyDirectoryOutput(workspace.acceptance, previous.acceptanceFiles!)
        .synchronized,
    ).toBe(true);
    expect(
      verifyDirectoryOutput(
        path.join(workspace.delivery, 'implementation'),
        previous.implementationFiles!,
      ).synchronized,
    ).toBe(true);
    expect(await readFile(index)).toEqual(previousIndex);
    expect(await readFile(agents)).toEqual(previousAgents);
    expect(
      verifyDirectoryOutput(workspace.release, expectedRelease).synchronized,
    ).toBe(true);
  },
);
