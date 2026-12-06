import { describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runFuzz } from '@evidence-poc/evidence-acceptance/commands';
import { dispatch } from './router.js';
import type { CommandContext } from './context.js';

vi.mock(
  '@evidence-poc/evidence-acceptance/commands',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@evidence-poc/evidence-acceptance/commands')
    >()),
    runFuzz: vi.fn(),
  }),
);

const cwd = fileURLToPath(new URL('../../../', import.meta.url));
export function captureContext(root = cwd) {
  const output: string[] = [],
    errors: string[] = [];
  const context: CommandContext = {
    cwd: root,
    stdout: (text) => output.push(text),
    stderr: (text) => errors.push(text),
    color: false,
  };
  return { context, output, errors };
}

describe('unified CLI dispatch', () => {
  it('shows help and reports unknown commands and options', async () => {
    const { context, output, errors } = captureContext();
    expect(await dispatch(['--help'], context)).toBe(0);
    expect(output.join('')).toContain('Usage: evidence <command> [options]');
    expect(await dispatch(['nope'], context)).toBe(1);
    expect(errors.join('')).toContain('Unknown command');
    expect(await dispatch(['check', '--bad'], context)).toBe(1);
    expect(errors.join('')).toContain('Unknown option');
  });

  it('discovers the nearest workspace from a project subdirectory', async () => {
    const { context, output } = captureContext(
      new URL(
        '../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model/entities',
        import.meta.url,
      ).pathname,
    );
    expect(await dispatch(['check', '--json'], context)).toBe(0);
    expect(JSON.parse(output[0]!)).toMatchObject({ valid: true });
  });
  it('returns machine-readable errors and rejects duplicate arguments', async () => {
    const { context, output, errors } = captureContext();
    expect(await dispatch(['check', 'extra', '--json'], context)).toBe(1);
    expect(JSON.parse(output[0]!)).toMatchObject({
      passed: false,
      error: expect.stringContaining('Unexpected arguments'),
    });
    expect(errors).toEqual([]);
    expect(await dispatch(['check', '--json', '--json'], context)).toBe(1);
    expect(JSON.parse(output[1]!).error).toContain('Duplicate');
  });

  it('routes fuzz options, repeated headers and a failing result through the CLI', async () => {
    const { context, output, errors } = captureContext();
    const report = { passed: false, exitCode: 1, seed: 42 };
    vi.mocked(runFuzz).mockResolvedValueOnce(
      report as Awaited<ReturnType<typeof runFuzz>>,
    );
    expect(
      await dispatch(
        [
          'fuzz',
          '--workspace',
          'examples/performance-agreement',
          '--target',
          'http://127.0.0.1:1234',
          '--context',
          'context-id',
          '--header',
          'Authorization: Bearer test',
          '--header',
          'X-Request: test',
          '--mode',
          'all',
          '--max-examples',
          '10',
          '--seed',
          '42',
          '--junit',
          'fuzz.xml',
          '--json',
        ],
        context,
      ),
    ).toBe(1);
    expect(runFuzz).toHaveBeenCalledWith({
      workspaceRoot: path.join(context.cwd, 'examples/performance-agreement'),
      targetUrl: 'http://127.0.0.1:1234',
      context: 'context-id',
      headers: ['Authorization: Bearer test', 'X-Request: test'],
      mode: 'all',
      maxExamples: 10,
      seed: 42,
      junit: path.join(context.cwd, 'fuzz.xml'),
    });
    expect(JSON.parse(output[0]!)).toEqual(report);
    expect(errors).toEqual([]);
  });

  it('requires a target and rejects invalid fuzz modes and budgets', async () => {
    const { context, output } = captureContext();
    expect(await dispatch(['fuzz', '--json'], context)).toBe(1);
    expect(JSON.parse(output[0]!).error).toContain('--target is required');
    const args = ['fuzz', '--json', '--target', 'http://127.0.0.1:1234'];
    expect(await dispatch([...args, '--mode', 'positive'], context)).toBe(1);
    expect(JSON.parse(output[1]!).error).toContain('--mode');
    expect(await dispatch([...args, '--max-examples', '0'], context)).toBe(1);
    expect(JSON.parse(output[2]!).error).toContain('--max-examples');
  });
});
