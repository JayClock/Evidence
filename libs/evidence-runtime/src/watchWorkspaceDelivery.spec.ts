import {
  cp,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  readStableModelRoot,
  watchModelSource,
  withStagedDirectories,
  workspacePaths,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { withWorkspaceLease } from './lease.js';
import { syncWorkspaceArtifacts } from './syncWorkspaceArtifacts.js';
import { watchWorkspaceDelivery } from './watchWorkspaceDelivery.js';

vi.mock('@evidence/model-io', async (importOriginal) => {
  const original = await importOriginal<typeof import('@evidence/model-io')>();
  return {
    ...original,
    readStableModelRoot: vi.fn(original.readStableModelRoot),
    watchModelSource: vi.fn<typeof watchModelSource>(),
    withStagedDirectories: vi.fn(original.withStagedDirectories),
  };
});
vi.mock('./syncWorkspaceArtifacts.js', { spy: true });
vi.setConfig({ testTimeout: 15_000 });

const realStaging = (
  await vi.importActual<typeof import('@evidence/model-io')>(
    '@evidence/model-io',
  )
).withStagedDirectories;
const fixture = new URL(
  '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence',
  import.meta.url,
);
let workspace: ReturnType<typeof workspacePaths>;
let controller: AbortController;
let watch: Promise<void> | undefined;
let flushStaging: (() => void) | undefined;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.mocked(withStagedDirectories).mockReset().mockImplementation(realStaging);
  workspace = workspacePaths(
    await realpath(await mkdtemp(path.join(tmpdir(), 'evidence-watch-'))),
  );
  await cp(fixture, workspace.evidence, { recursive: true });
  controller = new AbortController();
});

afterEach(async () => {
  controller.abort();
  flushStaging?.();
  try {
    await watch;
  } finally {
    watch = undefined;
    flushStaging = undefined;
    await rm(workspace.root, { recursive: true, force: true });
  }
});

function start() {
  const initial = Promise.withResolvers<void>();
  const close = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  vi.mocked(watchModelSource).mockReturnValueOnce({
    ready: initial.promise,
    close,
  });
  const onResult = vi.fn();
  const onError = vi.fn();
  watch = watchWorkspaceDelivery(workspace.root, {
    signal: controller.signal,
    onResult,
    onError,
  });
  expect(watchModelSource).toHaveBeenCalledExactlyOnceWith(
    workspace.model,
    expect.any(Function),
    expect.objectContaining({
      additionalFiles: [workspace.config],
      persistent: true,
    }),
  );
  const [, changed, options] = vi.mocked(watchModelSource).mock.lastCall ?? [];
  if (!changed || !options?.onError) throw new Error('Watcher was not opened');
  return {
    watch,
    ready: () => initial.resolve(),
    changed: (file = workspace.manifest) => changed([file]),
    error: options.onError,
    close,
    onResult,
    onError,
  };
}

function pausePublication() {
  const staged = Promise.withResolvers<void>();
  const resume = Promise.withResolvers<void>();
  flushStaging = resume.resolve;
  vi.mocked(withStagedDirectories).mockImplementationOnce((outputs, publish) =>
    realStaging(outputs, async (swap) => {
      staged.resolve();
      await resume.promise;
      return publish(swap);
    }),
  );
  return { staged: staged.promise, resume: resume.resolve };
}

const waitFor = (check: () => void) => vi.waitFor(check, { timeout: 8_000 });
const checkLease = () => withWorkspaceLease([workspace.root], async () => true);

const release = () => path.join(workspace.release, 'openapi.json');
const readRelease = () => readFile(release(), 'utf8');
const writeName = async (name: string) => {
  const manifest = JSON.parse(await readFile(workspace.manifest, 'utf8'));
  await writeFile(workspace.manifest, JSON.stringify({ ...manifest, name }));
};
const synced = expect.objectContaining({
  kind: 'synced',
  flowCount: expect.any(Number),
});

