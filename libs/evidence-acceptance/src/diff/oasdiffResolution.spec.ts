import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OasdiffRunner } from './oasdiffRunner.js';

const { resolve, execute } = vi.hoisted(() => ({
  resolve: vi.fn(),
  execute: vi.fn(),
}));
vi.mock('node:module', () => ({
  createRequire: (from: string) => ({
    resolve: (name: string) => resolve(from, name),
  }),
}));
vi.mock('node:util', () => ({ promisify: () => execute }));

const manifest = path.resolve(
  'installed',
  'node_modules/@oasdiff/oasdiff/package.json',
);

beforeEach(() => {
  vi.stubEnv('EVIDENCE_OASDIFF_BIN', undefined);
  resolve.mockReset().mockImplementation(() => {
    throw Object.assign(new Error('not installed'), {
      code: 'MODULE_NOT_FOUND',
    });
  });
  execute
    .mockReset()
    .mockRejectedValue(
      Object.assign(new Error('not found'), { code: 'ENOENT' }),
    );
});
afterEach(() => vi.unstubAllEnvs());

describe('oasdiff executable resolution', () => {
  it('prefers the explicit path, then the environment, without resolving npm', async () => {
    vi.stubEnv('EVIDENCE_OASDIFF_BIN', 'env-bin');
    await expect(
      new OasdiffRunner({ binary: 'explicit' }).compare({}, {}),
    ).rejects.toThrow('EVIDENCE_OASDIFF_BIN');
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow(
      'EVIDENCE_OASDIFF_BIN',
    );
    expect(execute.mock.calls.map(([binary]) => binary)).toEqual([
      'explicit',
      'env-bin',
    ]);
    expect(resolve).not.toHaveBeenCalled();
  });

  it('runs the native dependency nested under the official package', async () => {
    const binary = path.resolve('installed', 'native tools', 'oasdiff');
    resolve.mockImplementation((from, name) => {
      if (name === '@oasdiff/oasdiff/package.json') return manifest;
      if (from === manifest) return binary;
      throw Error('Unexpected dependency owner');
    });
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow(
      'oasdiff failed',
    );
    expect(execute.mock.calls[0]?.[0]).toBe(binary);
  });

  it('reports missing optional dependencies without executing a PATH binary', async () => {
    resolve.mockReturnValueOnce(manifest);
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow(
      /--omit=optional.*EVIDENCE_OASDIFF_BIN/,
    );
    expect(execute).not.toHaveBeenCalled();
  });
});
