import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

export const readJson = async <T>(
  file: string,
  schema: z.ZodType<T>,
  fallback: T,
): Promise<T> => {
  try {
    return schema.parse(JSON.parse(await readFile(file, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw new Error('无法读取 AI 配置，请检查文件与目录权限。');
  }
};

export async function writeJson(file: string, value: unknown) {
  const temp = path.join(path.dirname(file), `.${randomUUID()}.tmp`);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  try {
    await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, {
      mode: 0o600,
      flag: 'wx',
    });
    await rename(temp, file);
  } finally {
    await rm(temp, { force: true });
  }
}

export interface CredentialCipher {
  encryptString(value: string): Buffer;
  decryptString(value: Buffer): string;
}

export class AiCredentialStore {
  private memory: Record<string, string> = {};
  private readonly schema = z.record(z.string(), z.string());

  constructor(
    private readonly file: string,
    private readonly cipher?: CredentialCipher,
  ) {}

  async read() {
    const cipher = this.cipher;
    if (!cipher) return { ...this.memory };
    const encrypted = await readJson(this.file, this.schema, {});
    try {
      return Object.fromEntries(
        Object.entries(encrypted).map(([name, value]) => [
          name,
          cipher.decryptString(Buffer.from(value, 'base64')),
        ]),
      );
    } catch {
      throw new Error('无法解密 AI 密钥，请检查系统密钥环。');
    }
  }

  async save(name: string, value: string | null) {
    const current = await this.read();
    if (value === null) delete current[name];
    else
      Object.defineProperty(current, name, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    if (!this.cipher) {
      this.memory = current;
      return;
    }
    const cipher = this.cipher;
    let encrypted;
    try {
      encrypted = Object.fromEntries(
        Object.entries(current).map(([provider, key]) => [
          provider,
          cipher.encryptString(key).toString('base64'),
        ]),
      );
    } catch {
      throw new Error('无法加密 AI 密钥，请检查系统密钥环。');
    }
    await writeJson(this.file, encrypted);
  }
}
