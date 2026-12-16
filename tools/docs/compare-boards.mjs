// node tools/docs/compare-boards.mjs <default-dir> <candidate-dir> <candidate-DESIGN.md>
// Each capture contains the relocated pair, shots/<board>.png and measure.log
// from the editor. A successful comparison does not certify a save/reopen.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { designContract } from './design-tokens.mjs';

const [baseline, candidate, source] = process.argv.slice(2);
const read = (dir, file) => readFileSync(join(dir, file));
const { spec } = designContract(readFileSync(source, 'utf8'));
const { boardIds, standardRadius, storyShadow } = JSON.parse(
  readFileSync(new URL('desktop-baseline.json', import.meta.url)),
);
function capture(dir) {
  const records = read(dir, 'measure.log')
    .toString()
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line));
  assert.deepEqual(records.map((r) => r.id).sort(), boardIds, dir);
  for (const record of records)
    assert.deepEqual(
      record.issues,
      [],
      `${dir}/${record.id}: clipping or layout problem`,
    );
  return new Map(records.map((r) => [r.id, r]));
}
const before = capture(baseline);
const after = capture(candidate);
assert.deepEqual(
  read(candidate, 'workbench.pen'),
  read(baseline, 'workbench.pen'),
);
const restored = read(candidate, 'ui.lib.pen').equals(
  read(baseline, 'ui.lib.pen'),
);
for (const [id, record] of before) {
  const actual = after.get(id);
  const metrics = record.metrics.map(([path, role, , radius]) => {
    const height = spec.metrics[role];
    assert.ok(Number.isFinite(height), `${id}/${path}: unknown ${role}`);
    return [
      path,
      role,
      height,
      standardRadius.includes(`${id}/${path}`) ? spec.radii.sm : radius,
    ];
  });
  assert.deepEqual(
    actual.metrics,
    metrics,
    `${id}: control paths, roles, heights or radii changed`,
  );
  assert.deepEqual(
    actual.shadows,
    record.shadows.map(([path, blur]) => [
      path,
      storyShadow.includes(`${id}/${path}`)
        ? spec.metrics['story-shadow-blur']
        : blur,
    ]),
    `${id}: shadow mismatch`,
  );
  const image = `shots/${id}.png`;
  const unchanged = read(baseline, image).equals(read(candidate, image));
  if (restored) assert.ok(unchanged, `${id}: restored screenshot differs`);
  console.log(JSON.stringify({ boardId: id, ...actual, unchanged }));
}
