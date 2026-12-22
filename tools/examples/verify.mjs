import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path';
import { parseArgs } from 'node:util';
import {
  cliName,
  cliVersion,
  execute,
  npm,
  platformPackage,
  readJson,
  releaseTag,
} from '../cli-release/packages.mjs';
import { version as oasdiffVersion } from '../oasdiff/platforms.mjs';
import { checkout, lockedRevision } from './checkout.mjs';
import { checkEntities } from './domain.mjs';
import {
  checkPublication,
  drift,
  isDigest,
  isRecord,
} from './verify-contracts.mjs';

const single = (...flows) => ({ workspaces: [{ path: '.', flows }] });
const declarations = {
  'column-subscription': {
    ...single('journey-subscribe-third-party'),
    requireReads: true,
  },
  'commodity-rfp': single('direct-order'),
  'freight-dispatch': single('late-settlement'),
  'home-renovation': { ...single('house-renovation'), requireReads: true },
  'insurance-claim': single('approved-claim-payout'),
  'lab-testing-commission': single('standard-test-report'),
  'multi-channel-retail': { ...single('wholesale-order'), requireReads: true },
  network: single('journey.redesign'),
  'outpatient-dispensing': single(
    'insured-pickup',
    'visit-to-pickup',
    'review-returned',
  ),
  'performance-agreement': single('credit-quarter-and-year'),
  'saas-usage-billing': single('within-quota-and-overage-paid'),
  'sprint-delivery': single('complete-sprint-stories'),
  'venue-booking-cancellation': single('free-cancel-before-72h'),
  'video-vip-membership': single('cooling-off-refund'),
  'workflows/ingestion-playground': {
    materials: [
      'README.md',
      'SOURCES.md',
      'contract-clauses.md',
      'service-blueprint.md',
      'raw-requirement.md',
    ],
  },
  'workflows/order-evolution': {
    workspaces: [
      { path: 'v1', flows: ['whole-shipment'] },
      { path: 'v2', flows: ['member-batches'] },
    ],
    diff: true,
  },
};
const lock = await readJson(
  new URL('../../examples.lock.json', import.meta.url),
);
const publicRegistry = 'https://registry.npmjs.org';
const applicationIssue =
  'https://github.com/evidence-modeling/Evidence/issues/51';
const options = { timeout: 120_000, maxBuffer: 32 * 1024 * 1024 };

function inventory() {
  if (!isRecord(lock)) throw new Error('Expected an example lock object');
  const names = Object.keys(lock);
  const missing = Object.keys(declarations).filter(
    (name) => !Object.hasOwn(lock, name),
  );
  const extra = names.filter((name) => !Object.hasOwn(declarations, name));
  if (!names.length || missing.length || extra.length)
    throw new Error(
      `Example declaration mismatch. Missing lock keys: ${missing.join(', ')}. Undeclared keys: ${extra.join(', ')}.`,
    );
  const include = names.map((name) => ({ name, id: basename(name) }));
  if (
    include.some(({ id }) => !id) ||
    new Set(include.map(({ id }) => id)).size !== include.length
  )
    throw new Error('Example IDs must be non-empty and unique');
  return include;
}

function check() {
  return { status: 'not_run', command: null, exitCode: null, error: null };
}

function workspaceResult({ path, flows }) {
  return {
    path,
    scopes: null,
    flows: null,
    sourceDigest: null,
    checks: {
      input: check(),
      inspect: check(),
      model: check(),
      flows: Object.fromEntries(flows.map((flow) => [flow, check()])),
      story: check(),
      publication: check(),
      export: check(),
    },
  };
}

function inside(root, path) {
  const fromRoot = relative(root, path);
  return (
    !isAbsolute(fromRoot) &&
    fromRoot !== '..' &&
    !fromRoot.startsWith(`..${sep}`)
  );
}

async function checkSnapshot(root, path = root) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (path === root && entry.name === '.git') continue;
    const child = join(path, entry.name);
    if (entry.isDirectory()) await checkSnapshot(root, child);
    else if (!entry.isFile())
      throw new Error(
        `Unexpected symlink or special file: ${relative(root, child)}`,
      );
  }
}

function commandEnvironment() {
  return Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        !/^(npm_config_|npm_token$|node_auth_token$|node_path$|node_options$|evidence_oasdiff_bin$|evidence_acceptance_auth_profiles$)/i.test(
          key,
        ),
    ),
  );
}

