import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import {
  readRegularFile,
  writeFileAtomically,
} from '@evidence-poc/evidence-model-io';
import {
  MCP_HTTP_URL_ENV,
  MCP_BEARER_TOKEN_ENV,
} from '@evidence-poc/evidence-mcp';

export interface McpClientConfig {
  client: string;
  configPath: string;
  transport: 'http' | 'stdio';
}

/** Only touch clients whose config directory already exists. */
export const mcpClientConfigs = ({
  platform,
  home = homedir(),
  appData = process.env.APPDATA,
}: {
  platform: NodeJS.Platform;
  home?: string;
  appData?: string;
}): readonly McpClientConfig[] => {
  const configs: McpClientConfig[] = [
    {
      client: 'Cursor',
      transport: 'http',
      configPath: path.join(home, '.cursor', 'mcp.json'),
    },
  ];
  const claude =
    platform === 'darwin'
      ? path.join(home, 'Library', 'Application Support', 'Claude')
      : platform === 'win32' && appData
        ? path.join(appData, 'Claude')
        : undefined;
  if (claude)
    configs.push({
      client: 'Claude Desktop',
      transport: 'stdio',
      configPath: path.join(claude, 'claude_desktop_config.json'),
    });
  return configs;
};

interface McpConfigFile {
  mcpServers?: Record<string, unknown>;
  [key: string]: unknown;
}

const readConfig = (file: string): McpConfigFile => {
  const text = readRegularFile(file)?.toString('utf8').trim();
  if (!text) return {};
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new Error('Expected an MCP config object.');
  return parsed as McpConfigFile;
};

/** Direct HTTP for capable clients; stdio-only clients receive a thin proxy. */
export const evidenceMcpServerEntry = ({
  executablePath,
  headlessEntry,
  endpoint,
  token,
  transport,
}: {
  executablePath: string;
  headlessEntry: string;
  endpoint: string;
  token: string;
  transport: McpClientConfig['transport'];
}) =>
  transport === 'http'
    ? {
        url: endpoint,
        headers: { Authorization: `Bearer ${token}` },
      }
    : {
        command: executablePath,
        args: [headlessEntry, '--mcp-stdio'],
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          [MCP_HTTP_URL_ENV]: endpoint,
          [MCP_BEARER_TOKEN_ENV]: token,
        },
      };

export interface SynchronizeResult {
  updated: readonly string[];
  skipped: readonly string[];
  failed: readonly { client: string; error: string }[];
}

/** Rotate the per-launch credentials without replacing other servers or settings. */
export const synchronizeEvidenceMcpRegistration = async ({
  configs,
  ...connection
}: {
  endpoint: string;
  token: string;
  executablePath: string;
  headlessEntry: string;
  configs: readonly McpClientConfig[];
}): Promise<SynchronizeResult> => {
  const updated: string[] = [];
  const skipped: string[] = [];
  const failed: { client: string; error: string }[] = [];
  for (const { client, configPath, transport } of configs) {
    try {
      const directory = await stat(path.dirname(configPath)).catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code === 'ENOENT') return undefined;
          throw error;
        },
      );
      if (!directory?.isDirectory()) {
        skipped.push(client);
        continue;
      }
      const current = readConfig(configPath);
      const servers = current.mcpServers;
      if (
        servers !== undefined &&
        (!servers || typeof servers !== 'object' || Array.isArray(servers))
      )
        throw new Error('Expected an mcpServers object.');
      const next = {
        ...current,
        mcpServers: {
          ...servers,
          'evidence-desktop': evidenceMcpServerEntry({
            ...connection,
            transport,
          }),
        },
      };
      await writeFileAtomically(
        configPath,
        JSON.stringify(next, null, 2) + '\n',
        { mode: 0o600 },
      );
      updated.push(client);
    } catch (error) {
      // JSON parse errors can contain credential-bearing source text.
      failed.push({
        client,
        error:
          error instanceof SyntaxError
            ? 'Invalid MCP config JSON.'
            : error instanceof Error
              ? error.message
              : 'Unknown error.',
      });
    }
  }
  return { updated, skipped, failed };
};
