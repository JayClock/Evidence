import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

export function processRows(output) {
  const rows = output
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/).map(Number));
  for (const row of rows)
    assert(
      row.length === 3 && row.every((n) => Number.isSafeInteger(n) && n >= 0),
      'Invalid process sample',
    );
  return rows;
}

function processCommand() {
  // Win32_Process.WorkingSetSize is in bytes. Keep the same KiB unit as ps.
  const win = process.platform === 'win32';
  return [
    win ? 'powershell.exe' : 'ps',
    win
      ? [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          "$ErrorActionPreference='Stop'; Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,WorkingSetSize | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId,$_.ParentProcessId,([math]::Floor($_.WorkingSetSize / 1KB)) }",
        ]
      : ['-axo', 'pid=,ppid=,rss='],
    { encoding: 'utf8', timeout: 15000, windowsHide: true },
  ];
}
export function processes() {
  return processRows(execFileSync(...processCommand()));
}
export async function sampleChildren(pid) {
  const { stdout } = await promisify(execFile)(...processCommand());
  return children(pid, processRows(stdout));
}
export function children(pid, tree = processes()) {
  const ids = new Set([pid]);
  assert(
    tree.some(([id]) => id === pid),
    'Missing desktop process',
  );
  let prior;
  do {
    prior = ids.size;
    for (const [child, parent] of tree) if (ids.has(parent)) ids.add(child);
  } while (prior !== ids.size);
  return {
    processCount: ids.size,
    rssKiB: tree
      .filter(([child]) => ids.has(child))
      .reduce((sum, row) => sum + row[2], 0),
    pids: ids,
  };
}
export function summary(samples) {
  const keys = new Set(samples.flatMap(Object.keys));
  return Object.fromEntries(
    [...keys].map((key) => {
      const values = samples
        .map((s) => s[key])
        .filter((n) => n !== undefined)
        .sort((a, b) => a - b);
      assert(
        values.every((n) => Number.isFinite(n) && n >= 0),
        'Invalid metric: ' + key,
      );
      const p = (q) => values[Math.ceil(values.length * q) - 1];
      return [
        key,
        { count: values.length, p50: p(0.5), p95: p(0.95), peak: p(1) },
      ];
    }),
  );
}
