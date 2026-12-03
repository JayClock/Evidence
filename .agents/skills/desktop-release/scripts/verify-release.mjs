import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import {
  checkAssetSet,
  releaseDir,
  targets,
  verifyLocal,
} from '../../../../apps/desktop/scripts/release-assets.mjs';

const { values } = parseArgs({
  options: {
    tag: { type: 'string' },
    target: { type: 'string', default: `${process.platform}-${process.arch}` },
    watch: { type: 'boolean' },
  },
});
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim();
if (!values.tag) {
  assert(!values.watch, '--watch requires --tag');
  const dir = path.join(releaseDir, values.target);
  console.log(dir, '\n' + (await verifyLocal(dir, values.target)));
} else {
  const tag = values.tag;
  assert(/^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(tag));
  if (values.watch) {
    const sha = execFileSync('git', ['rev-parse', `${tag}^{commit}`], {
      encoding: 'utf8',
    }).trim();
    const deadline = Date.now() + 180000;
    let runId;
    while (!runId && Date.now() < deadline) {
      const runs = JSON.parse(
        gh(
          'run',
          'list',
          '--workflow',
          'release-desktop.yml',
          '--commit',
          sha,
          '--event',
          'push',
          '--json',
          'databaseId,headBranch',
        ),
      );
      runId = runs.find((item) => item.headBranch === tag)?.databaseId;
      if (!runId) await delay(5000);
    }
    assert(runId, `No tag workflow appeared for ${tag}`);
    execFileSync(
      'gh',
      ['run', 'watch', String(runId), '--exit-status', '--interval', '15'],
      { stdio: 'inherit' },
    );
  }
  const dir = await mkdtemp(path.join(tmpdir(), 'desktop-checksums-'));
  try {
    const release = JSON.parse(
      gh('release', 'view', tag, '--json', 'databaseId,isDraft,url'),
    );
    const assets = JSON.parse(
      gh(
        'api',
        `repos/{owner}/{repo}/releases/${release.databaseId}/assets?per_page=100`,
      ),
    );
    gh('release', 'download', tag, '-p', 'SHA256SUMS.txt', '-D', dir);
    const checksums = await readFile(path.join(dir, 'SHA256SUMS.txt'), 'utf8');
    const expected = new Map([
      ['SHA256SUMS.txt', createHash('sha256').update(checksums).digest('hex')],
    ]);
    for (const line of checksums.trimEnd().split(/\r?\n/)) {
      const match = /^([0-9a-f]{64})  ([\w.+-]+)$/.exec(line);
      assert(match && !expected.has(match[2]), `Invalid checksum row: ${line}`);
      expected.set(match[2], match[1]);
    }
    for (const target of targets) {
      const [platform, arch] = target.split('-');
      const names = [...expected.keys()].filter((name) => {
        if (platform === 'darwin')
          return name.includes(arch) && /\.(dmg|zip)$/.test(name);
        if (platform === 'win32')
          return name === 'RELEASES' || /\.(exe|nupkg)$/.test(name);
        return /\.(deb|rpm)$/.test(name);
      });
      checkAssetSet(target, names);
    }
    assert.equal(expected.size, 10);
    assert.equal(assets.length, expected.size);
    for (const asset of assets)
      assert.equal(
        asset.digest,
        `sha256:${expected.get(asset.name)}`,
        `Digest mismatch for ${asset.name}`,
      );
    console.log(
      release.url,
      release.isDraft ? '(draft)' : '(published)',
      '\n' + checksums,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