it('waits for readiness, publishes initially, and syncs only effective config changes', async () => {
  const watcher = start();
  expect(readStableModelRoot).not.toHaveBeenCalled();
  watcher.ready();
  await waitFor(() =>
    expect(watcher.onResult).toHaveBeenCalledExactlyOnceWith(synced),
  );
  const manifest = path.join(workspace.acceptance, 'evidence-acceptance.json');
  await writeWorkspaceConfig(workspace.root, {
    acceptance: { clockHeader: 'x-watch-clock' },
  });
  watcher.changed(workspace.config);
  await waitFor(() => expect(watcher.onResult).toHaveBeenCalledTimes(2));
  expect(await readFile(manifest, 'utf8')).toContain('x-watch-clock');

  watcher.changed();
  await waitFor(() => expect(readStableModelRoot).toHaveBeenCalledTimes(3));
  await vi.mocked(readStableModelRoot).mock.results.at(-1)?.value;
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(syncWorkspaceArtifacts).toHaveBeenCalledTimes(2);
  expect(watcher.onResult).toHaveBeenCalledTimes(2);
  expect(watcher.onError).not.toHaveBeenCalled();
});

it('coalesces changes in flight and discards an old publication after newer saves', async () => {
  const gate = pausePublication();
  const watcher = start();
  watcher.ready();
  await gate.staged;
  for (const name of ['First edit', 'Second edit', 'Latest edit']) {
    await writeName(name);
    watcher.changed();
  }
  expect(readStableModelRoot).toHaveBeenCalledTimes(1);
  gate.resume();
  await waitFor(() =>
    expect(watcher.onResult).toHaveBeenCalledExactlyOnceWith(synced),
  );
  expect(readStableModelRoot).toHaveBeenCalledTimes(2);
  expect(await readRelease()).toContain('Latest edit');
});

it('retries a failed publication, reports repeated errors once, and clears the error on success', async () => {
  const fail = () =>
    vi
      .mocked(withStagedDirectories)
      .mockRejectedValueOnce(new Error('publication failed'));
  fail();
  const watcher = start();
  watcher.ready();
  const failure = { kind: 'failed', error: 'publication failed' };
  await waitFor(() =>
    expect(watcher.onResult).toHaveBeenCalledExactlyOnceWith(failure),
  );
  fail();
  watcher.changed();
  await waitFor(() => expect(withStagedDirectories).toHaveBeenCalledTimes(2));
  watcher.changed();
  await waitFor(() =>
    expect(watcher.onResult).toHaveBeenLastCalledWith(synced),
  );
  expect(watcher.onResult.mock.calls).toEqual([[failure], [synced]]);

  fail();
  await writeName('Another edit');
  watcher.changed();
  await waitFor(() => expect(watcher.onResult).toHaveBeenCalledTimes(3));
  expect(watcher.onResult).toHaveBeenLastCalledWith(failure);
  expect(watcher.onError).not.toHaveBeenCalled();
});

it('cancels before ready and hands back the lease without starting any delivery', async () => {
  const watcher = start();
  watcher.changed();
  controller.abort();
  await watcher.watch;
  watcher.ready();
  expect(watcher.close).toHaveBeenCalledOnce();
  expect(readStableModelRoot).not.toHaveBeenCalled();
  expect(watcher.onResult).not.toHaveBeenCalled();
  await expect(checkLease()).resolves.toBe(true);
});

it('closes before draining writes and holds the lease until cancelled staging ends', async () => {
  const gate = pausePublication();
  const watcher = start();
  watcher.ready();
  await gate.staged;
  controller.abort();
  await waitFor(() => expect(watcher.close).toHaveBeenCalledOnce());
  await expect(checkLease()).rejects.toMatchObject({
    code: 'WORKSPACE_BUSY',
  });
  watcher.changed();
  gate.resume();
  await watcher.watch;
  expect(readStableModelRoot).toHaveBeenCalledTimes(1);
  expect(watcher.onResult).not.toHaveBeenCalled();
  await expect(readRelease()).rejects.toMatchObject({ code: 'ENOENT' });
  await expect(checkLease()).resolves.toBe(true);
});

it('reports a watcher error once and releases the lease even before readiness', async () => {
  const watcher = start();
  const error = new Error('watcher failed');
  watcher.error(error);
  watcher.error(new Error('another watcher error'));
  await watcher.watch;
  expect(watcher.onError).toHaveBeenCalledExactlyOnceWith(error);
  expect(watcher.close).toHaveBeenCalledOnce();
  expect(watcher.onResult).not.toHaveBeenCalled();
  await expect(checkLease()).resolves.toBe(true);
});
