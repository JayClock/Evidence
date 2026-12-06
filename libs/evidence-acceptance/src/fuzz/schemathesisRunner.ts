import { execFile } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { validateHeaderName, validateHeaderValue } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';
import version from './schemathesis-version.json' with { type: 'json' };

const execute = promisify(execFile);
export const SCHEMATHESIS_VERSION = version;
const checks = [
  'not_a_server_error',
  'status_code_conformance',
  'content_type_conformance',
  'response_schema_conformance',
] as const;
const nativeSummary = z.object({
  complete: z.boolean(),
  operations: z.object({ selected: z.number(), tested: z.number() }),
  test_cases: z.object({
    generated: z.number(),
    with_failures: z.number(),
    without_checks: z.number(),
    errored: z.number(),
  }),
});

const defaultBinary = (): string => {
  const override = process.env['EVIDENCE_SCHEMATHESIS_BIN'];
  if (override) return override;
  const windows = process.platform === 'win32';
  let directory = path.dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const binary = path.join(
      directory,
      'node_modules/.cache/evidence/schemathesis',
      SCHEMATHESIS_VERSION,
      windows ? 'Scripts/schemathesis.exe' : 'bin/schemathesis',
    );
    if (existsSync(binary)) return binary;
    const parent = path.dirname(directory);
    if (parent === directory) return 'schemathesis';
    directory = parent;
  }
};

export interface SchemathesisOptions {
  binary?: string;
  timeoutMs?: number;
}

export interface FuzzOptions {
  targetUrl: string;
  headers?: readonly string[];
  mode?: 'negative' | 'all';
  maxExamples?: number;
  seed?: number;
  junit?: string;
}

export interface FuzzResult {
  passed: boolean;
  exitCode: number;
  version: string;
  mode: NonNullable<FuzzOptions['mode']>;
  seed: number;
  maxExamples: number;
  checks: typeof checks;
  summary?: z.infer<typeof nativeSummary>;
  junit?: string;
  stdout: string;
  stderr: string;
}

function headerOf(header: string): { name: string; value: string } {
  const separator = header.indexOf(':');
  if (separator <= 0) throw new Error('--header requires Name: Value');
  const name = header.slice(0, separator);
  const value = header.slice(separator + 1).trim();
  validateHeaderName(name);
  validateHeaderValue(name, value);
  return { name, value };
}

/** Runs conformance checks against a checked-in OpenAPI contract without a shell. */
export class SchemathesisRunner {
  private readonly binary: string;
  private readonly timeoutMs: number;

  constructor({
    binary = defaultBinary(),
    timeoutMs = 300_000,
  }: SchemathesisOptions = {}) {
    this.binary = /[/\\]/.test(binary) ? path.resolve(binary) : binary;
    this.timeoutMs = timeoutMs;
  }

  private async execute(args: string[], cwd: string, timeout: number) {
    try {
      return {
        exitCode: 0,
        ...(await execute(this.binary, args, {
          cwd,
          timeout,
          maxBuffer: 16 * 1024 * 1024,
          windowsHide: true,
        })),
      };
    } catch (error) {
      const failure = error as {
        code?: number | string;
        killed?: boolean;
        stdout?: string;
        stderr?: string;
      };
      // Node includes the full command line, including authentication headers, in the error message.
      if (failure.killed)
        throw new Error(`Schemathesis timed out after ${timeout} ms.`);
      if (typeof failure.code !== 'number')
        throw new Error(
          `Cannot execute Schemathesis (${failure.code ?? 'terminated'}). Run pnpm fuzz:setup or set EVIDENCE_SCHEMATHESIS_BIN.`,
        );
      return {
        exitCode: failure.code,
        stdout: failure.stdout ?? '',
        stderr: failure.stderr ?? '',
      };
    }
  }

