import { createHash } from 'node:crypto';
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';
import {
  modelDigestOf,
  readModelRoot,
  readModelRootBytes,
  readStableModelRoot,
  writeModelDirectory,
} from '../index.js';

vi.mock('node:fs/promises', { spy: true });

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-model-source-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('model source selection', () => {
  it.each([false, true])(
    'returns original bytes in path order across read batches (reverse creation: %s)',
    async (reverse) => {
      const files = Array.from({ length: 42 }, (_, i) => ({
        path: `entities/${i % 3}/${String(i).padStart(2, '0')}.json`,
        bytes: Buffer.from([0xff, i, 0, 0x0d, 0x0a]),
      }));
      for (const file of reverse ? files.toReversed() : files) {
        const absolute = path.join(root, file.path);
        await mkdir(path.dirname(absolute), { recursive: true });
        await writeFile(absolute, file.bytes);
      }
      const ignored = path.join(root, 'entities', 'generated');
      await mkdir(ignored);
      await writeFile(path.join(ignored, 'discard.json'), 'discard');
      const ordered = files.toSorted((a, b) => a.path.localeCompare(b.path));
      expect(await readModelRootBytes(root)).toEqual(ordered);
      await symlink(
        path.join(root, 'entities/0'),
        path.join(root, 'entities/link.json'),
        'junction',
      );
      await expect(readModelRootBytes(root)).rejects.toThrow(
        'MODEL_UNSAFE_PATH',
      );
    },
  );

  it('ignores files outside the model source trees without changing them', async () => {
    const model = path.join(root, 'model');
    await writeModelDirectory(model, createProcurementModel());
    const before = await readModelRoot(model);
    const readDigest = async () =>
      modelDigestOf(
        (await readModelRootBytes(model)).map(({ path, bytes }) => ({
          path,
          content: bytes,
        })),
      );
    const digest = await readDigest();
    const notes = path.join(model, 'notes');
    await mkdir(notes);
    const file = path.join(notes, 'scratch.json');
    await writeFile(file, '{');

    expect(before.issues).toEqual([]);
    expect(await readModelRoot(model)).toEqual(before);
    expect(await readDigest()).toBe(digest);
    expect(await readFile(file, 'utf8')).toBe('{');
  });
});

describe('readStableModelRoot', () => {
  it('parses and fingerprints the same source files, hashing the original bytes', async () => {
    await writeModelDirectory(root, createProcurementModel());
    // Invalid UTF-8 survives in the raw digest even though decoding replaces it.
    const file = path.join(root, 'model.json');
    const manifest = await readFile(file);
    const offset = manifest.indexOf('"name": "') + '"name": "'.length;
    manifest[offset] = 0xff;
    await writeFile(file, manifest);

    const loaded = await readStableModelRoot(root, { verifyUnchanged: true });
    expect(loaded.issues).toEqual([]);
    expect(loaded).toMatchObject(await readModelRoot(root));
    expect(loaded.changedDuringRead).toBe(false);
    expect(loaded.fileDigests['model.json']).toBe(
      createHash('sha256').update(manifest).digest('hex'),
    );
    expect(Object.keys(loaded.fileDigests)).toEqual(
      loaded.files.map(({ path }) => path).sort(),
    );
    const bytes = await readModelRootBytes(root);
    expect(loaded.digest).toBe(
      modelDigestOf(bytes.map(({ path, bytes }) => ({ path, content: bytes }))),
    );
    expect(loaded.digest).toBe(
      `sha256:${createHash('sha256').update(JSON.stringify(loaded.fileDigests)).digest('hex')}`,
    );
  });

  it('reports a source added during the first pass without mixing the snapshots', async () => {
    await writeModelDirectory(root, createProcurementModel());
    const actual =
      await vi.importActual<typeof import('node:fs/promises')>(
        'node:fs/promises',
      );
    vi.mocked(readFile).mockImplementationOnce(async (...args) => {
      const bytes = await actual.readFile(...args);
      await writeFile(path.join(root, 'rules', 'added.json'), '{}');
      return bytes;
    });

    const loaded = await readStableModelRoot(root, { verifyUnchanged: true });
    expect(loaded.changedDuringRead).toBe(true);
    expect(Object.keys(loaded.fileDigests)).not.toContain('rules/added.json');
    expect(await loaded.rereadDigest()).not.toBe(loaded.digest);
  });

  it('can defer verification and detect later changes through rereadDigest', async () => {
    await writeModelDirectory(root, createProcurementModel());
    vi.mocked(readFile).mockClear();
    const loaded = await readStableModelRoot(root);
    expect(vi.mocked(readFile)).toHaveBeenCalledTimes(loaded.files.length);
    expect(loaded.changedDuringRead).toBe(false);
    expect(await loaded.rereadDigest()).toBe(loaded.digest);

    await writeFile(path.join(root, 'model.json'), '{}');
    expect(await loaded.rereadDigest()).not.toBe(loaded.digest);
  });
});
