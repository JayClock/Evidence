// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { rendererResponse } from './rendererProtocol';

it('serves WASM over a same-origin CSP, with the streaming MIME type', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'renderer-'));
  try {
    await writeFile(path.join(root, 'routing.wasm'), 'fixture');
    const response = await rendererResponse(
      root,
      'evidence://app/routing.wasm',
    );
    expect(await response.text()).toBe('fixture');
    expect(response.headers.get('content-type')).toBe('application/wasm');
    expect(response.headers.get('content-security-policy')).not.toContain(
      'localhost',
    );
    expect(
      (await rendererResponse(root, 'evidence://app/missing')).status,
    ).toBe(404);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it.each([
  'evidence://other/index.html',
  'evidence://app/..%2fprivate',
  'evidence://app/%5cprivate',
  'evidence://app/C%3a/private',
])('denies %s', async (url) => {
  expect((await rendererResponse('.', url)).status).toBe(403);
});