async function verifyExample(name, output, candidate) {
  const declaration = Object.hasOwn(declarations, name)
    ? declarations[name]
    : undefined;
  const log = [];
  const cli = {
    status: 'not_run',
    source: declaration?.workspaces ? (candidate ? 'candidate' : 'npm') : null,
    expectedVersion: null,
    actualVersion: null,
    buildId: null,
  };
  const result = {
    name,
    expectedSha:
      isRecord(lock) && Object.hasOwn(lock, name) ? lock[name] : null,
    actualSha: null,
    platform: process.platform,
    arch: process.arch,
    node: process.version,
    cli,
    workspaces: declaration?.workspaces?.map(workspaceResult) ?? [],
    checks: {
      checkout: check(),
      snapshot: check(),
      ...(declaration?.workspaces && {
        install: check(),
        version: check(),
        native: check(),
      }),
      ...(candidate && declaration?.workspaces && { host: check() }),
      ...(declaration?.diff && { diff: check() }),
      ...(declaration?.materials && {
        materials: Object.fromEntries(
          declaration.materials.map((file) => [file, check()]),
        ),
      }),
    },
    status: 'not_run',
    error: null,
    application: {
      status: 'not_run',
      actions: declaration
        ? `https://github.com/evidence-modeling/example-${basename(name)}/actions`
        : null,
      issue: applicationIssue,
    },
  };
  let temp;
  let failureStatus = 'model_failed';

  async function checked(record, label, run) {
    log.push(`[${label}]`);
    try {
      const value = await run();
      record.status = 'passed';
      log.push('passed');
      return value;
    } catch (error) {
      record.status = error.status ?? failureStatus;
      record.error = error.message;
      log.push(error.message);
      throw error;
    }
  }

  async function command(record, args, spawn, { allowBreaking = false } = {}) {
    record.command = args;
    log.push(JSON.stringify(args));
    let value;
    try {
      value = await spawn();
      record.exitCode = 0;
    } catch (error) {
      record.exitCode = typeof error.code === 'number' ? error.code : null;
      if (!allowBreaking || record.exitCode !== 1) {
        log.push(error.stdout || '', error.stderr || '');
        throw error;
      }
      value = error;
    }
    log.push(value.stdout || '', value.stderr || '');
    return value;
  }

  try {
    inventory();
    await checked(result.checks.checkout, 'Locked checkout', async () => {
      const revision = lockedRevision(lock, name);
      failureStatus = 'download_failed';
      temp = await mkdtemp(join(tmpdir(), 'evidence-example-'));
      temp = await realpath(temp);
      result.checks.checkout.command = [
        'git',
        'fetch',
        `https://github.com/evidence-modeling/example-${basename(name)}.git`,
        revision,
      ];
      try {
        result.actualSha = checkout(join(temp, 'snapshots'), name, revision);
      } catch (error) {
        result.actualSha = error.actualSha;
        throw error;
      }
    });
    failureStatus = 'model_failed';
    const snapshot = join(temp, 'snapshots', name);
    await checked(result.checks.snapshot, 'Snapshot paths', () =>
      checkSnapshot(snapshot),
    );
    if (declaration.materials) {
      for (const [file, record] of Object.entries(result.checks.materials)) {
        await checked(record, file, async () => {
          if (!(await readFile(join(snapshot, file), 'utf8')).trim())
            throw new Error(`Expected non-empty material: ${file}`);
        });
      }
    } else {
      if (!result.workspaces.length)
        throw new Error(`No declared model workspaces for ${name}`);
      failureStatus = 'install_failed';
      const prefix = join(temp, 'cli');
      const pkg = join(prefix, 'node_modules', cliName);
      const entry = join(pkg, 'dist/cli.js');
      const env = commandEnvironment();
      const runOptions = { ...options, cwd: temp, env };
      const run = (record, args, settings) => {
        const nodeArgs = [entry, ...args];
        return command(
          record,
          [process.execPath, ...nodeArgs],
          () => execute(process.execPath, nodeArgs, runOptions),
          settings,
        );
      };
      await checked(result.checks.install, 'Install pinned CLI', async () => {
        cli.expectedVersion = await cliVersion();
        releaseTag(cli.expectedVersion);
        const spec = `${cliName}@${cli.expectedVersion}`;
        const install = ({ registry, env, npmArgs }) => {
          const args = [
            'install',
            '--prefix',
            prefix,
            '--no-save',
            '--no-package-lock',
            '--no-audit',
            '--no-fund',
            '--include=optional',
            '--ignore-scripts',
            '--registry',
            registry,
            ...npmArgs,
            spec,
          ];
          return command(result.checks.install, ['npm', ...args], () =>
            npm(args, { ...runOptions, env, timeout: 300_000 }),
          );
        };
        if (candidate) {
          const { withCandidateRegistry } = await import(
            '../cli-release/registry.mjs'
          );
          await withCandidateRegistry(candidate, install);
        } else {
          const userConfig = join(temp, 'npmrc');
          const globalConfig = join(temp, 'global-npmrc');
          await Promise.all([
            writeFile(userConfig, ''),
            writeFile(globalConfig, ''),
          ]);
          await install({
            registry: publicRegistry,
            env,
            npmArgs: [
              '--userconfig',
              userConfig,
              '--globalconfig',
              globalConfig,
              '--cache',
              join(temp, 'npm-cache'),
            ],
          });
        }
      });
      await checked(
        result.checks.version,
        'Installed CLI version',
        async () => {
          const { stdout } = await run(result.checks.version, ['--version']);
          const actual = stdout.trim();
          cli.actualVersion = actual.startsWith('evidence/')
            ? actual.slice(9)
            : actual;
          if (actual !== `evidence/${cli.expectedVersion}`)
            throw new Error(
              `Expected evidence/${cli.expectedVersion}, got ${actual || '<empty>'}`,
            );
        },
      );
      await checked(
        result.checks.native,
        'Installed native oasdiff',
        async () => {
          const name = platformPackage(`${process.platform}-${process.arch}`);
          const manifest = await realpath(
            createRequire(entry).resolve(`${name}/package.json`),
          );
          if (!inside(await realpath(prefix), manifest))
            throw new Error(
              `Native package resolved outside install prefix: ${manifest}`,
            );
          const installed = await readJson(manifest);
          if (
            installed.name !== name ||
            installed.version !== cli.expectedVersion
          )
            throw new Error(
              `Expected ${name}@${cli.expectedVersion}, got ${installed.name}@${installed.version}`,
            );
          const binary = join(
            dirname(manifest),
            'bin',
            process.platform === 'win32' ? 'oasdiff.exe' : 'oasdiff',
          );
          const { stdout } = await command(
            result.checks.native,
            [binary, '--version'],
            () => execute(binary, ['--version'], runOptions),
          );
          if (stdout.trim() !== `oasdiff version ${oasdiffVersion}`)
            throw new Error(
              `Expected oasdiff version ${oasdiffVersion}, got ${stdout.trim() || '<empty>'}`,
            );
        },
      );
      if (candidate) {
        cli.buildId = await checked(
          result.checks.host,
          'Candidate build identity',
          async () => {
            const { verifyHostResources } = await import(
              '../cli-release/host-bundle.mjs'
            );
            return verifyHostResources(pkg);
          },
        );
      }
      cli.status = 'passed';
      failureStatus = 'model_failed';

      for (const [index, workspace] of result.workspaces.entries()) {
        const { checks, path } = workspace;
        const pathToModel = resolve(snapshot, path);
        if (!inside(snapshot, pathToModel))
          throw new Error(`Workspace ${path} escapes the example snapshot`);
        const executeAt = (record, ...args) =>
          run(record, [...args, '--workspace', pathToModel]);
        const model = await checked(
          checks.input,
          `${path}: model and domain conventions`,
          async () => {
            const manifest = await readJson(
              join(pathToModel, '.evidence/model/model.json'),
            );
            if (
              manifest?.type !== 'fm_model' ||
              typeof manifest.id !== 'string' ||
              !manifest.id ||
              !Array.isArray(manifest.entryContextRefs) ||
              !manifest.entryContextRefs.length ||
              !manifest.entryContextRefs.every(
                (ref) => typeof ref === 'string' && ref.trim(),
              ) ||
              new Set(manifest.entryContextRefs).size !==
                manifest.entryContextRefs.length
            )
              throw new Error(
                'Expected a model manifest with non-empty entry contexts',
              );
            workspace.scopes = manifest.entryContextRefs;
            const domain = checkEntities(pathToModel);
            log.push(
              `${domain.entities} entities, ${domain.requests} fulfillment requests`,
            );
            if (domain.warnings.length)
              log.push(
                'WARNING: non-standard acronym casing',
                ...domain.warnings,
              );
            return manifest;
          },
        );
        await checked(checks.inspect, `${path}: source digest`, async () => {
          const { stdout } = await executeAt(
            checks.inspect,
            'inspect',
            '--digest',
            '--json',
          );
          const { sourceDigest } = JSON.parse(stdout);
          if (!isDigest(sourceDigest))
            throw new Error('Expected a source digest from evidence inspect');
          workspace.sourceDigest = sourceDigest;
        });
        await checked(checks.model, `${path}: scoped check`, async () => {
          const { stdout } = await executeAt(
            checks.model,
            'check',
            '--json',
            ...workspace.scopes.flatMap((ref) => ['--scope', ref]),
          );
          const report = JSON.parse(stdout);
          if (
            report?.valid !== true ||
            report.modelValidated !== true ||
            !Array.isArray(report.scopeRefs) ||
            !workspace.scopes.every((ref) => report.scopeRefs.includes(ref))
          )
            throw new Error(
              'Expected a valid model check for every entry context',
            );
        });
        const expectedFlows = declaration.workspaces[index].flows;
        if (!expectedFlows.length)
          throw new Error(`No declared story flows for ${path}`);
        for (const flow of expectedFlows) {
          const record = checks.flows[flow];
          await checked(record, `${path}: story ${flow}`, async () => {
            const { stdout } = await executeAt(
              record,
              'story',
              '--flow',
              flow,
              '--format',
              'json',
            );
            const reports = JSON.parse(stdout);
            if (
              !Array.isArray(reports) ||
              !reports.some(
                (story) => story.flowId === flow && story.scenes?.length,
              )
            )
              throw new Error(`Expected a non-empty story for ${flow}`);
            (workspace.flows ??= []).push(flow);
          });
        }
        await checked(
          checks.story,
          `${path}: published story bytes`,
          async () => {
            const { stdout } = await executeAt(
              checks.story,
              'story',
              '--format',
              'markdown',
            );
            const file = join(pathToModel, '.evidence/stories/story.md');
            const story = await readFile(file).catch((error) => {
              if (error.code === 'ENOENT')
                throw drift(`Missing published story: ${file}`);
              throw error;
            });
            if (!story.length || !Buffer.from(stdout).equals(story))
              throw drift(`Stale story report: ${file}`);
          },
        );
        await checked(
          checks.publication,
          `${path}: published contracts`,
          async () => {
            const published = await checkPublication(
              pathToModel,
              model.id,
              declaration.requireReads,
            );
            log.push(
              `${published.flows} acceptance flows, ${published.reads} domain reads, ${published.brunoRequests} Bruno requests`,
            );
          },
        );
        await checked(
          checks.export,
          `${path}: export verification`,
          async () => {
            try {
              await executeAt(checks.export, 'export', '--verify');
            } catch (error) {
              if (
                error.code === 1 &&
                /^(?:MODIFIED|MISSING|ADDED|REMOVED|STALE|DELETED|OPENAPI_BASELINE_MODIFIED|WORKFLOW_NOT_MANAGED):/m.test(
                  error.stderr,
                )
              )
                throw drift(error.message);
              throw error;
            }
          },
        );
      }
      if (declaration.diff) {
        const record = result.checks.diff;
        await checked(record, 'Order evolution contract diff', async () => {
          const { stdout } = await run(
            record,
            [
              'diff',
              ...result.workspaces.map(({ path }) => join(snapshot, path)),
              '--format',
              'json',
            ],
            { allowBreaking: true },
          );
          const diff = JSON.parse(stdout);
          if (
            !Array.isArray(diff?.changes) ||
            typeof diff.changelog !== 'string' ||
            !isRecord(diff.details) ||
            typeof diff.hasBreakingChanges !== 'boolean' ||
            record.exitCode !== Number(diff.hasBreakingChanges)
          )
            throw new Error(
              'Expected a completed order evolution compatibility report',
            );
          record.hasBreakingChanges = diff.hasBreakingChanges;
          record.changes = diff.changes.length;
        });
      }
    }
    result.status = 'passed';
  } catch (error) {
    result.status = error.status ?? failureStatus;
    result.error = error.message;
    if (result.status === 'install_failed') cli.status = 'install_failed';
    log.push(`${result.status}: ${error.message}`);
  } finally {
    try {
      if (temp) await rm(temp, { recursive: true, force: true, maxRetries: 5 });
    } finally {
      await mkdir(output, { recursive: true });
      await Promise.all([
        writeFile(
          join(output, 'result.json'),
          `${JSON.stringify(result, null, 2)}\n`,
        ),
        writeFile(join(output, 'verify.log'), `${log.join('\n')}\n`),
      ]);
    }
  }
  console.log(
    `${name}: ${result.status}${result.error ? `\n${result.error}` : ''}`,
  );
  if (result.status !== 'passed') process.exitCode = 1;
}

try {
  const { values } = parseArgs({
    options: {
      matrix: { type: 'string' },
      example: { type: 'string' },
      output: { type: 'string' },
      candidate: { type: 'string' },
    },
  });
  if (
    values.matrix &&
    values.example === undefined &&
    values.output === undefined &&
    values.candidate === undefined
  ) {
    const include = inventory().filter(
      ({ name }) => values.matrix === 'all' || values.matrix === name,
    );
    if (!include.length) throw new Error(`Unknown example: ${values.matrix}`);
    console.log(JSON.stringify({ include }));
  } else if (
    values.matrix === undefined &&
    values.example &&
    values.output &&
    values.candidate !== ''
  ) {
    await verifyExample(
      values.example,
      resolve(values.output),
      values.candidate && resolve(values.candidate),
    );
  } else {
    throw new Error(
      'Usage: node tools/examples/verify.mjs --matrix <name|all> | --example <name> --output <directory> [--candidate <tarballs>]',
    );
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
