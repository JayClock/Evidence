import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  evidenceMcpServerEntry,
  mcpClientConfigs,
  synchronizeEvidenceMcpRegistration,
} from './mcpRegistration.js';

const endpoint = 'http://127.0.0.1:32123/mcp';
const options = {
  endpoint,
  token: 'token',
  executablePath: '/bin/evidence',
  headlessEntry: '/app/headless.js',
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
    args: ['/app/headless.js', '--mcp-stdio'],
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
      token,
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
        headers: { Authorization: 'Bearer new' },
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
