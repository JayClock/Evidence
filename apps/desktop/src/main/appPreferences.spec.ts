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
  const preferences = createAppPreferences(directory, directory);
  expect(await preferences.get()).toEqual({
    canvasLens: 'business',
    autoUpdate: true,
    theme: 'light',
    defaultProjectsDir: path.join(directory, 'EvidenceProjects'),
    reopenLastProject: false,
    closeDashboardOnOpen: true,
  });
  expect(await readdir(directory)).toEqual([]);
  expect((await preferences.get('engineering')).canvasLens).toBe('engineering');
  expect(
    (await createAppPreferences(directory, directory).get('business'))
      .canvasLens,
  ).toBe('engineering');
});

it('serializes partial updates and rejects invalid fields without changing disk state', async () => {
  const preferences = createAppPreferences(directory, directory);
  await Promise.all([
    preferences.update({ autoUpdate: false }),
    preferences.update({ canvasLens: 'engineering' }),
  ]);
  const projectPreferences = {
    defaultProjectsDir: path.join(directory, 'models'),
    reopenLastProject: true,
    closeDashboardOnOpen: false,
  };
  await preferences.update(projectPreferences);
  expect(await createAppPreferences(directory, directory).get()).toMatchObject(
    projectPreferences,
  );
  const file = path.join(directory, 'preferences.json');
  const previous = await readFile(file, 'utf8');
  expect(JSON.parse(previous)).toEqual({
    autoUpdate: false,
    canvasLens: 'engineering',
    ...projectPreferences,
  });
  expect(await readdir(directory)).toEqual(['preferences.json']);
  await expect(preferences.update({ theme: 'dark' })).rejects.toThrow();
  await expect(preferences.update({ unknown: true })).rejects.toThrow();
  await expect(
    preferences.update({ defaultProjectsDir: '../relative' }),
  ).rejects.toThrow('绝对路径');
  await expect(
    preferences.update({ reopenLastProject: 'true' }),
  ).rejects.toThrow();
  expect(await readFile(file, 'utf8')).toBe(previous);
});
it.each(['', '{'])(
  'reports invalid preferences %j without replacing them',
  async (text) => {
    const preferences = createAppPreferences(directory, directory);
    const file = path.join(directory, 'preferences.json');
    await writeFile(file, text);
    await expect(preferences.update({ autoUpdate: true })).rejects.toThrow(
      'preferences.json',
    );
    expect(await readFile(file, 'utf8')).toBe(text);
  },
);
