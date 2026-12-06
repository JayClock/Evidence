import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { AppPreferences } from '@evidence-poc/desktop-contracts/settings';
import { writeJson } from './ai/aiConfigFiles';

const canvasLens = z.enum(['business', 'engineering']);
const schema = z
  .object({
    canvasLens,
    autoUpdate: z.boolean(),
    theme: z.literal('light'),
  })
  .partial()
  .strict();

const defaults: AppPreferences = {
  canvasLens: 'business',
  autoUpdate: true,
  theme: 'light',
};

export function createAppPreferences(userData: string) {
  const file = path.join(userData, 'preferences.json');
  let pending = Promise.resolve();
  const serialize = <T>(operation: () => Promise<T>) => {
    const result = pending.then(operation);
    pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
  const read = async () => {
    try {
      return schema.parse(JSON.parse(await readFile(file, 'utf8')));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
      throw new Error('本机偏好读取失败，请检查 preferences.json。', {
        cause: error,
      });
    }
  };
  return {
    get: (legacyLens?: unknown) =>
      serialize(async () => {
        const current = await read();
        if (legacyLens !== undefined && current.canvasLens === undefined) {
          const migrated = {
            ...current,
            canvasLens: canvasLens.parse(legacyLens),
          };
          await writeJson(file, migrated);
          return { ...defaults, ...migrated };
        }
        return { ...defaults, ...current };
      }),
    update: (input: unknown) =>
      serialize(async () => {
        const current = await read();
        const patch = schema.parse(input);
        const next = {
          ...current,
          ...(patch.canvasLens !== undefined && {
            canvasLens: patch.canvasLens,
          }),
          ...(patch.autoUpdate !== undefined && {
            autoUpdate: patch.autoUpdate,
          }),
          ...(patch.theme !== undefined && { theme: patch.theme }),
        };
        await writeJson(file, next);
        return { ...defaults, ...next };
      }),
  };
}
