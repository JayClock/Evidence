import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const desktop = fileURLToPath(new URL('../', import.meta.url));
const [command, ...args] = process.argv.slice(2);
if (!['prepare-oasdiff', 'package', 'make', 'publish'].includes(command))
  throw new Error(`Unknown command: ${command}`);
const { values } = parseArgs({
  args: args.map((arg) => (arg === '--dryRun=true' ? '--dry-run' : arg)),
  options: {
    arch: { type: 'string', default: process.arch },
    platform: { type: 'string', default: process.platform },
    'skip-package': { type: 'boolean' },
    unsigned: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
  },
});
const { platform, arch } = values;
const staged = path.join(
  desktop,
  'resources',
  `${platform}-${arch}`,
  'oasdiff',
);
function run(script, args) {
  execFileSync(process.execPath, [script, ...args], {
    cwd: desktop,
    stdio: 'inherit',
    env: {
      ...process.env,
      FORGE_OASDIFF_DIR: staged,
      FORGE_VERIFY_BUILD: values.unsigned ? '1' : '0',
      ...(values.unsigned && {
        APPLE_SIGNING_IDENTITY: '',
        WINDOWS_CERT_FILE: '',
      }),
    },
  });
}
if (command === 'prepare-oasdiff') {
  run('../../tools/oasdiff/setup.mjs', [
    `--platform=${platform}`,
    `--arch=${arch}`,
    `--out-dir=${staged}`,
  ]);
} else {
  if (values.unsigned) {
    rmSync(path.join(desktop, 'out/check'), { recursive: true, force: true });
  }
  const forge = fileURLToPath(
    new URL(
      'dist/electron-forge.js',
      import.meta.resolve('@electron-forge/cli/package.json'),
    ),
  );
  const flags = [command, `--platform=${platform}`, `--arch=${arch}`];
  if (values['skip-package']) flags.push('--skip-package');
  if (
    command === 'publish' &&
    (values['dry-run'] || process.env.NX_DRY_RUN === 'true')
  )
    flags.push('--dry-run');
  run(forge, flags);
}
