import { execFile, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { it, expect } from 'vitest';
import { startOfflineModel } from './fixtures/offlineModel.js';

const cli = resolve(import.meta.dirname, '../dist/cli.js');
const execute = promisify(execFile);
const env = {
  ...process.env,
  EVIDENCE_MCP_BEARER_TOKEN: undefined,
  EVIDENCE_MCP_HTTP_URL: undefined,
  FORCE_COLOR: undefined,
};
const run = (args: string[], input = '') =>
  spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    input,
    maxBuffer: 8 * 1024 * 1024,
    timeout: 12000,
    env,
  });
it('requires explicit MCP mode and never falls back to a writer', () => {
  expect(run(['mcp', '--stdio']).status).toBe(1);
  expect(run(['mcp', '--stdio', '--bridge']).status).toBe(1);
}, 45000);
it('lists real MCP tools and closes stdio before a CLI turn opens the same project', async () => {
  const root = mkdtempSync(resolve(tmpdir(), 'p6 standalone-'));
  const model = await startOfflineModel(root);
  try {
    const ws = ['--workspace', root];
    expect(run(['init', ...ws, '--no-github', '--name', 'Test']).status).toBe(
      0,
    );
    const mcp = run(
      ['mcp', '--stdio', ...ws],
      [
        {
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'test', version: '1' },
          },
        },
        { id: 2, method: 'tools/list', params: {} },
      ]
        .map((req) => JSON.stringify({ jsonrpc: '2.0', ...req }))
        .join('\n') + '\n',
    );
    expect(mcp.status, mcp.stderr).toBe(0);
    expect(mcp.stdout).toContain('run_sensors');
    const result = await execute(
      process.execPath,
      [cli, 'agent', 'exec', '--prompt', 'rename twice', ...ws],
      { env: { ...env, ...model.env }, timeout: 12000 },
    );
    expect(result.stdout.trim()).toBe('本机离线测试');
    expect(JSON.parse(run(['inspect', '--json', ...ws]).stdout)).toMatchObject({
      modelName: 'Second',
    });
  } finally {
    await model.close();
    rmSync(root, { recursive: true, force: true });
  }
}, 45000);
