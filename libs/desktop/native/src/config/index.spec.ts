import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect } from 'vitest';
import { z } from 'zod';
import { createLocalConfig } from './index.js';
it.each([{ value: ['one'] }, { value: 42 }, { value: { name: 'local' } }])(
  'preserves a legacy JSON root $value and validates before saving',
  async ({ value }) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'config-'));
    try {
      const file = path.join(dir, 'local.json');
      const open = () =>
        createLocalConfig(
          file,
          z.union([
            z.number(),
            z.array(z.string()),
            z.object({ name: z.string() }),
          ]),
          0,
        );
      expect(open().read()).toBe(0);
      await writeFile(file, JSON.stringify(value), { mode: 0o600 });
      expect(open().read()).toEqual(value);
      open().save(value);
      expect(() => open().save(NaN)).toThrow();
      expect(await readFile(file, 'utf8')).toBe(
        JSON.stringify(value, null, 2) + String.fromCharCode(10),
      );
      if (process.platform !== 'win32')
        expect((await stat(file)).mode & 0o777).toBe(0o600);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
