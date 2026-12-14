import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { watchModelSource, type ModelWatcher } from './watchModelSource.js';

describe('model source watching (real filesystem)', () => {
  let root: string;
  let watcher: ModelWatcher | undefined;
  let batches: readonly string[][];

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'evidence-watch-'));
    batches = [];
  });
  afterEach(async () => {
    await watcher?.close();
    await rm(root, { recursive: true, force: true });
  });
  const start = async (source: string, additionalFiles?: string[]) => {
    watcher = watchModelSource(
      source,
      (paths) => {
        batches = [...batches, [...paths]];
      },
      { debounceMs: 100, additionalFiles },
    );
    await watcher.ready;
  };
  const seen = () => batches.flat();
  const received = async (file: string) => {
    await expect.poll(() => seen(), { timeout: 5000 }).toContain(file);
  };

  // Regression for 69a142d31.
  it.each([false, true])(
    'does not miss immediately created files across nested source trees (reversed: %s)',
    async (reversed) => {
      const fm = path.join(root, 'fm');
      await mkdir(path.join(fm, 'entities'), { recursive: true });
      await writeFile(path.join(fm, 'model.json'), '{}');
      await start(fm);
      await delay(400);
      expect(batches).toEqual([]);
      await writeFile(path.join(fm, 'README.md'), 'ignored');
      await writeFile(path.join(fm, 'entities', 'notes.txt'), 'ignored');
      await writeFile(path.join(root, 'unrelated.json'), '{}');
      const files = [
        'entities/a/one.json',
        'rules/a/b/two.json',
        'stories/a/b/c/three.json',
      ];
      const paths = [
        ...files,
        'entities/.hidden/one.json',
        'rules/a/generated/two.json',
        'stories/a/__pycache__/three.json',
      ];
      for (const relative of reversed ? paths.reverse() : paths) {
        const file = path.join(fm, relative);
        await mkdir(path.dirname(file), { recursive: true });
        // Directory discovery can race the first write.
        await writeFile(file, '{}');
      }
      const expected = files.map((file) => path.join(fm, file)).sort();
      await expect
        .poll(() => seen().toSorted(), { timeout: 5000 })
        .toEqual(expected);
      await delay(400);
      expect(seen().toSorted()).toEqual(expected);
      for (const file of expected) await rm(file);
      await expect
        .poll(() => seen().toSorted(), { timeout: 5000 })
        .toEqual([...expected, ...expected].sort());
    },
  );

  it('discovers a missing root and survives deletion and recreation of the tree', async () => {
    const fm = path.join(root, 'absent', '.evidence', 'model');
    await start(fm);
    const rule = path.join(fm, 'rules', 'nested', 'one.json');
    const create = async () => {
      await mkdir(path.dirname(rule), { recursive: true });
      await writeFile(rule, '{}');
    };
    await create();
    await received(rule);
    await rm(fm, { recursive: true });
    await expect.poll(() => batches.length, { timeout: 5000 }).toBe(2);
    await create();
    await expect.poll(() => batches.length, { timeout: 5000 }).toBe(3);
    expect(batches[2]).toContain(rule);
  });

  it('coalesces rapid writes across files into one batch', async () => {
    const fm = path.join(root, 'fm');
    await mkdir(path.join(fm, 'entities'), { recursive: true });
    await start(fm);
    const a = path.join(fm, 'model.json');
    const b = path.join(fm, 'entities', 'one.json');
    for (let i = 0; i < 5; i++) {
      await Promise.all([writeFile(a, String(i)), writeFile(b, String(i))]);
      await delay(20);
    }
    await received(b);
    await delay(400);
    expect(batches).toEqual([[a, b].sort()]);
  });

  it('observes configured input files without watching generated outputs', async () => {
    const source = path.join(root, 'model');
    const delivery = path.join(root, 'delivery');
    const format = path.join(root, 'config.json');
    const readStory = path.join(source, 'read-stories', 'read.json');
    await mkdir(source);
    await mkdir(path.dirname(readStory));
    await start(source, [format]);
    await writeFile(format, '{}');
    await received(format);
    await mkdir(delivery);
    await writeFile(path.join(delivery, 'openapi.json'), '{}');
    await writeFile(readStory, '{}');
    await received(readStory);
    expect(seen()).toEqual([format, readStory]);
  });

  it('cancels pending notifications and releases resources on close', async () => {
    const model = path.join(root, '.evidence/model');
    await mkdir(model, { recursive: true });
    const manifest = path.join(model, 'model.json');
    await start(model);
    await writeFile(manifest, '{}');
    await delay(30);
    await watcher?.close();
    await watcher?.close();
    await writeFile(manifest, '{"changed":true}');
    await delay(500);
    expect(batches).toEqual([]);
  });
});
