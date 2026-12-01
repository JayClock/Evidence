import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const buyer = { name: 'Buyer', label: '买方' };

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'domain-naming-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'tools'));
  const check = join(root, 'tools/check-domain-naming.mjs');
  copyFileSync(new URL('./check-domain-naming.mjs', import.meta.url), check);

  const entity = (name, index) =>
    join(root, 'examples', name, '.evidence/model/entities', `${index}.json`);
  const write = (workspace, index, fields) => {
    writeFileSync(
      entity(workspace, index),
      JSON.stringify({
        ...fields,
        attributes: [{ name: 'context_id', label: '业务上下文' }],
      }),
    );
  };
  for (const [name, count] of [
    ['column-subscription', 20],
    ['commodity-rfp', 24],
    ['home-renovation', 15],
    ['sprint-delivery', 11],
    ['video-vip-membership', 29],
    ['freight-dispatch', 27],
    ['performance-agreement', 14],
  ]) {
    mkdirSync(join(entity(name, 0), '..'), { recursive: true });
    for (let i = 1; i <= count; i++) write(name, i, buyer);
  }
  const run = (...args) =>
    spawnSync(process.execPath, [check, ...args], {
      cwd: root,
      encoding: 'utf8',
    });
  return { entity, write, run };
}

test('checks all seven teaching workspaces and supports selecting a single workspace', (t) => {
  const { run } = fixture(t);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'PASS: 140 entities verified\n');
  assert.equal(result.stderr, '');
  const scoped = run('--workspace', 'examples/column-subscription');
  assert.equal(scoped.status, 0, scoped.stderr);
  assert.equal(scoped.stdout, 'PASS: 20 entities verified\n');
  assert.equal(run('--workspace', 'examples/missing-workspace').status, 1);
});

test('fails on format, forbidden terms, invalid JSON and missing entity files', (t) => {
  const { entity, write, run } = fixture(t);
  const name = 'commodity-rfp';
  write(name, 1, { label: 'buyer', name: '买方' });
  write(name, 2, { label: '买方角色', name: 'Buyer' });
  write(name, 3, { label: '合同', name: 'Contract cOnTeXt' });
  write(name, 4, { label: `${buyer.label}（${buyer.name}）` });
  writeFileSync(entity(name, 5), '{');
  rmSync(entity(name, 6));
  write(name, 7, {
    label: `${buyer.label} (${buyer.name})`,
    name: 'Buyer\nAgent',
  });
  write(name, 8, { label: ' 买方', name: 'Buyer ' });
  write(name, 9, { name: '123' });
  write(name, 10, { label: '付款申请', name: 'Payment\tRequest' });
  const { status, stdout, stderr } = run('--workspace', `examples/${name}`);
  assert.equal(status, 1);
  assert.equal(stdout, '');
  assert.match(stderr, /expected 24 entity files, found 23/);
  assert.match(stderr, /1\.json#label: expected .* "buyer"/);
  assert.match(stderr, /2\.json#label: forbidden metamodel term "角色"/);
  assert.match(stderr, /1\.json#name: expected .* "买方"/);
  assert.match(stderr, /3\.json#name: forbidden metamodel term "cOnTeXt"/);
  assert.match(stderr, /4\.json#label: expected /);
  assert.match(stderr, /4\.json#name: expected .* <missing>/);
  assert.match(stderr, /5\.json: could not read entity JSON/);
  for (const index of [7, 8, 9]) {
    for (const key of ['name', 'label'])
      assert.ok(stderr.includes(`${index}.json#${key}: expected`));
  }
  assert.match(stderr, /10\.json#name: expected /);
});

test('warns on non-standard acronym casing without blocking a valid name', (t) => {
  const { write, run } = fixture(t);
  write('commodity-rfp', 1, { label: '招标意向书', name: 'Promotion rfp' });
  const { status, stdout, stderr } = run(
    '--workspace',
    'examples/commodity-rfp',
  );
  assert.equal(status, 0);
  assert.equal(stdout, 'PASS: 24 entities verified\n');
  assert.match(stderr, /WARNING: non-standard acronym casing/);
  assert.match(stderr, /1\.json#name.*rfp → RFP/);
});