  async run(
    contract: string,
    {
      targetUrl,
      headers = [],
      mode = 'negative',
      maxExamples = 25,
      seed = randomInt(2 ** 32),
      junit,
    }: FuzzOptions,
  ): Promise<FuzzResult> {
    if (mode !== 'negative' && mode !== 'all')
      throw new Error('--mode must be negative or all');
    if (!Number.isSafeInteger(maxExamples) || maxExamples < 1)
      throw new Error('--max-examples must be a positive integer');
    if (!Number.isSafeInteger(seed) || seed < 0)
      throw new Error('--seed must be a nonnegative integer');
    const requestHeaders = headers.map(headerOf);
    const directory = await mkdtemp(path.join(tmpdir(), 'evidence-fuzz-'));
    try {
      const reported = await this.execute(
        ['--version'],
        directory,
        Math.min(10_000, this.timeoutMs),
      );
      if (
        reported.exitCode ||
        reported.stdout.trim() !==
          `schemathesis, version ${SCHEMATHESIS_VERSION}`
      )
        throw new Error(
          `Expected Schemathesis ${SCHEMATHESIS_VERSION}. Run pnpm fuzz:setup or set EVIDENCE_SCHEMATHESIS_BIN.`,
        );

      const config = path.join(directory, 'schemathesis.toml');
      const names = [
        'authorization',
        'cookie',
        'set-cookie',
        ...requestHeaders.map(({ name }) => name.toLowerCase()),
      ];
      await writeFile(
        config,
        `[output.sanitization]\nkeys-to-sanitize = ${JSON.stringify([...new Set(names)])}\n`,
      );
      const report = path.join(directory, 'junit.xml');
      const summaryFile = path.join(directory, 'summary.json');
      const args = [
        '--config-file',
        config,
        '--no-color',
        'run',
        path.resolve(contract),
        '--url',
        targetUrl,
        '--checks',
        checks.join(','),
        '--phases',
        'coverage,fuzzing',
        '--workers',
        '1',
        '--mode',
        mode,
        '--max-examples',
        String(maxExamples),
        '--seed',
        String(seed),
        '--generation-database',
        'none',
        '--max-redirects',
        '0',
      ];
      for (const { name, value } of requestHeaders)
        args.push('-H', `${name}: ${value}`);
      args.push(
        '--report',
        junit ? 'json,junit' : 'json',
        '--report-json-path',
        summaryFile,
      );
      if (junit) args.push('--report-junit-path', report);
      let result;
      try {
        result = await this.execute(args, directory, this.timeoutMs);
      } catch (error) {
        throw new Error(
          `${error instanceof Error ? error.message : String(error)} Seed: ${seed}.`,
        );
      }
      let summary: z.infer<typeof nativeSummary> | undefined;
      if (existsSync(summaryFile)) {
        try {
          summary = nativeSummary.parse(
            JSON.parse(await readFile(summaryFile, 'utf8')),
          );
        } catch {
          throw new Error(
            `Schemathesis produced an invalid JSON report. Seed: ${seed}.`,
          );
        }
      }
      if (!summary && result.exitCode === 0)
        throw new Error(
          `Schemathesis did not produce a JSON report. Seed: ${seed}.`,
        );
      let junitPath: string | undefined;
      if (junit && existsSync(report)) {
        junitPath = path.resolve(junit);
        await mkdir(path.dirname(junitPath), { recursive: true });
        await copyFile(report, junitPath);
      }
      if (junit && !junitPath && result.exitCode === 0)
        throw new Error(
          'Schemathesis did not produce the requested JUnit report.',
        );
      return {
        ...result,
        passed:
          result.exitCode === 0 &&
          summary?.complete === true &&
          summary.operations.tested > 0 &&
          summary.test_cases.generated > summary.test_cases.without_checks,
        version: SCHEMATHESIS_VERSION,
        mode,
        seed,
        maxExamples,
        checks,
        ...(summary && { summary }),
        ...(junitPath && { junit: junitPath }),
      };
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}
