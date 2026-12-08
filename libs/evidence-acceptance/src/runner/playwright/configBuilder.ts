import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify, stripVTControlCharacters } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { PlaywrightTestConfig } from '@playwright/test';
import type { JSONReport } from '@playwright/test/reporter';
import type { SuiteProjection } from '@evidence/acceptance-compiler';
import { planRun, type PlaywrightRunOptions } from './protocol.js';
import { mapReport } from './reportMapper.js';
import { authProfilesEnv } from '../authProfiles.js';

const exec = promisify(execFile);

export async function runPlaywrightSuite(
  projection: SuiteProjection,
  options: PlaywrightRunOptions,
) {
  const plan = planRun(projection, options);
  if (!plan.stages.length) return [];
  const directory = await mkdtemp(path.join(tmpdir(), 'evidence-playwright-'));
  try {
    const input = path.join(directory, 'suite.json');
    const configPath = path.join(directory, 'playwright.config.ts');
    const reportPath = path.join(directory, 'report.json');
    const published = new URL('./specEntry.js', import.meta.url);
    // Vitest and source consumers use the same entry through Playwright's TS loader.
    const source = !existsSync(published);
    const entry = source
      ? new URL('./specEntry.ts', import.meta.url)
      : published;
    const config: PlaywrightTestConfig = {
      testDir: directory,
      outputDir: path.join(directory, 'artifacts'),
      workers: Math.min(plan.concurrency, projection.flows.length),
      maxFailures: plan.stages.some(({ bail }) => bail) ? 1 : 0,
      fullyParallel: true,
      retries: 0,
      timeout: 0,
      projects: plan.stages.map(({ tier, workers }, index) => ({
        name: tier,
        testMatch: `**/${tier}.spec.ts`,
        dependencies: index ? [plan.stages[index - 1]!.tier] : [],
        ...(workers !== undefined && { workers }),
      })),
    };
    await Promise.all([
      writeFile(input, JSON.stringify(plan)),
      writeFile(configPath, `export default ${JSON.stringify(config)};\n`),
      writeFile(path.join(directory, 'package.json'), '{"type":"module"}\n'),
      ...plan.stages.map(({ tier }) =>
        writeFile(
          path.join(directory, `${tier}.spec.ts`),
          `import { registerAcceptanceTests } from ${JSON.stringify(entry.href)};\nregisterAcceptanceTests(${JSON.stringify(input)}, ${JSON.stringify(tier)});\n`,
        ),
      ),
    ]);
    const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
    let childError: unknown;
    try {
      await exec(
        process.execPath,
        [cli, 'test', '--config', configPath, '--reporter=json'],
        {
          cwd: directory,
          maxBuffer: 4 * 1024 * 1024,
          env: {
            ...process.env,
            [authProfilesEnv]: options.authProfiles
              ? JSON.stringify(options.authProfiles)
              : '',
            PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath,
            ...(source && {
              NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --conditions=@evidence/source`,
            }),
          },
        },
      );
    } catch (error) {
      childError = error;
    }
    let report: JSONReport;
    try {
      report = JSON.parse(await readFile(reportPath, 'utf8')) as JSONReport;
    } catch (error) {
      throw new Error(
        `Playwright did not produce an acceptance report: ${String(childError ?? error)}`,
        { cause: childError ?? error },
      );
    }
    const errors = report.errors.filter(
      ({ message }) =>
        !(
          config.maxFailures === 1 &&
          report.stats.unexpected > 0 &&
          stripVTControlCharacters(message ?? '') ===
            'Testing stopped early after 1 maximum allowed failures.'
        ),
    );
    if (errors.length)
      throw new Error(
        `Playwright could not run acceptance: ${errors.map(({ message }) => message).join('\n')}`,
        { cause: childError },
      );
    return mapReport(plan, report);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
