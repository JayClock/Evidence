import path from 'node:path';
import Conf from 'conf';
import type { z } from 'zod';

/** Keep the file's JSON shape (including array or scalar roots) on disk. */
export function createLocalConfig<T>(
  file: string,
  schema: z.ZodType<T>,
  fallback: T,
  readError = '无法读取 AI 配置，请检查文件与目录权限。',
  clearInvalidConfig = false,
) {
  let conf: Conf<{ value: unknown }> | undefined;
  const store = () =>
    (conf ??= new Conf<{ value: unknown }>({
      cwd: path.dirname(file),
      configName: path.basename(file, '.json'),
      configFileMode: 0o600,
      clearInvalidConfig,
      deserialize: (text) => ({ value: JSON.parse(text) as unknown }),
      serialize: ({ value }) => `${JSON.stringify(value ?? null, null, 2)}\n`,
    }));
  return {
    read(): T {
      try {
        const { value } = store().store;
        return value === undefined ? fallback : schema.parse(value);
      } catch (cause) {
        throw new Error(readError, { cause });
      }
    },
    save(value: T): void {
      store().store = { value: schema.parse(value) };
    },
  };
}
