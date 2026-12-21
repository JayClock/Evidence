import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AcpRegistryService } from './registry.js';

const entry = {
  id: 'demo-agent',
  name: 'Demo Agent',
  version: '1.0.0',
  distribution: {
    npx: { package: '@demo/agent@1.0.0' },
    future: { image: 'future' },
  },
};
const doc = { version: '1.0.0', agents: [entry] };
const url = 'https://registry.example.test/registry.json';
const dirs: string[] = [];
function deferredResponse() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function directory() {
  const root = await mkdtemp(path.join(tmpdir(), 'acp-registry-'));
  dirs.push(root);
  return root;
}
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe('ACP Registry', () => {
  it('returns immediately on cold start, dedupes refresh, and caches only valid entries', async () => {
    const dir = await directory();
    const pending = deferredResponse();
    const fetcher = vi.fn<typeof fetch>(() => pending.promise);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const registry = new AcpRegistryService(dir, url, fetcher);
    const updated = vi.fn();
    registry.onUpdated(updated);
    expect(await registry.getCatalog()).toMatchObject({
      agents: [],
      status: { state: 'refreshing' },
    });
    const refresh = registry.refresh();
    expect(registry.refresh()).toBe(refresh);
    pending.resolve(
      Response.json(
        {
          ...doc,
          agents: [
            entry,
            { ...entry, id: 'broken', icon: 'http://insecure.test' },
            entry,
          ],
        },
        { headers: { etag: 'W/"1"' } },
      ),
    );
    await refresh;
    expect(fetcher).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(updated).toHaveBeenCalledTimes(2);
    const catalog = await registry.getCatalog();
    expect(catalog.status).toMatchObject({ state: 'ready', agentCount: 1 });
    expect(catalog.agents).toEqual([
      { ...entry, distribution: { npx: entry.distribution.npx } },
    ]);
    expect(
      JSON.parse(
        await readFile(path.join(dir, 'acp-registry-cache.json'), 'utf8'),
      ),
    ).toMatchObject({ etag: 'W/"1"', registryVersion: '1.0.0' });
    const offline = vi.fn<typeof fetch>();
    expect(
      (await new AcpRegistryService(dir, url, offline).getCatalog()).agents,
    ).toEqual(catalog.agents);
    expect(offline).not.toHaveBeenCalled();
  });

  it('serves stale data while revalidating and refreshes only the timestamp on 304', async () => {
    const dir = await directory();
    const file = path.join(dir, 'acp-registry-cache.json');
    const fetchedAt = '2000-01-01T00:00:00.000Z';
    await writeFile(
      file,
      JSON.stringify({
        registryVersion: doc.version,
        agents: doc.agents,
        fetchedAt,
        etag: '"1"',
      }),
    );
    const pending = deferredResponse();
    const fetcher = vi.fn<typeof fetch>(() => pending.promise);
    const registry = new AcpRegistryService(dir, url, fetcher);
    expect(await registry.getCatalog()).toMatchObject({
      agents: [{ id: entry.id }],
      status: { fetchedAt, state: 'refreshing' },
    });
    await vi.waitFor(() => {
      const request = fetcher.mock.calls[0]?.[0] as Request | undefined;
      expect(request?.headers.get('if-none-match')).toBe('"1"');
    });
    const refresh = registry.refresh();
    pending.resolve(new Response(null, { status: 304 }));
    await refresh;
    const { status, agents } = await registry.getCatalog();
    expect(status).toMatchObject({ state: 'ready', agentCount: 1 });
    expect(status.fetchedAt).not.toBe(fetchedAt);
    expect(agents[0]?.id).toBe(entry.id);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('keeps cached mixed and binary-only entries during a refresh failure and ignores archives', async () => {
    const dir = await directory();
    const binary = {
      'darwin-aarch64': {
        cmd: './agent',
        archive: 'https://releases.example.test/agent.zip',
      },
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({
          ...doc,
          agents: [
            { ...entry, distribution: { ...entry.distribution, binary } },
            { ...entry, id: 'binary-only', distribution: { binary } },
          ],
        }),
      )
      .mockRejectedValueOnce(new TypeError('offline'));
    const registry = new AcpRegistryService(dir, url, fetcher);
    await registry.refresh();
    await registry.refresh();
    const { agents, status } = await registry.getCatalog();
    expect(
      agents.map(({ id, distribution }) => ({ id, distribution })),
    ).toEqual([
      {
        id: entry.id,
        distribution: {
          npx: entry.distribution.npx,
          binary: { 'darwin-aarch64': {} },
        },
      },
      { id: 'binary-only', distribution: { binary: { 'darwin-aarch64': {} } } },
    ]);
    expect(status).toMatchObject({
      state: 'offline',
      agentCount: 2,
      error: '无法连接 ACP 注册表。',
    });
    expect(
      fetcher.mock.calls.map(([request]) => (request as Request).url),
    ).toEqual([url, url]);
    expect(
      await readFile(path.join(dir, 'acp-registry-cache.json'), 'utf8'),
    ).not.toContain('agent.zip');
  });

  it('follows a relative HTTPS redirect and sends requests in manual mode', async () => {
    const dir = await directory();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 307,
          headers: { location: './mirror.json' },
        }),
      )
      .mockResolvedValueOnce(Response.json(doc));
    const registry = new AcpRegistryService(dir, url, fetcher);
    await registry.refresh();
    expect((await registry.getCatalog()).status.state).toBe('ready');
    const requests = fetcher.mock.calls.map(([request]) => request as Request);
    expect(requests.map(({ url, redirect }) => [url, redirect])).toEqual([
      [url, 'manual'],
      [new URL('./mirror.json', url).href, 'manual'],
    ]);
  });

  it('degrades offline without cache, does not loop, and refuses insecure redirects', async () => {
    const dir = await directory();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'http://insecure.test' },
        }),
      );
    const registry = new AcpRegistryService(dir, url, fetcher);
    await registry.refresh();
    expect(await registry.getCatalog()).toMatchObject({
      agents: [],
      status: { state: 'offline', fetchedAt: null },
    });
    expect(fetcher).toHaveBeenCalledOnce();
    await registry.refresh();
    expect((await registry.getCatalog()).status.state).toBe('error');
    expect(
      fetcher.mock.calls.map(([request]) => (request as Request).url),
    ).toEqual([url, url]);
  });
});
