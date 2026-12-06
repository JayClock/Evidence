import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SCHEMATHESIS_VERSION,
  SchemathesisRunner,
} from './schemathesisRunner.js';

const execute = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', async (importOriginal) => {
  const { promisify } = await import('node:util');
  return {
    ...(await importOriginal<typeof import('node:child_process')>()),
    execFile: Object.assign(vi.fn(), { [promisify.custom]: execute }),
  };
});

const targetUrl = 'http://127.0.0.1:1234';
const contract = path.resolve('release/openapi.json');

beforeEach(() => {
  execute.mockReset().mockResolvedValueOnce({
    stdout: `schemathesis, version ${SCHEMATHESIS_VERSION}\n`,
    stderr: '',
  });
});

describe('Schemathesis runner', () => {
  it('passes arguments without shell expansion and emits the native JUnit report', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'evidence-fuzz-test-'));
    const junit = path.join(directory, 'reports with spaces', 'fuzz.xml');
    const header = 'X-Test: abc$(literal);xyz';
    const summary = {
      complete: true,
      operations: { selected: 1, tested: 1 },
      test_cases: {
        generated: 5,
        with_failures: 0,
        without_checks: 0,
        errored: 0,
      },
    };
    execute.mockImplementationOnce(async (_binary, args: string[]) => {
      expect(await readFile(args[1]!, 'utf8')).toContain('"x-test"');
      await writeFile(
        args[args.indexOf('--report-json-path') + 1]!,
        JSON.stringify({ ...summary, command: header }),
      );
      await writeFile(
        args[args.indexOf('--report-junit-path') + 1]!,
        '<testsuites/>',
      );
      return { stdout: 'passed', stderr: '' };
    });
    try {
      const runner = new SchemathesisRunner({ binary: 'pinned-schemathesis' });
      const result = await runner.run(contract, {
        targetUrl,
        headers: [header, 'Authorization: Bearer abc'],
        seed: 42,
        junit,
      });
      expect(execute).toHaveBeenNthCalledWith(
        1,
        'pinned-schemathesis',
        ['--version'],
        expect.objectContaining({ timeout: 10_000 }),
      );
      expect(execute).toHaveBeenNthCalledWith(
        2,
        'pinned-schemathesis',
        [
          '--config-file',
          expect.any(String),
          '--no-color',
          'run',
          contract,
          '--url',
          targetUrl,
          '--checks',
          'not_a_server_error,status_code_conformance,content_type_conformance,response_schema_conformance',
          '--phases',
          'coverage,fuzzing',
          '--workers',
          '1',
          '--mode',
          'negative',
          '--max-examples',
          '25',
          '--seed',
          '42',
          '--generation-database',
          'none',
          '--max-redirects',
          '0',
          '-H',
          header,
          '-H',
          'Authorization: Bearer abc',
          '--report',
          'json,junit',
          '--report-json-path',
          expect.any(String),
          '--report-junit-path',
          expect.any(String),
        ],
        expect.objectContaining({ timeout: 300_000 }),
      );
      expect(result).toMatchObject({
        passed: true,
        exitCode: 0,
        seed: 42,
        mode: 'negative',
        junit,
        summary,
      });
      expect(JSON.stringify(result)).not.toContain(header);
      expect(await readFile(junit, 'utf8')).toBe('<testsuites/>');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('does not pass a run that performed no response checks', async () => {
    execute.mockImplementationOnce(async (_binary, args: string[]) => {
      await writeFile(
        args[args.indexOf('--report-json-path') + 1]!,
        JSON.stringify({
          complete: true,
          operations: { selected: 1, tested: 0 },
          test_cases: {
            generated: 5,
            with_failures: 0,
            without_checks: 5,
            errored: 0,
          },
        }),
      );
      return { stdout: '', stderr: '' };
    });
    expect(
      await new SchemathesisRunner().run(contract, { targetUrl, seed: 42 }),
    ).toMatchObject({ passed: false });
  });

  it('returns a failing report from the subprocess exit code', async () => {
    execute.mockRejectedValueOnce(
      Object.assign(new Error('command line'), {
        code: 1,
        stdout: 'Undocumented status code',
        stderr: '',
      }),
    );
    const result = await new SchemathesisRunner().run(contract, {
      targetUrl,
      mode: 'all',
      seed: 0,
      maxExamples: 10,
    });
    expect(result).toMatchObject({
      passed: false,
      exitCode: 1,
      mode: 'all',
      seed: 0,
      maxExamples: 10,
      stdout: 'Undocumented status code',
    });
  });

  it('stops before sending requests when the installed version differs', async () => {
    execute
      .mockReset()
      .mockResolvedValue({ stdout: 'schemathesis, version 4.0.0', stderr: '' });
    await expect(
      new SchemathesisRunner().run(contract, { targetUrl }),
    ).rejects.toThrow(`Expected Schemathesis ${SCHEMATHESIS_VERSION}`);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('reports the timeout and reproduction seed without echoing subprocess arguments', async () => {
    execute.mockRejectedValueOnce(
      Object.assign(new Error('secret header in command line'), {
        killed: true,
      }),
    );
    await expect(
      new SchemathesisRunner({ timeoutMs: 750 }).run(contract, {
        targetUrl,
        seed: 42,
      }),
    ).rejects.toThrow('Schemathesis timed out after 750 ms. Seed: 42.');
  });
});
