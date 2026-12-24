import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { screening } from '../screening.mjs';

async function sample(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'screening-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  async function add(run, scene) {
    const publish = path.join(root, run, 'publish');
    await mkdir(publish, { recursive: true });
    const assets = {};
    for (const ext of ['mp4', 'jpg', 'zh-CN.vtt', 'en.vtt']) {
      const name = scene + '.' + ext;
      const bytes = Buffer.from('fixture ' + name);
      await writeFile(path.join(publish, name), bytes);
      assets[name] = {
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      };
    }
    await writeFile(path.join(publish, 'private.log'), 'sensitive details');
    const report = path.join(root, run, 'review.json');
    const review = {
      run,
      scene,
      seconds: 90,
      assets,
      internal: 'sensitive details',
    };
    const save = () => writeFile(report, JSON.stringify(review));
    await save();
    return { publish, review, save };
  }
  const first = await add('a1', 'freight');
  return { root, first, add };
}

test('screen only verified files and keep missing chapters out of the player', async (t) => {
  const { root, first, add } = await sample(t);
  await add('b2', 'royalty');
  await add('c3', 'enterprise-whatif');
  const dest = await screening(['a1', 'b2', 'c3'], root);
  assert.equal((await readdir(dest)).length, 14);
  for (const lang of ['index', 'en']) {
    const html = await readFile(path.join(dest, lang + '.html'), 'utf8');
    assert.match(html, lang === 'index' ? /缺片/ : /Missing/);
    assert.match(
      html,
      lang === 'index' ? /验证签收后的结算/ : /settlement after signoff/,
    );
    assert.match(
      html,
      lang === 'index' ? /无法同时付清/ : /not enough cash to pay both/,
    );
    assert.match(html, /enterprise-whatif\.mp4/);
    assert.doesNotMatch(html, /<b>0\d\d<\/b>/);
    assert.doesNotMatch(html, /sensitive details|overview\.mp4|private\.log/);
    assert.equal(html.match(/data:text\/vtt;base64,/g).length, 6);
    assert.ok(html.indexOf('royalty.mp4') < html.indexOf('freight.mp4'));
  }
  await screening(['a1'], root);
  assert.deepEqual(
    (await readdir(dest)).sort(),
    [...Object.keys(first.review.assets), 'en.html', 'index.html'].sort(),
  );
});

test('reject unverified inputs before replacing a prior screening', async (t) => {
  const { root, add } = await sample(t);
  const dir = await screening(['a1'], root);
  const before = await readFile(path.join(dir, 'index.html'));
  const { publish, review, save } = await add('b2', 'royalty');
  for (const runs of [[], ['../a1'], ['a1', 'a1']])
    await assert.rejects(screening(runs, root));
  for (const patch of [
    { scene: 'overview' },
    { run: 'a1' },
    { assets: { ...review.assets, 'private.log': {} } },
  ]) {
    const old = { ...review };
    Object.assign(review, patch);
    await save();
    await assert.rejects(screening(['b2'], root));
    Object.assign(review, old);
  }
  await save();
  const file = path.join(publish, 'royalty.en.vtt');
  const bytes = await readFile(file);
  bytes[0] ^= 1;
  await writeFile(file, bytes);
  await assert.rejects(screening(['a1', 'b2'], root), /Digest mismatch/);
  assert.deepEqual(await readFile(path.join(dir, 'index.html')), before);
  assert.equal((await readdir(dir)).length, 6);
});

test(
  'refuse symlinks in published assets and at the destination',
  { skip: process.platform === 'win32' },
  async (t) => {
    const { root, first } = await sample(t);
    const file = path.join(first.publish, 'freight.mp4');
    await rm(file);
    await symlink('private.log', file);
    await assert.rejects(screening(['a1'], root), /Invalid asset/);
    await rm(path.join(root, 'screening'), { recursive: true });
    await symlink(first.publish, path.join(root, 'screening'));
    await assert.rejects(screening(['a1'], root), /directory/);
  },
);
