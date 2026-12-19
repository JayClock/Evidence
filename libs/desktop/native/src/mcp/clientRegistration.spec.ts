import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  evidenceMcpServerEntry,
  restoreEvidenceMcpRegistration,
  mcpClientConfigs,
  synchronizeEvidenceMcpRegistration,
} from './clientRegistration.js';

const endpoint = 'http://127.0.0.1:32123/mcp';
const options = {
  endpoint,
  token: 'token',
  executablePath: '/bin/evidence',
  cliEntry: '/app/cli.js',
  legacyEntry: '/app/headless.js',
  get backupDirectory() {
    return path.join(root, 'private');
  },
  authorize: async () => true,
};
let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'evidence-mcp-registration-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

it('uses Streamable HTTP for Cursor and the stdio adapter for Claude Desktop', () => {
  expect(
    mcpClientConfigs({ platform: 'darwin', home: '/Users/a' }),
  ).toMatchObject([
    {
      client: 'Cursor',
      transport: 'http',
      configPath: '/Users/a/.cursor/mcp.json',
    },
    { client: 'Claude Desktop', transport: 'stdio' },
  ]);
  expect(
    mcpClientConfigs({
      platform: 'win32',
      home: 'C:\\Users\\a',
      appData: 'C:\\Users\\a\\AppData\\Roaming',
    }),
  ).toHaveLength(2);
  expect(mcpClientConfigs({ platform: 'linux', home: '/home/a' })).toHaveLength(
    1,
  );
  expect(evidenceMcpServerEntry({ ...options, transport: 'stdio' })).toEqual({
    command: '/bin/evidence',
    args: ['/app/cli.js', 'mcp', '--stdio', '--bridge'],
    env: {
      ELECTRON_RUN_AS_NODE: '1',
      EVIDENCE_MCP_HTTP_URL: endpoint,
      EVIDENCE_MCP_BEARER_TOKEN: 'token',
    },
  });
});

it('rotates credentials in a private config while preserving other servers and settings', async () => {
  const configPath = path.join(root, 'mcp.json');
  const register = (token: string) =>
    synchronizeEvidenceMcpRegistration({
      ...options,
      token: token.padEnd(43, 'x'),
      configs: [{ client: 'Cursor', configPath, transport: 'http' }],
    });
  await writeFile(
    configPath,
    JSON.stringify({
      theme: 'dark',
      mcpServers: { other: { command: 'other' } },
    }),
  );
  expect((await register('old')).updated).toEqual(['Cursor']);
  expect((await register('new')).updated).toEqual(['Cursor']);
  expect(JSON.parse(await readFile(configPath, 'utf8'))).toEqual({
    theme: 'dark',
    mcpServers: {
      other: { command: 'other' },
      'evidence-desktop': {
        url: endpoint,
        headers: { Authorization: 'Bearer ' + 'new'.padEnd(43, 'x') },
      },
    },
  });
  if (process.platform !== 'win32')
    expect((await stat(configPath)).mode & 0o777).toBe(0o600);
});

it('skips uninstalled clients and preserves malformed configs', async () => {
  const configPath = path.join(root, 'mcp.json');
  await writeFile(configPath, '{ invalid');
  const result = await synchronizeEvidenceMcpRegistration({
    ...options,
    configs: [
      { client: 'Cursor', configPath, transport: 'http' },
      {
        client: 'Claude Desktop',
        configPath: path.join(root, 'absent', 'config.json'),
        transport: 'stdio',
      },
    ],
  });
  expect(result.updated).toEqual([]);
  expect(result.skipped).toEqual(['Claude Desktop']);
  expect(result.failed).toEqual([
    { client: 'Cursor', error: 'Invalid MCP config JSON.' },
  ]);
  expect(await readFile(configPath, 'utf8')).toBe('{ invalid');
});

it('previews a managed legacy proxy without secrets and restores only the matching entry', async () => {
  const token = 'A'.repeat(43),
    file = path.join(root, 'claude.json');
  const client = {
    client: 'Claude Desktop',
    transport: 'stdio' as const,
    configPath: file,
  };
  const legacy = {
    ...evidenceMcpServerEntry({ ...options, transport: 'stdio', token }),
    args: [options.legacyEntry, '--mcp-stdio'],
  };
  const original = JSON.stringify({
    mcpServers: { 'evidence-desktop': legacy },
  });
  await writeFile(file, original);
  const input = { ...options, configs: [client], token: 'B'.repeat(43) };
  const denied = await synchronizeEvidenceMcpRegistration({
    ...input,
    authorize: async (preview) => {
      expect(preview.action).toBe('upgrade');
      expect(JSON.stringify(preview)).not.toContain(token);
      return false;
    },
  });
  expect(denied.skipped).toEqual([client.client]);
  expect(await readFile(file, 'utf8')).toEqual(original);
  expect((await synchronizeEvidenceMcpRegistration(input)).updated).toEqual([
    client.client,
  ]);
  const saved = JSON.parse(await readFile(file, 'utf8'));
  expect(saved.mcpServers['evidence-desktop'].args).toEqual([
    options.cliEntry,
    'mcp',
    '--stdio',
    '--bridge',
  ]);
  await writeFile(file, JSON.stringify({ ...saved, theme: 'changed' }));
  expect(await restoreEvidenceMcpRegistration(client, input)).toBe(true);
  expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({
    theme: 'changed',
    mcpServers: { 'evidence-desktop': legacy },
  });
  await expect(restoreEvidenceMcpRegistration(client, input)).rejects.toThrow(
    '无匹配备份',
  );
});

it('refuses custom scripts, stale approvals and edits to a registered server', async () => {
  const file = path.join(root, 'cursor.json');
  const client = {
    client: 'Cursor',
    transport: 'http' as const,
    configPath: file,
  };
  const input = { ...options, configs: [client], token: 'A'.repeat(43) };
  const custom = JSON.stringify({
    mcpServers: { 'evidence-desktop': { command: 'my-custom-script' } },
  });
  await writeFile(file, custom);
  expect((await synchronizeEvidenceMcpRegistration(input)).failed).toHaveLength(
    1,
  );
  expect(await readFile(file, 'utf8')).toBe(custom);
  await writeFile(file, '{}');
  const conflict = await synchronizeEvidenceMcpRegistration({
    ...input,
    authorize: async () => {
      await writeFile(file, custom);
      return true;
    },
  });
  expect(conflict.failed[0]?.error).toContain('修改');
  expect(await readFile(file, 'utf8')).toBe(custom);
  await writeFile(file, '{}');
  expect(
    (await synchronizeEvidenceMcpRegistration(input)).updated,
  ).toHaveLength(1);
  await writeFile(file, custom);
  await expect(restoreEvidenceMcpRegistration(client, input)).rejects.toThrow();
  expect(await readFile(file, 'utf8')).toBe(custom);
});
