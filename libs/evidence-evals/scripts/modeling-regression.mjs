import { execFileSync } from 'node:child_process';
import { runModelingRegression } from '../dist/localRegression/modelingRegression.js';
import manifest from '../package.json' with { type: 'json' };

try {
  const revision = execFileSync('git', ['describe', '--always', '--dirty'], {
    cwd: new URL('../../../', import.meta.url),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
  const report = await runModelingRegression();
  const build = { version: manifest.version, revision };
  process.stdout.write(JSON.stringify({ build, ...report }, null, 2) + '\n');
  if (!report.passed) process.exitCode = 1;
} catch {
  process.stderr.write('Local modeling regression could not complete.\n');
  process.exitCode = 1;
}
