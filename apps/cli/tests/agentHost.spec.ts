import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';
const cli = resolve(import.meta.dirname, '../dist/cli.js');
const run = (args: string[], input = '') =>
  spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    input,
    maxBuffer: 8 * 1024 * 1024,
    timeout: 12000,
    env: {
      ...process.env,
      EVIDENCE_ACP_EXECUTABLE: resolve(
        import.meta.dirname,
        'fixtures/offline.mjs',
      ),
      EVIDENCE_MCP_BEARER_TOKEN: undefined,
      EVIDENCE_MCP_HTTP_URL: undefined,
      FORCE_COLOR: undefined,
    },
  });
it('requires explicit MCP mode and never falls back to a writer', () => {
  expect(run(['mcp', '--stdio']).status).toBe(1);
  expect(run(['mcp', '--stdio', '--bridge']).status).toBe(1);
  expect(run(['acp']).status).toBe(1);
}, 45000);
it('lists real MCP tools and closes stdio before a CLI turn opens the same project', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'p6 standalone-'));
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
    if (process.platform !== 'win32') {
      const result = run(['agent', 'exec', '--prompt', 'rename twice', ...ws]);
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout.trim()).toBe('本机离线测试');
      expect(
        JSON.parse(run(['inspect', '--json', ...ws]).stdout),
      ).toMatchObject({
        modelName: 'Second',
      });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 45000);
