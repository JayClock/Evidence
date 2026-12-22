import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { dispatch } from './router.js';
import type { CommandContext } from './context.js';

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
  it('reports the version from the CLI manifest', async () => {
    const { version } = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    );
    const { context, output } = captureContext();
    expect(await dispatch(['--version'], context)).toBe(0);
    expect(output).toEqual([`evidence/${version}`]);
  });

  it('shows help and reports unknown commands and options', async () => {
    const { context, output, errors } = captureContext();
    expect(await dispatch(['--help'], context)).toBe(0);
    expect(output.join('')).toContain('Usage: evidence <command> [options]');
    expect(await dispatch(['nope'], context)).toBe(1);
    expect(errors.join('')).toContain('Unknown command');
    expect(await dispatch(['check', '--bad'], context)).toBe(1);
    expect(errors.join('')).toContain('Unknown option');
  });

  it.each([
    ['export', '--only-unblocked'],
    ['export', '--deployment-overlay', 'overlay.json'],
  ])('rejects the retired export selection %j', async (...args) => {
    const { context, errors } = captureContext();
    expect(await dispatch(args, context)).toBe(1);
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

  it('describes how to start and reset a local development mock', async () => {
    const { context, output } = captureContext();
    expect(await dispatch(['mock', '--help'], context)).toBe(0);
    const help = output.join('\n');
    for (const term of [
      '--flow <id>',
      '--port <number>',
      '4010',
      '127.0.0.1',
      'X-Evidence-Session',
      'X-Evidence-Role',
      '/__evidence/reset',
    ])
      expect(help).toContain(term);
  });

  it.each([
    [[], '--flow'],
    [['--flow', 'orders', '--port', '65536'], '--port'],
    [['--flow', 'orders', '--port', '1.5'], '--port'],
    [['--flow', 'orders', '--port', 'unknown'], '--port'],
    [['--flow', 'orders', '--host', '0.0.0.0'], 'Unknown option'],
  ] as const)('rejects invalid mock arguments %j', async (args, message) => {
    const { context, errors } = captureContext();
    expect(await dispatch(['mock', ...args], context)).toBe(1);
    expect(errors.join('')).toContain(message);
  });
  it('no longer exposes a local fuzz command', async () => {
    const { context, output } = captureContext();
    expect(await dispatch(['fuzz', '--json'], context)).toBe(1);
    expect(JSON.parse(output[0]!).error).toContain('Unknown command');
  });
});
