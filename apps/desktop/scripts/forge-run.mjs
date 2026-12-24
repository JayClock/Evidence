import { execFileSync } from 'node:child_process';
import { rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import pkg from '../package.json' with { type: 'json' };

const desktop = fileURLToPath(new URL('../', import.meta.url));
const [command, ...args] = process.argv.slice(2);
if (!['package', 'make', 'publish'].includes(command))
  throw new Error(`Unknown command: ${command}`);
const { values } = parseArgs({
  args: args.map((arg) => (arg === '--dryRun=true' ? '--dry-run' : arg)),
  options: {
    arch: { type: 'string', default: process.arch },
    platform: { type: 'string', default: process.platform },
    'skip-package': { type: 'boolean' },
    unsigned: { type: 'boolean' },
    'dry-run': { type: 'boolean', default: process.env.NX_DRY_RUN === 'true' },
  },
});
const { platform, arch } = values;
if ((platform === 'darwin' || platform === 'mas') && arch !== 'arm64')
  throw new Error('Evidence for macOS requires Apple Silicon (arm64)');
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
if (command === 'publish' && values['dry-run']) flags.push('--dry-run');
execFileSync(process.execPath, [forge, ...flags], {
  cwd: desktop,
  stdio: 'inherit',
  env: {
    ...process.env,
    FORGE_VERIFY_BUILD: values.unsigned ? '1' : '0',
    ...(values.unsigned && {
      APPLE_SIGNING_IDENTITY: '',
      WINDOWS_CERT_FILE: '',
    }),
  },
});
if (command === 'package' && values.unsigned) {
  // A Forge process can exit before finalizing its output. Never cache an empty build.
  const output = path.join(
    desktop,
    'out/check',
    pkg.productName + '-' + platform + '-' + arch,
  );
  const resources =
    platform === 'darwin' || platform === 'mas'
      ? path.join(output, pkg.productName + '.app', 'Contents', 'Resources')
      : path.join(output, 'resources');
  for (const asset of ['app.asar', 'cli-host/dist/cli.js']) {
    const file = statSync(path.join(resources, asset));
    if (!file.isFile() || !file.size)
      throw Error('Invalid check build asset ' + asset);
  }
}
