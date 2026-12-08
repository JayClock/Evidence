import path from 'node:path';
import type { AcpRegistryStatus } from '@evidence-poc/desktop-contracts/aiConfig';
import { z } from 'zod';
import { AcpDownloadSourceError, acpDownloadClient } from './acpDownloadClient';
import {
  registryCacheSchema,
  registryDocumentSchema,
  registryEntrySchema,
} from './acpRegistrySchema';
import { createLocalConfig } from '@evidence-poc/desktop-services';

const registryUrl =
  'https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json';
const ttlMs = 24 * 3600_000;
const retryMs = 60_000;
const maxRegistryBytes = 4 * 1024 * 1024;

async function readDocument(response: Response): Promise<unknown> {
  if (!response.body) throw new Error('Empty registry');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > maxRegistryBytes) throw new Error('Registry too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
}

export class AcpRegistryService {
  private readonly cacheStore;
  private readonly remote: string;
  private readonly listeners = new Set<() => void>();
  private loaded = false;
  private cache: z.infer<typeof registryCacheSchema> | null = null;
  private inFlight?: Promise<void>;
  private retryAfter = 0;
  private state: AcpRegistryStatus['state'] = 'offline';
  private error?: string;

  constructor(
    agentDir: string,
    url?: string,
    private readonly fetcher = fetch,
  ) {
    this.cacheStore = createLocalConfig(
      path.join(agentDir, 'acp-registry-cache.json'),
      registryCacheSchema.nullable(),
      null,
      undefined,
      true,
    );
    this.remote = url ?? process.env.EVIDENCE_ACP_REGISTRY_URL ?? registryUrl;
  }

  onUpdated(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    for (const listener of this.listeners) listener();
  }

  private load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      this.cache = this.cacheStore.read();
      if (this.cache) this.state = 'ready';
    } catch {
      // A disposable offline cache must not block a refresh.
    }
  }

  async getCatalog() {
    this.load();
    if (
      !this.inFlight &&
      Date.now() >= this.retryAfter &&
      (!this.cache || Date.now() - Date.parse(this.cache.fetchedAt) >= ttlMs)
    ) {
      void this.refresh();
    }
    const status: AcpRegistryStatus = {
      state: this.inFlight ? 'refreshing' : this.state,
      fetchedAt: this.cache?.fetchedAt ?? null,
      agentCount: this.cache?.agents.length ?? 0,
      error: this.inFlight ? undefined : this.error,
    };
    return { agents: this.cache?.agents ?? [], status };
  }

  refresh() {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.fetchCatalog().finally(() => {
      this.inFlight = undefined;
      this.notify();
    });
    this.notify();
    return this.inFlight;
  }

  private async fetchCatalog() {
    this.load();
    this.retryAfter = Date.now() + retryMs;
    const headers = new Headers();
    if (this.cache?.etag) headers.set('If-None-Match', this.cache.etag);
    let response;
    try {
      response = await acpDownloadClient(this.remote, {
        fetch: this.fetcher,
        headers,
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      this.state =
        error instanceof AcpDownloadSourceError ? 'error' : 'offline';
      this.error =
        this.state === 'offline'
          ? '无法连接 ACP 注册表。'
          : 'ACP 注册表地址无效。';
      return;
    }
    try {
      const fetchedAt = new Date().toISOString();
      let cache;
      if (response.status === 304 && this.cache) {
        cache = { ...this.cache, fetchedAt };
      } else if (response.status === 200) {
        const document = registryDocumentSchema.parse(
          await readDocument(response),
        );
        const ids = new Set<string>();
        const agents = document.agents.flatMap((raw, index) => {
          const entry = registryEntrySchema.safeParse(raw);
          if (!entry.success || ids.has(entry.data.id)) {
            console.warn(
              `[ACP Registry] 跳过无效或重复的目录条目 #${index + 1}`,
            );
            return [];
          }
          ids.add(entry.data.id);
          return [entry.data];
        });
        if (!agents.length && document.agents.length)
          throw new Error('No valid entries');
        const etag = response.headers.get('etag');
        cache = {
          fetchedAt,
          etag: etag && etag.length <= 1024 ? etag : undefined,
          registryVersion: document.version,
          agents,
        };
      } else {
        await response.body?.cancel();
        throw new Error('Invalid registry response');
      }
      this.cacheStore.save(cache);
      this.cache = cache;
      this.state = 'ready';
      this.error = undefined;
    } catch {
      this.state = 'error';
      this.error = '无法读取或保存 ACP 注册表。';
    } finally {
      this.retryAfter = Date.now() + retryMs;
    }
  }
}
