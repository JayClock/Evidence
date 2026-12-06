import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createAppPreferences } from './appPreferences';

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'evidence-preferences-'));
});
afterEach(() => rm(directory, { recursive: true, force: true }));

it('defaults to local settings and migrates the canvas lens only once', async () => {
  const preferences = createAppPreferences(directory);
  expect(await preferences.get()).toEqual({
    canvasLens: 'business',
    autoUpdate: true,
    theme: 'light',
  });
  expect(await readdir(directory)).toEqual([]);
  expect((await preferences.get('engineering')).canvasLens).toBe('engineering');
  expect(
    (await createAppPreferences(directory).get('business')).canvasLens,
  ).toBe('engineering');
});

it('serializes partial updates and rejects invalid fields without changing disk state', async () => {
  const preferences = createAppPreferences(directory);
  await Promise.all([
    preferences.update({ autoUpdate: false }),
    preferences.update({ canvasLens: 'engineering' }),
  ]);
  const file = path.join(directory, 'preferences.json');
  const previous = await readFile(file, 'utf8');
  expect(JSON.parse(previous)).toEqual({
    autoUpdate: false,
    canvasLens: 'engineering',
  });
  expect(await readdir(directory)).toEqual(['preferences.json']);
  await expect(preferences.update({ theme: 'dark' })).rejects.toThrow();
  await expect(preferences.update({ unknown: true })).rejects.toThrow();
  expect(await readFile(file, 'utf8')).toBe(previous);
  await writeFile(file, '{');
  await expect(preferences.update({ autoUpdate: true })).rejects.toThrow(
    'preferences.json',
  );
  expect(await readFile(file, 'utf8')).toBe('{');
});
