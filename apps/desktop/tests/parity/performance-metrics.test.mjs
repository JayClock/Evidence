import assert from 'node:assert/strict';
import test from 'node:test';
import {
  children,
  processes,
  sampleChildren,
  processRows,
  summary,
} from './performance-metrics.mjs';

test('includes grandchildren regardless of row order, excluding unrelated processes', async () => {
  const rows = processRows(
    '   33 22 100\r\n77 11 200\r\n  11   1 10\r\n22 11 50\r\n1 0 4000\r\n',
  );
  const memory = children(11, rows);
  assert.equal(memory.processCount, 4);
  assert.equal(memory.rssKiB, 360);
  assert.throws(() => children(404, rows), /Missing desktop/);
  assert.throws(
    () => processRows('bad process sample'),
    /Invalid process sample/,
  );
  assert.ok(children(process.pid, processes()).rssKiB > 0);
  assert.ok((await sampleChildren(process.pid)).rssKiB > 0);
});
test('keeps first launch separate from close-to-next-window timing', () => {
  const data = Array.from({ length: 20 }, (_, i) => ({
    open: i + 1,
    ...(i && { reopen: i }),
  }));
  assert.deepEqual(summary(data), {
    open: { count: 20, p50: 10, p95: 19, peak: 20 },
    reopen: { count: 19, p50: 10, p95: 19, peak: 19 },
  });
});
