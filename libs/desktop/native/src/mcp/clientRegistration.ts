import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { stat, lstat, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { readRegularFile, writeFileAtomically } from '@evidence/model-io';
import { MCP_HTTP_URL_ENV, MCP_BEARER_TOKEN_ENV } from '@evidence/mcp/bridge';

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

/** Direct HTTP for capable clients; stdio-only clients receive a thin proxy. */
export const evidenceMcpServerEntry = ({
  executablePath,
  cliEntry,
  endpoint,
  token,
  transport,
}: {
  executablePath: string;
  cliEntry: string;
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
        args: [cliEntry, 'mcp', '--stdio', '--bridge'],
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          [MCP_HTTP_URL_ENV]: endpoint,
          [MCP_BEARER_TOKEN_ENV]: token,
        },
      };

interface RegistrationOptions {
  endpoint: string;
  token: string;
  executablePath: string;
  cliEntry: string;
  legacyEntry: string;
  configs: readonly McpClientConfig[];
  backupDirectory: string;
  authorize: (preview: RegistrationPreview) => Promise<boolean>;
}
export interface RegistrationPreview extends McpClientConfig {
  action: 'create' | 'rotate' | 'upgrade' | 'restore';
  digest: string;
}
const key = 'evidence-desktop';
const digest = (bytes: string | Buffer) =>
  createHash('sha256').update(bytes).digest('hex');
function snapshot(file: string) {
  const bytes = readRegularFile(file);
  const text = bytes?.toString('utf8');
  const current: McpConfigFile = text === undefined ? {} : JSON.parse(text);
  if (!current || typeof current !== 'object' || Array.isArray(current))
    throw Error('Expected an MCP config object.');
  const servers = current.mcpServers ?? {};
  if (
    current.mcpServers === null ||
    typeof servers !== 'object' ||
    Array.isArray(servers)
  )
    throw Error('Expected an mcpServers object.');
  return {
    current,
    servers,
    entry: servers[key],
    digest: bytes ? digest(bytes) : 'absent',
  };
}
function identify(
  entry: unknown,
  transport: McpClientConfig['transport'],
  options: RegistrationOptions,
): RegistrationPreview['action'] {
  if (entry === undefined) return 'create';
  const config = entry as {
    url?: string;
    headers?: { Authorization?: string };
    env?: Record<string, string>;
  };
  const endpoint =
    transport === 'http' ? config?.url : config?.env?.[MCP_HTTP_URL_ENV];
  const auth = config?.headers?.Authorization;
  const token =
    transport === 'http'
      ? typeof auth === 'string'
        ? auth.slice(7)
        : undefined
      : config?.env?.[MCP_BEARER_TOKEN_ENV];
  if (
    typeof endpoint === 'string' &&
    /^http:[/][/]127[.]0[.]0[.]1:[0-9]{1,5}[/]mcp$/.test(endpoint) &&
    typeof token === 'string' &&
    /^[a-zA-Z0-9_-]{43}$/.test(token)
  ) {
    const template = evidenceMcpServerEntry({
      ...options,
      transport,
      endpoint,
      token,
    });
    if (isDeepStrictEqual(entry, template)) return 'rotate';
    if (
      transport === 'stdio' &&
      isDeepStrictEqual(entry, {
        ...template,
        args: [options.legacyEntry, '--mcp-stdio'],
      })
    )
      return 'upgrade';
  }
  throw Error('自定义 evidence-desktop 配置，请保留原值并手工迁移。');
}
function save(
  file: string,
  source: ReturnType<typeof snapshot>,
  servers: Record<string, unknown>,
) {
  return writeFileAtomically(
    file,
    JSON.stringify({ ...source.current, mcpServers: servers }, null, 2) +
      String.fromCharCode(10),
    {
      mode: 0o600,
      overwrite: source.digest !== 'absent',
      beforeRename: () => {
        if (snapshot(file).digest !== source.digest)
          throw Error('配置已被修改，请重新确认。');
      },
    },
  );
}
function backupPath(directory: string, file: string, entry: unknown) {
  return path.join(directory, digest(JSON.stringify([file, entry])) + '.json');
}
export async function restoreEvidenceMcpRegistration(
  config: McpClientConfig,
  options: Pick<RegistrationOptions, 'backupDirectory' | 'authorize'>,
) {
  const source = snapshot(config.configPath);
  const backup = readRegularFile(
    backupPath(options.backupDirectory, config.configPath, source.entry),
  );
  if (!backup) throw Error('无匹配备份，配置可能已修改。');
  const record = JSON.parse(backup.toString('utf8'));
  if (
    record.path !== config.configPath ||
    record.after !== digest(JSON.stringify(source.entry))
  )
    throw Error('备份与当前配置不匹配。');
  if (
    !(await options.authorize({
      ...config,
      digest: source.digest,
      action: 'restore',
    }))
  )
    return false;
  const servers = { ...source.servers };
  if (record.before === undefined) delete servers[key];
  else servers[key] = record.before;
  await save(config.configPath, source, servers);
  return true;
}
export interface SynchronizeResult {
  updated: readonly string[];
  skipped: readonly string[];
  failed: readonly { client: string; error: string }[];
}
export async function synchronizeEvidenceMcpRegistration(
  options: RegistrationOptions,
): Promise<SynchronizeResult> {
  const updated: string[] = [],
    skipped: string[] = [],
    failed: { client: string; error: string }[] = [];
  for (const config of options.configs) {
    const { client, configPath, transport } = config;
    try {
      const dir = await stat(path.dirname(configPath)).catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error;
          return undefined;
        },
      );
      if (!dir?.isDirectory()) {
        skipped.push(client);
        continue;
      }
      const source = snapshot(configPath);
      const action = identify(source.entry, transport, options);
      const entry = evidenceMcpServerEntry({ ...options, transport });
      if (isDeepStrictEqual(source.entry, entry)) {
        updated.push(client);
        continue;
      }
      if (
        !(await options.authorize({ ...config, action, digest: source.digest }))
      ) {
        skipped.push(client);
        continue;
      }
      await mkdir(options.backupDirectory, { recursive: true, mode: 0o700 });
      const info = await lstat(options.backupDirectory);
      if (
        !info.isDirectory() ||
        (process.platform !== 'win32' && (info.mode & 0o077) !== 0)
      )
        throw Error('需要私有备份目录。');
      const file = backupPath(options.backupDirectory, configPath, entry);
      const record = JSON.stringify({
        path: configPath,
        before: source.entry,
        after: digest(JSON.stringify(entry)),
      });
      if (readRegularFile(file)?.toString('utf8') !== record)
        await writeFileAtomically(file, record, {
          mode: 0o600,
          overwrite: false,
        });
      await save(configPath, source, { ...source.servers, [key]: entry });
      updated.push(client);
    } catch (error) {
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
}
