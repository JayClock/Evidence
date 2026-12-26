import { z } from 'zod';
import { providerIdSchema } from '@evidence/desktop-contracts/aiConfigSchema';
import { createLocalConfig } from '../config/index.js';

export interface CredentialCipher {
  encryptString(value: string): Buffer;
  decryptString(value: Buffer): string;
}

export class AiCredentialStore {
  private memory: Record<string, string> = {};
  private readonly encrypted;

  constructor(
    file: string,
    private readonly cipher?: CredentialCipher,
  ) {
    this.encrypted = createLocalConfig(
      file,
      z.record(z.string(), z.string()),
      {},
    );
  }

  async read() {
    const cipher = this.cipher;
    if (!cipher) return { ...this.memory };
    const encrypted = this.encrypted.read();
    try {
      return Object.fromEntries(
        Object.entries(encrypted)
          .filter(([name]) => providerIdSchema.safeParse(name).success)
          .map(([name, value]) => [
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
    this.encrypted.save(encrypted);
  }
}
