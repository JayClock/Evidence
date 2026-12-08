import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OASDIFF_VERSION, OasdiffRunner } from './oasdiffRunner.js';

const { resolve, exists, execute } = vi.hoisted(() => ({
  resolve: vi.fn(),
  exists: vi.fn(),
  execute: vi.fn(),
}));
vi.mock('node:module', () => ({ createRequire: () => ({ resolve }) }));
vi.mock('node:fs', () => ({ existsSync: exists }));
vi.mock('node:util', () => ({ promisify: () => execute }));

const manifest = path.resolve('installed', 'package.json');
const filename = process.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff';
const platform = `${process.platform}-${process.arch}`;
const packageName = `@jayclock/evidence-cli-oasdiff-${platform}`;

beforeEach(() => {
  vi.stubEnv('EVIDENCE_OASDIFF_BIN', undefined);
  resolve.mockReset().mockImplementation(() => {
    throw Object.assign(new Error('not installed'), {
      code: 'MODULE_NOT_FOUND',
    });
  });
  exists.mockReset().mockReturnValue(false);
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

  it('prefers the installed platform package to the workspace cache', async () => {
    resolve.mockReturnValue(manifest);
    exists.mockReturnValue(true);
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow();
    expect(resolve).toHaveBeenCalledWith(`${packageName}/package.json`);
    expect(execute.mock.calls[0]?.[0]).toBe(
      path.join(path.dirname(manifest), 'bin', filename),
    );
  });

  it('uses the developer cache when the platform package is incomplete', async () => {
    resolve.mockReturnValue(manifest);
    const suffix = path.join(
      'node_modules/.cache/evidence/oasdiff',
      OASDIFF_VERSION,
      platform,
      filename,
    );
    exists.mockImplementation((file: string) => file.endsWith(suffix));
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow();
    expect(execute.mock.calls[0]?.[0]).toEqual(expect.stringContaining(suffix));
  });

  it('explains how to recover from a missing or wrong PATH version', async () => {
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow(
      /--omit=optional.*EVIDENCE_OASDIFF_BIN/,
    );
    expect(execute.mock.calls[0]?.[0]).toBe('oasdiff');
    execute.mockResolvedValue({ stdout: 'oasdiff version 0.0.1' });
    await expect(new OasdiffRunner().compare({}, {})).rejects.toThrow(
      /Expected oasdiff .*--omit=optional/,
    );
  });
});
