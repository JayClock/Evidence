import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import {
  discoverExamples,
  ingestionPlayground,
  modelManifest,
  orderEvolution,
} from './example-workspaces.mjs';

const { values } = parseArgs({ options: { example: { type: 'string' } } });
const cwd = fileURLToPath(new URL('..', import.meta.url));
const { workspaces, workflowTopics } = discoverExamples(join(cwd, 'examples'));
const selected = values.example;
const matches = (path) =>
  selected === undefined ||
  selected === path ||
  path.startsWith(`${selected}/`);
const examplePath = (name) => posix.join('examples', name);
const execute = promisify(execFile);
const run = (...args) =>
  execute(process.execPath, ['apps/cli/dist/cli.js', ...args], {
    cwd,
    maxBuffer: 8 * 1024 * 1024,
  });

async function statIfPresent(path) {
  try {
    return await stat(join(cwd, path));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  }
}

async function readmeStoryArgs(root, workspaceArgs, checkArgs, exportArgs) {
  const readme = await readFile(join(cwd, root, 'README.md'), 'utf8');
  const commands = readme
    .split(/\r?\n/)
    .filter((line) => line.startsWith('pnpm evidence '));
  const storyCommand = commands.find((line) =>
    line.startsWith('pnpm evidence story '),
  );
  const flow = storyCommand?.match(/ --flow ([\w.-]+)$/)?.[1];
  const storyArgs = ['story', ...workspaceArgs, '--flow', flow];
  if (
    !flow ||
    ![checkArgs, storyArgs, exportArgs].every((args) =>
      commands.includes(`pnpm evidence ${args.join(' ')}`),
    )
  )
    throw new Error(
      `${root}/README.md: expected runnable scoped check, story --flow and export --verify examples`,
    );
  return storyArgs;
}

async function verifyWorkspace(example) {
  const root = examplePath(example);
  const manifest = JSON.parse(
    await readFile(join(cwd, root, modelManifest), 'utf8'),
  );
  if (!manifest.entryContextRefs?.length)
    throw new Error(`${root}: missing entry contexts`);
  const workspaceArgs = ['--workspace', root];
  const checkArgs = [
    'check',
    ...workspaceArgs,
    ...manifest.entryContextRefs.flatMap((scope) => ['--scope', scope]),
  ];
  const exportArgs = ['export', ...workspaceArgs, '--verify'];
  // Workflow revisions share a topic README; the runnable story command is
  // required only for the standalone business cases.
  const storyArgs = example.includes('/')
    ? undefined
    : await readmeStoryArgs(root, workspaceArgs, checkArgs, exportArgs);
  const check = await run(...checkArgs);
  if (storyArgs) await run(...storyArgs);
  const story = await run('story', ...workspaceArgs, '--format', 'markdown');
  const storyFile = join(root, '.evidence/stories/story.md');
  if (story.stdout !== (await readFile(join(cwd, storyFile), 'utf8')))
    throw new Error(
      `Stale story report: ${storyFile}. Refresh with evidence story --workspace ${root} --export`,
    );
  const sync = await run(...exportArgs);
  let output = `${check.stdout}${check.stderr}${sync.stdout}${sync.stderr}`;
  const resourceFile = join(
    root,
    '.evidence/delivery/implementation/domain-resources.json',
  );
  const resources = JSON.parse(await readFile(join(cwd, resourceFile), 'utf8'));
  if (
    resources?.kind !== 'ImplementationDomainResources' ||
    Object.keys(resources).length !== 3 ||
    !Object.hasOwn(resources, 'source') ||
    !Object.hasOwn(resources, 'data') ||
    !Array.isArray(resources.data?.reads)
  )
    throw new Error(
      `${resourceFile}: expected current ImplementationDomainResources with reads`,
    );
  const checks = [];
  if (
    resources.data.reads.length > 0 ||
    (
      await statIfPresent(`${root}/.evidence/model/domain-stories`)
    )?.isDirectory()
  ) {
    checks.push(['tools/examples/check-domain-stubs.mjs', example]);
  }
  const referenceSpec = `${root}/reference-server/server.spec.mjs`;
  if ((await statIfPresent(referenceSpec))?.isFile())
    checks.push([referenceSpec]);
  for (const args of checks) {
    const result = await execute(process.execPath, args, {
      cwd,
      maxBuffer: 16 * 1024 * 1024,
    });
    output += result.stdout + result.stderr;
  }
  return output;
}

async function verifyIngestion() {
  for (const file of [
    'contract-clauses.md',
    'service-blueprint.md',
    'raw-requirement.md',
    'SOURCES.md',
    'README.md',
  ]) {
    const path = posix.join(examplePath(ingestionPlayground), file);
    if (!(await readFile(join(cwd, path), 'utf8')).trim())
      throw new Error(`${path}: expected non-empty material`);
  }
  return `PASS: ${examplePath(ingestionPlayground)} materials verified\n`;
}

async function verifyEvolutionDiff() {
  const revisions = ['v1', 'v2'].map((name) => `${orderEvolution}/${name}`);
  for (const revision of revisions) {
    if (!workspaces.includes(revision))
      throw new Error(`${examplePath(revision)}: missing ${modelManifest}`);
  }
  try {
    await run('diff', ...revisions.map(examplePath), '--format', 'json');
  } catch (error) {
    // The CLI uses exit 1 both for a breaking result and for execution errors.
    // Only a completed compatibility report counts as a successful comparison.
    let report;
    try {
      report = JSON.parse(error.stdout);
    } catch {
      throw error;
    }
    if (error.code !== 1 || report?.hasBreakingChanges !== true) throw error;
  }
  return `PASS: ${examplePath(orderEvolution)} contract diff verified\n`;
}

const jobs = workspaces
  .filter(matches)
  .map((name) => ({ name, verify: () => verifyWorkspace(name) }));
if (
  workflowTopics.includes(ingestionPlayground) &&
  matches(ingestionPlayground)
)
  jobs.push({ name: ingestionPlayground, verify: verifyIngestion });
if (workflowTopics.includes(orderEvolution) && matches(orderEvolution))
  jobs.push({ name: orderEvolution, verify: verifyEvolutionDiff });
if (!jobs.length) throw new Error(`Unknown fulfillment example: ${selected}`);

let next = 0;
const reports = [];
await Promise.all(
  Array.from({ length: Math.min(4, jobs.length) }, async () => {
    while (next < jobs.length) {
      const index = next++;
      try {
        reports[index] = { output: await jobs[index].verify() };
      } catch (error) {
        reports[index] = { error };
      }
    }
  }),
);
for (const [index, report] of reports.entries()) {
  if (report.error) {
    process.exitCode = 1;
    console.error(`${jobs[index].name}\n${report.error.message}`);
    if (report.error.stdout) process.stderr.write(report.error.stdout);
    if (
      report.error.stderr &&
      !report.error.message.includes(report.error.stderr)
    )
      process.stderr.write(report.error.stderr);
  } else process.stdout.write(report.output);
}
