import { execFile } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

const { values } = parseArgs({ options: { example: { type: 'string' } } });
const cwd = fileURLToPath(new URL('..', import.meta.url));
const examples = (await readdir(join(cwd, 'examples'), { withFileTypes: true }))
  .filter(
    (entry) =>
      entry.isDirectory() &&
      (values.example === undefined || entry.name === values.example),
  )
  .map((entry) => entry.name)
  .sort();
if (!examples.length)
  throw new Error(`Unknown fulfillment example: ${values.example}`);
const execute = promisify(execFile);
const run = (...args) =>
  execute(process.execPath, ['apps/cli/dist/cli.js', ...args], {
    cwd,
    maxBuffer: 8 * 1024 * 1024,
  });

async function verify(example) {
  const root = join('examples', example);
  const manifest = JSON.parse(
    await readFile(join(cwd, root, '.evidence/model/model.json'), 'utf8'),
  );
  if (!manifest.entryContextRefs?.length)
    throw new Error(`${root}: missing entry contexts`);
  const readme = await readFile(join(cwd, root, 'README.md'), 'utf8');
  const commands = readme
    .split(/\r?\n/)
    .filter((line) => line.startsWith('pnpm evidence '));
  const workspaceArgs = ['--workspace', root];
  const checkArgs = [
    'check',
    ...workspaceArgs,
    ...manifest.entryContextRefs.flatMap((scope) => ['--scope', scope]),
  ];
  const exportArgs = ['export', ...workspaceArgs, '--verify'];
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
  const check = await run(...checkArgs);
  await run(...storyArgs);
  const story = await run('story', ...workspaceArgs, '--format', 'markdown');
  const storyFile = join(root, '.evidence/stories/story.md');
  if (story.stdout !== (await readFile(join(cwd, storyFile), 'utf8')))
    throw new Error(
      `Stale story report: ${storyFile}. Refresh with evidence story --workspace ${root} --export`,
    );
  const sync = await run(...exportArgs);
  return `${check.stdout}${check.stderr}${sync.stdout}${sync.stderr}`;
}

let next = 0;
const reports = [];
await Promise.all(
  Array.from({ length: Math.min(4, examples.length) }, async () => {
    while (next < examples.length) {
      const index = next++;
      try {
        reports[index] = { output: await verify(examples[index]) };
      } catch (error) {
        reports[index] = { error };
      }
    }
  }),
);
for (const [index, report] of reports.entries()) {
  if (report.error) {
    process.exitCode = 1;
    console.error(`${examples[index]}\n${report.error.message}`);
    if (report.error.stdout) process.stderr.write(report.error.stdout);
    if (
      report.error.stderr &&
      !report.error.message.includes(report.error.stderr)
    )
      process.stderr.write(report.error.stderr);
  } else process.stdout.write(report.output);
}
