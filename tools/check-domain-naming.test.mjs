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
  copyFileSync(
    new URL('./example-workspaces.mjs', import.meta.url),
    join(root, 'tools/example-workspaces.mjs'),
  );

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
  const addWorkspace = (name, count) => {
    mkdirSync(join(entity(name, 0), '..'), { recursive: true });
    writeFileSync(join(entity(name, 0), '../../model.json'), '{}');
    for (let i = 1; i <= count; i++) write(name, i, buyer);
  };
  for (const [name, count] of [
    ['column-subscription', 64],
    ['commodity-rfp', 27],
    ['venue-booking-cancellation', 18],
    ['saas-usage-billing', 19],
    ['insurance-claim', 23],
    ['lab-testing-commission', 21],
    ['multi-channel-retail', 29],
    ['sprint-delivery', 12],
    ['video-vip-membership', 30],
    ['freight-dispatch', 32],
    ['home-renovation', 19],
    ['performance-agreement', 15],
    ['network', 24],
    ['outpatient-dispensing', 39],
    ['workflows/order-evolution/v1', 9],
    ['workflows/order-evolution/v2', 11],
  ])
    addWorkspace(name, count);
  mkdirSync(join(root, 'examples/workflows/ingestion-playground'), {
    recursive: true,
  });
  const run = (...args) =>
    spawnSync(process.execPath, [check, ...args], {
      cwd: root,
      encoding: 'utf8',
    });
  return { addWorkspace, entity, write, run };
}

test('checks all teaching workspaces and supports selecting a single workspace', (t) => {
  const { run } = fixture(t);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'PASS: 392 entities verified\n');
  assert.equal(result.stderr, '');
  const scoped = run('--workspace', 'examples/column-subscription');
  assert.equal(scoped.status, 0, scoped.stderr);
  assert.equal(scoped.stdout, 'PASS: 64 entities verified\n');
  const revision = run('--workspace', 'examples/workflows/order-evolution/v2');
  assert.equal(revision.status, 0, revision.stderr);
  assert.equal(revision.stdout, 'PASS: 11 entities verified\n');
  const material = run(
    '--workspace',
    'examples/workflows/ingestion-playground',
  );
  assert.equal(material.status, 0, material.stderr);
  assert.match(material.stdout, /has no model entities/);
  assert.equal(run('--workspace', 'examples/missing-workspace').status, 1);
});

test('checks a nested workspace by its full relative path, not its basename', (t) => {
  const { addWorkspace, write, run } = fixture(t);
  const name = 'workflows/order-evolution/commodity-rfp';
  addWorkspace(name, 27);
  write(name, 1, { label: '买方角色', name: 'Buyer' });
  for (const args of [[], ['--workspace', `examples/${name}`]]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.ok(
      result.stderr.includes(
        `examples/${name}: active workspace has no expected entity count`,
      ),
    );
    assert.match(result.stderr, /1\.json#label: forbidden metamodel term/);
  }
});

test('does not silently skip a workspace from the count map if its manifest is missing', (t) => {
  const { entity, run } = fixture(t);
  rmSync(join(entity('commodity-rfp', 0), '../../model.json'));
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /examples\/commodity-rfp: missing .*model\.json/);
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
  assert.match(stderr, /expected 27 entity files, found 26/);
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
  assert.equal(stdout, 'PASS: 27 entities verified\n');
  assert.match(stderr, /WARNING: non-standard acronym casing/);
  assert.match(stderr, /1\.json#name.*rfp → RFP/);
});
