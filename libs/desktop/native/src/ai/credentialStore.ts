import type {
  AuthOperationOptions,
  Credential,
  CredentialInfo,
  CredentialStore,
  OAuthCredential,
} from '@earendil-works/pi-ai';
import { z } from 'zod';
import { providerIdSchema } from '@evidence/desktop-contracts/aiConfigSchema';
import { createLocalConfig } from '../config/index.js';

export interface CredentialCipher {
  encryptString(value: string): Buffer;
  decryptString(value: Buffer): string;
}

const subscriptionSchema = z.enum(['connected', 'signed-out', 'expired']);
type SubscriptionState = z.infer<typeof subscriptionSchema>;
const encryptedEntry = z.strictObject({
  encrypted: z.string().optional(),
  subscription: subscriptionSchema.optional(),
});
const fileSchema = z.record(z.string(), z.union([z.string(), encryptedEntry]));
const credentialSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('api_key'),
    key: z.string().optional(),
    env: z.record(z.string(), z.string()).optional(),
  }),
  z.looseObject({
    type: z.literal('oauth'),
    access: z.string().min(1),
    refresh: z.string().min(1),
    expires: z.number(),
  }),
]);

export class AiCredentialStore implements CredentialStore {
  private readonly memory = new Map<string, Credential>();
  private readonly pending = new Map<string, Promise<void>>();
  private entries?: z.infer<typeof fileSchema>;
  private readonly encrypted;

  constructor(
    file: string,
    private readonly cipher?: CredentialCipher,
  ) {
    this.encrypted = createLocalConfig(file, fileSchema, {});
  }

  reload() {
    this.entries = undefined;
  }

  async settleCredentialWrites() {
    await Promise.all(this.pending.values());
  }

  private readEntries() {
    return (this.entries ??= this.encrypted.read());
  }

  private entry(providerId: string) {
    const entries = this.readEntries();
    return Object.hasOwn(entries, providerId) ? entries[providerId] : undefined;
  }

  subscription(providerId: string): SubscriptionState | undefined {
    const entry = this.entry(providerId);
    return typeof entry === 'object' ? entry.subscription : undefined;
  }

  private readCredential(providerId: string): Credential | undefined {
    if (!this.cipher) return this.memory.get(providerId);
    const entry = this.entry(providerId);
    const encrypted = typeof entry === 'string' ? entry : entry?.encrypted;
    if (encrypted === undefined) return undefined;
    try {
      const raw = this.cipher.decryptString(Buffer.from(encrypted, 'base64'));
      // Only legacy entries are bare encrypted keys. A key that happens to
      // look like JSON must not be interpreted as an OAuth credential.
      return typeof entry === 'string'
        ? { type: 'api_key', key: raw }
        : credentialSchema.parse(JSON.parse(raw));
    } catch {
      throw new Error('无法解密 AI 凭据，请检查系统密钥环。');
    }
  }

  async read(providerId: string, options?: AuthOperationOptions) {
    options?.signal?.throwIfAborted();
    return this.readCredential(providerId);
  }

  async list(
    options?: AuthOperationOptions,
  ): Promise<readonly CredentialInfo[]> {
    options?.signal?.throwIfAborted();
    const providers = this.cipher
      ? Object.keys(this.readEntries())
      : this.memory.keys();
    const credentials: CredentialInfo[] = [];
    for (const providerId of providers) {
      if (!providerIdSchema.safeParse(providerId).success) continue;
      const credential = this.readCredential(providerId);
      if (credential) credentials.push({ providerId, type: credential.type });
    }
    return credentials;
  }

  private async serialize<T>(
    providerId: string,
    action: () => T | Promise<T>,
    { signal }: AuthOperationOptions = {},
  ): Promise<T> {
    signal?.throwIfAborted();
    const work = (this.pending.get(providerId) ?? Promise.resolve()).then(
      () => {
        signal?.throwIfAborted();
        return action();
      },
    );
    const tail = work.then(
      () => undefined,
      () => undefined,
    );
    this.pending.set(providerId, tail);
    void tail.then(() => {
      if (this.pending.get(providerId) === tail)
        this.pending.delete(providerId);
    });
    if (!signal) return work;
    const { promise, reject } = Promise.withResolvers<never>();
    const cancel = () => reject(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    try {
      return await Promise.race([work, promise]);
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  }

  private writeEntry(
    providerId: string,
    entry?: z.infer<typeof encryptedEntry>,
  ) {
    const current = this.readEntries();
    if (!entry && !Object.hasOwn(current, providerId)) return;
    const next = entry ? { ...current, [providerId]: entry } : { ...current };
    if (!entry) delete next[providerId];
    this.encrypted.save(next);
    this.entries = next;
  }

  private writeCredential(
    providerId: string,
    credential: Credential | undefined,
    subscription: SubscriptionState | undefined,
  ) {
    let encrypted: string | undefined;
    if (this.cipher && credential) {
      try {
        encrypted = this.cipher
          .encryptString(JSON.stringify(credentialSchema.parse(credential)))
          .toString('base64');
      } catch {
        throw new Error('无法加密 AI 凭据，请检查系统密钥环。');
      }
    }
    // The non-secret selection survives restarts even without a usable system
    // cipher; an account exists only as long as its in-memory tokens do.
    this.writeEntry(
      providerId,
      encrypted || subscription ? { encrypted, subscription } : undefined,
    );
    if (!this.cipher) {
      if (credential) this.memory.set(providerId, credential);
      else this.memory.delete(providerId);
    }
  }

  modify(
    providerId: string,
    fn: (current: Credential | undefined) => Promise<Credential | undefined>,
    options?: AuthOperationOptions,
  ) {
    return this.serialize(
      providerId,
      async () => {
        const current = this.readCredential(providerId);
        const next = await fn(current);
        options?.signal?.throwIfAborted();
        if (next !== undefined)
          this.writeCredential(providerId, next, this.subscription(providerId));
        return next ?? current;
      },
      options,
    );
  }

  delete(providerId: string, options?: AuthOperationOptions) {
    // The SDK calls delete when the user disconnects a subscription. Keep
    // the subscription selected so Pi cannot pick up an ambient API key.
    return this.serialize(
      providerId,
      () => this.writeCredential(providerId, undefined, 'signed-out'),
      options,
    );
  }

  setApiKey(providerId: string, key: string | null) {
    return this.serialize(providerId, () => {
      this.writeCredential(
        providerId,
        key === null ? undefined : { type: 'api_key', key },
        undefined,
      );
    });
  }

  connectSubscription(
    providerId: string,
    credential: OAuthCredential,
    signal: AbortSignal,
  ) {
    return this.serialize(
      providerId,
      () => this.writeCredential(providerId, credential, 'connected'),
      { signal },
    );
  }

  expireSubscription(providerId: string) {
    return this.serialize(providerId, () => {
      const entry = this.entry(providerId);
      if (typeof entry === 'object' && entry.subscription === 'connected') {
        this.writeEntry(providerId, { ...entry, subscription: 'expired' });
      }
    });
  }
}
