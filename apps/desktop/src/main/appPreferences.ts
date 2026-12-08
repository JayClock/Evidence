import path from 'node:path';
import { z } from 'zod';
import type { AppPreferences } from '@evidence-poc/desktop-contracts/settings';
import { createLocalConfig } from '@evidence-poc/desktop-services';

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
  const preferencesStore = createLocalConfig(
    path.join(userData, 'preferences.json'),
    schema,
    {},
    '本机偏好读取失败，请检查 preferences.json。',
  );
  return {
    async get(legacyLens?: unknown) {
      const current = preferencesStore.read();
      if (legacyLens !== undefined && current.canvasLens === undefined) {
        current.canvasLens = canvasLens.parse(legacyLens);
        preferencesStore.save(current);
      }
      return { ...defaults, ...current };
    },
    async update(input: unknown) {
      const current = preferencesStore.read();
      const patch = schema.parse(input);
      const next = {
        ...current,
        ...(patch.canvasLens !== undefined && { canvasLens: patch.canvasLens }),
        ...(patch.autoUpdate !== undefined && { autoUpdate: patch.autoUpdate }),
        ...(patch.theme !== undefined && { theme: patch.theme }),
      };
      preferencesStore.save(next);
      return { ...defaults, ...next };
    },
  };
}
