import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, open, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { grader } from '../../../../tools/evals/batches.mjs';

const project = path.resolve(import.meta.dirname, '../..');
const cli = fileURLToPath(
  new URL('entrypoint.js', import.meta.resolve('promptfoo')),
);

function key({ suite, caseId, repeatIndex }) {
  return JSON.stringify([suite, caseId, repeatIndex]);
}

function buildTests(trials) {
  const seen = new Set();
  if (!trials.length) throw new Error('No fixed replies');
  return trials.map((trial) => {
    const {
      suite,
      caseId,
      repeatIndex,
      answer,
      request,
      criterion,
      type,
      turns = [],
    } = trial;
    if (
      ![suite, caseId, answer, request, criterion].every(
        (v) => typeof v === 'string' && v.trim(),
      ) ||
      !Number.isSafeInteger(repeatIndex) ||
      repeatIndex < 0 ||
      !Array.isArray(turns) ||
      !turns.every((turn) => typeof turn === 'string') ||
      !['llm-rubric', 'not-llm-rubric'].includes(type)
    ) {
      throw new Error('Invalid fixed reply');
    }
    if (
      [answer, request, criterion, ...turns].some((value) =>
        value.startsWith('file://'),
      )
    )
      throw new Error('Unresolved file reference in fixed trial');
    const description = key(trial);
    if (seen.has(description)) throw new Error('Duplicate fixed reply');
    seen.add(description);
    // Promptfoo renders templates and strips trailing newlines in top-level
    // string variables. Nest the text so these transformations never run.
    return {
      description,
      vars: { frozen: { answer, request, criterion, turns } },
      assert: [
        {
          type,
          value: '{{frozen.criterion}}',
          ...(type === 'llm-rubric' && { threshold: 1 }),
        },
      ],
    };
  });
}

async function config(tests) {
  const dir = path.join(project, 'promptfoo');
  const { options } = parse(
    await readFile(path.join(dir, 'defaults.yaml'), 'utf8'),
  );
  const rubric = await readFile(
    path.resolve(dir, options.rubricPrompt.slice('file://'.length)),
    'utf8',
  );
  return {
    sharing: false,
    prompts: ['{{frozen.answer}}'],
    providers: [
      {
        id:
          'file://' + path.join(project, 'dist/promptfoo/evidenceProvider.js'),
        label: 'echo',
        config: { mode: 'echo', captureTrace: false },
      },
    ],
    defaultTest: {
      options: {
        ...options,
        provider: { ...options.provider, id: grader },
        // The stock {{output}} is JSON-parsed by llm-rubric. Keep even JSON
        // replies verbatim, and check the actual echo output against that text.
        rubricPrompt: rubric
          .replaceAll('{{request}}', '{{frozen.request}}')
          .replaceAll('{{turns}}', '{{frozen.turns}}')
          .replaceAll('{{output}}', '{{frozen.answer}}'),
      },
    },
    tests,
  };
}

function resultsFor(trials, { results, stats }) {
  if (stats.errors !== 0 || results.length !== trials.length)
    throw new Error('Invalid Promptfoo echo results');
  const rows = new Map(results.map((row) => [row.testCase.description, row]));
  return trials.map((trial) => {
    const { suite, caseId, repeatIndex, answer, criterion, type } = trial;
    const row = rows.get(key(trial));
    const components = row?.gradingResult?.componentResults;
    const grade = components?.[0];
    if (
      !row?.provider.id.startsWith('evidence-echo:') ||
      row.response?.output !== answer ||
      components?.length !== 1 ||
      grade?.assertion?.type !== type ||
      typeof grade.pass !== 'boolean' ||
      typeof grade.reason !== 'string' ||
      ![0, 1].includes(grade.score) ||
      grade.pass !== row.success ||
      grade.metadata?.renderedAssertionValue !== criterion ||
      grade.metadata.cachedResponse ||
      !Number.isFinite(grade.tokensUsed?.total) ||
      grade.tokensUsed.total <= 0
    ) {
      throw new Error('Unscorable echo ' + key(trial));
    }
    const { pass, score, reason, tokensUsed, cost = null } = grade;
    return {
      suite,
      caseId,
      repeatIndex,
      type,
      pass,
      score,
      reason,
      tokensUsed,
      cost,
    };
  });
}

/** Keep native reports local. The caller owns authorization, budget and archiving. */
export async function replayEcho(
  trials,
  { outputDir, baseUrl, apiKey, authorized = false, signal },
) {
  const endpoint = new URL(baseUrl);
  const loopback =
    endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1';
  if (
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    (authorized === true
      ? !apiKey || (!loopback && endpoint.protocol !== 'https:')
      : !loopback)
  ) {
    throw new Error(
      'Real judge requires explicit authorization, credentials and HTTPS or loopback',
    );
  }
  if (!path.isAbsolute(outputDir))
    throw new Error('Expected absolute output directory');
  const settings = await config(buildTests(trials));
  await mkdir(outputDir, { mode: 0o700 });
  await writeFile(
    path.join(outputDir, 'config.json'),
    JSON.stringify(settings),
    { mode: 0o600, flag: 'wx' },
  );
  const log = await open(path.join(outputDir, 'echo.log'), 'wx', 0o600);
  try {
    const child = spawn(
      process.execPath,
      [
        cli,
        'eval',
        '-c',
        'config.json',
        '--no-cache',
        '--no-share',
        '--no-write',
        '--no-table',
        '--no-progress-bar',
        '--output',
        'echo.json',
      ],
      {
        cwd: outputDir,
        signal,
        stdio: ['ignore', log.fd, log.fd],
        env: {
          HOME: outputDir,
          PATH: process.env.PATH,
          OPENAI_API_BASE_URL: endpoint.href.replace(/\/$/, ''),
          OPENAI_API_KEY: authorized === true ? apiKey : 'fixture',
          PROMPTFOO_DISABLE_TELEMETRY: '1',
          PROMPTFOO_DISABLE_UPDATE: '1',
          PROMPTFOO_DISABLE_TEMPLATE_ENV_VARS: '1',
          PROMPTFOO_DISABLE_OBJECT_STRINGIFY: '1',
        },
      },
    );
    const [code, cause] = await once(child, 'close');
    // Native exit 100 means a rubric failed, which is a valid replay outcome.
    if (code !== 0 && code !== 100)
      throw new Error(
        'Promptfoo echo exited ' + (cause ?? code) + '. See echo.log',
      );
  } finally {
    await log.close();
  }
  const report = JSON.parse(
    await readFile(path.join(outputDir, 'echo.json'), 'utf8'),
  );
  return resultsFor(trials, report.results);
}
