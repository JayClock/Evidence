import path from 'node:path';
import { z } from 'zod';
import type { AppPreferences } from '@evidence/desktop-contracts/settings';
import { createLocalConfig } from '@evidence/desktop-native/config';

const canvasLens = z.enum(['business', 'engineering']);
const schema = z
  .object({
    canvasLens,
    autoUpdate: z.boolean(),
    theme: z.literal('light'),
    defaultProjectsDir: z
      .string()
      .trim()
      .refine(
        (value) => path.isAbsolute(value) && !value.includes('\0'),
        '默认项目目录必须是绝对路径。',
      ),
    reopenLastProject: z.boolean(),
    closeDashboardOnOpen: z.boolean(),
  })
  .partial()
  .strict();

export function createAppPreferences(userData: string, documentsDir: string) {
  const defaults: AppPreferences = {
    canvasLens: 'business',
    autoUpdate: true,
    theme: 'light',
    defaultProjectsDir: path.join(documentsDir, 'EvidenceProjects'),
    reopenLastProject: false,
    closeDashboardOnOpen: true,
  };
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
        ...Object.fromEntries(
          Object.entries(patch).filter(([, value]) => value !== undefined),
        ),
      };
      preferencesStore.save(next);
      return { ...defaults, ...next };
    },
  };
}
