import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { c as createTar } from 'tar';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_HARNESS_CONFIG_ENV, testAcpHandshake } from '@evidence/agent';
import { AiConfigService } from './aiConfigService';
import { AcpRegistryService } from './acpRegistryService';
import { AcpInstallerService } from './acpInstallerService';
import { registryTarget } from './acpRegistrySchema';

vi.mock('@evidence/agent', async (importOriginal) => ({
  ...(await importOriginal()),
  testAcpHandshake: vi.fn(async () => ({ protocolVersion: 1 })),
}));

const directories: string[] = [];
const providerId = 'local-gateway';
const modelId = 'route/flash';
const builtin = { providerId, modelId };
const key = 'fixture-gateway-secret';
const setup = async (
  options: Partial<ConstructorParameters<typeof AiConfigService>[0]> = {},
) => {
  const temp = await mkdtemp(path.join(tmpdir(), 'evidence-pi-config-'));
  directories.push(temp);
  vi.stubEnv('PI_CODING_AGENT_DIR', path.join(temp, 'global-pi'));
  const agentDir = path.join(temp, 'pi-agent');
  const cipherKey = randomBytes(32);
  const cipher = {
    encryptString(value: string) {
      const iv = randomBytes(16);
      const encrypt = createCipheriv('aes-256-ctr', cipherKey, iv);
      return Buffer.concat([iv, encrypt.update(value), encrypt.final()]);
    },
    decryptString(value: Buffer) {
      const decrypt = createDecipheriv(
        'aes-256-ctr',
        cipherKey,
        value.subarray(0, 16),
      );
      return Buffer.concat([
        decrypt.update(value.subarray(16)),
        decrypt.final(),
      ]).toString('utf8');
    },
  };
  const settings = {
    agentDir,
    cipher,
    headlessEntry: '/test/headless.js',
    registry: new AcpRegistryService(
      agentDir,
      'https://registry.example.test',
      async () => {
        throw new TypeError('Offline fixture');
      },
    ),
    ...options,
  };
  const endpoint = {
    id: providerId,
    name: 'Private Gateway',
    api: 'openai-completions' as const,
    baseURL: 'https://example.invalid/v1',
    modelIds: [modelId],
  };
  return {
    agentDir,
    endpoint,
    service: new AiConfigService(settings),
    reloadFromDisk: () => new AiConfigService(settings),
    read: (file: string) => readFile(path.join(agentDir, file), 'utf8'),
  };
};

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await Promise.all(
    directories
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe('managed Evidence AI configuration', () => {
  it('explains why background repair cannot start without a built-in model', async () => {
    const { service } = await setup();
    await expect(
      service.completeHardening({
        scope: {},
        gaps: ['missing sample'],
        previous: {},
        signal: new AbortController().signal,
      }),
    ).rejects.toThrow('未配置内置硬化模型');
  });

  it('configures a provider without global Pi, persists encrypted keys, keeps blanks and clears nulls', async () => {
    const { agentDir, service, endpoint, reloadFromDisk, read } = await setup();
    expect(await service.getStatus()).toMatchObject({
      activeAgentId: 'builtin',
      credentialsPersisted: true,
    });
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel({ ...builtin, thinkingLevel: 'off' });
    await service.saveProviderKey({ providerId, apiKey: '' });
    const status = await reloadFromDisk().getStatus();
    expect(status).toMatchObject({
      isConfigured: true,
      builtinConfigured: true,
      activeProviderId: providerId,
      activeModelId: modelId,
      providerCredentials: expect.arrayContaining([
        expect.objectContaining({
          providerId,
          hasStoredKey: true,
          hasEnvKey: false,
          maskedKey: '••••cret',
        }),
      ]),
    });
    expect(JSON.stringify(status)).not.toContain(key);
    for (const file of ['settings.json', 'models.json', 'credentials.json'])
      expect(await read(file)).not.toContain(key);
    await expect(read('auth.json')).rejects.toMatchObject({ code: 'ENOENT' });
    const { launch } = await service.resolveLaunchSpec(
      path.join(agentDir, 'transcripts'),
    );
    expect(launch.args).toEqual(['/test/headless.js', '--acp-builtin']);
    expect(JSON.parse(launch.env![AI_HARNESS_CONFIG_ENV]!)).toMatchObject({
      apiKey: key,
      providerId,
      modelId,
    });
    await service.saveProviderKey({ providerId, apiKey: null });
    expect(
      (await service.getStatus()).providerCredentials.find(
        (status) => status.providerId === providerId,
      ),
    ).toMatchObject({ hasStoredKey: false });
    await service.deleteCustomEndpoint(endpoint.id);
    expect((await service.getStatus()).customEndpoints).toEqual([]);
  });

  it('supports environment credentials and keeps application credentials out of the external launch', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'fixture-only-openai');
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'fixture-google-key');
    vi.stubEnv('GEMINI_API_KEY', undefined);
    const { service, read, agentDir } = await setup();
    const status = await service.getStatus();
    expect(status.providerCredentials).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          providerId: 'openai',
          hasEnvKey: true,
          envVarName: 'OPENAI_API_KEY',
        }),
        expect.objectContaining({
          providerId: 'google',
          hasEnvKey: true,
          envVarName: 'GOOGLE_GENERATIVE_AI_API_KEY',
        }),
      ]),
    );
    const google = status.availableModels.find(
      ({ provider }) => provider === 'google',
    )!;
    await service.selectModel({ providerId: 'google', modelId: google.id });
    const { launch } = await service.resolveLaunchSpec(agentDir);
    expect(JSON.parse(launch.env![AI_HARNESS_CONFIG_ENV]!)).toMatchObject({
      providerId: 'google',
      modelId: google.id,
    });
    const draft = {
      agentId: 'custom',
      profile: {
        name: 'Fixture',
        command: process.execPath,
        args: ['-v'],
        env: { EXTERNAL_TOKEN: 'custom-secret' },
        supportsMcpPassthrough: true,
      },
    };
    await service.selectAgent(draft);
    const spec = await service.resolveLaunchSpec(agentDir);
    expect(spec.launch.env?.EXTERNAL_TOKEN).toBe('custom-secret');
    expect(spec.launch.env?.OPENAI_API_KEY).toBeUndefined();
    expect(spec.launch.env?.[AI_HARNESS_CONFIG_ENV]).toBeUndefined();
    expect(await read('agents.json')).not.toContain('custom-secret');
    const external = await service.getStatus();
    expect(external).toMatchObject({
      activeAgentId: 'custom',
      isConfigured: true,
      builtinConfigured: true,
    });
    expect(JSON.stringify(external)).not.toContain('custom-secret');
  });

  it('falls back at runtime when a saved external ID is missing, without rewriting the selection', async () => {
    const { agentDir, service, endpoint, read } = await setup();
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel(builtin);
    const old = { activeAgentId: 'retired-agent' };
    await writeFile(path.join(agentDir, 'agents.json'), JSON.stringify(old));
    await service.refreshRegistry();
    expect(await service.getStatus()).toMatchObject({
      activeAgentId: 'builtin',
      isConfigured: true,
      notice: expect.stringContaining('请重新选择助手'),
      registry: { state: 'offline' },
      agents: [{ id: 'builtin' }, { id: 'custom' }].map(({ id }) =>
        expect.objectContaining({ id }),
      ),
    });
    expect((await service.resolveLaunchSpec(agentDir)).agentId).toBe('builtin');
    expect(JSON.parse(await read('agents.json'))).toEqual(old);
  });

  it('installs a dynamic entry, resolves the same command for handshake and active launch, and switches to Pi on uninstall', async () => {
    const { agentDir } = await setup();
    await mkdir(agentDir, { recursive: true });
    await writeFile(path.join(agentDir, 'agent.exe'), 'fixture');
    const archiveFile = path.join(agentDir, 'fixture.tar.gz');
    await createTar({ cwd: agentDir, file: archiveFile, gzip: true }, [
      'agent.exe',
    ]);
    const bytes = await readFile(archiveFile);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const target = registryTarget() ?? 'linux-x86_64';
    const agentId = 'fixture-agent';
    const registry = new AcpRegistryService(
      agentDir,
      'https://registry.example.test',
      async () =>
        Response.json({
          version: '1',
          agents: [
            {
              id: agentId,
              name: 'Fixture Agent',
              version: '1.0.0',
              distribution: {
                binary: {
                  [target]: {
                    archive: 'https://release.example.test/agent.tar.gz',
                    cmd: './agent.exe',
                    args: ['--acp'],
                    sha256,
                  },
                },
              },
            },
          ],
        }),
    );
    const installer = new AcpInstallerService(
      agentDir,
      async () => new Response(new Uint8Array(bytes)),
      target,
    );
    const service = new AiConfigService({ agentDir, registry, installer });
    await service.refreshRegistry();
    expect(
      (await service.getStatus()).agents.find(({ id }) => id === agentId),
    ).toMatchObject({ canInstall: true, installStatus: 'not-installed' });
    await expect(service.selectAgent({ agentId })).rejects.toThrow('尚未安装');
    await service.installAgent(agentId);
    await service.selectAgent({ agentId });
    const { launch } = await service.resolveLaunchSpec(agentDir);
    expect(
      launch.command.endsWith(
        path.join('acp-agents', agentId, '1.0.0', 'agent.exe'),
      ),
    ).toBe(true);
    expect(launch.args).toEqual(['--acp']);
    expect(await service.testAgentHandshake({ agentId })).toMatchObject({
      success: true,
    });
    expect(testAcpHandshake).toHaveBeenCalledWith(
      launch,
      agentDir,
      10_000,
      undefined,
    );
    expect((await service.getStatus()).isConfigured).toBe(true);
    await service.uninstallAgent(agentId);
    expect((await service.getStatus()).activeAgentId).toBe('builtin');
    expect(
      JSON.parse(await readFile(path.join(agentDir, 'agents.json'), 'utf8')),
    ).toEqual({ activeAgentId: 'builtin' });
    expect(await installer.readInstalled()).toEqual({});
  });

  it('offers a memory-only path when the system cipher is unavailable', async () => {
    const { service, endpoint, read } = await setup({ cipher: undefined });
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel(builtin);
    expect(await service.getStatus()).toMatchObject({
      credentialsPersisted: false,
      builtinConfigured: true,
    });
    await expect(read('credentials.json')).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });

  it('tests streaming tool calling on an unsaved endpoint and translates connection failures', async () => {
    const received = vi.fn();
    let code = 200;
    let replyWithTool = true;
    const server = createServer(async (req, res) => {
      let body = '';
      for await (const chunk of req) body += chunk.toString();
      received(req.headers.authorization, JSON.parse(body));
      if (code === 0) return;
      if (code !== 200) {
        res.writeHead(code).end('fixture error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const event = (delta: object, finish_reason: string | null) =>
        `data: ${JSON.stringify({ id: 'test', model: modelId, choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
      const toolCall = (args: string, first = false) =>
        event(
          {
            tool_calls: [
              {
                index: 0,
                ...(first ? { id: 'call_probe', type: 'function' } : {}),
                function: {
                  ...(first ? { name: 'evidence_connection_test' } : {}),
                  arguments: args,
                },
              },
            ],
          },
          null,
        );
      res.end(
        (replyWithTool
          ? toolCall('{"status":', true) +
            toolCall('"ok"}') +
            event({}, 'tool_calls')
          : event({ role: 'assistant', content: 'OK' }, null) +
            event({}, 'stop')) + 'data: [DONE]\n\n',
      );
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    try {
      const { port } = server.address() as AddressInfo;
      const { service, endpoint, read } = await setup({
        connectionTimeoutMs: 1500,
      });
      const draft = {
        ...builtin,
        apiKey: key,
        endpoint: { ...endpoint, baseURL: `http://127.0.0.1:${port}/v1` },
      };
      expect(await service.testConnection(draft)).toMatchObject({
        success: true,
      });
      expect(received).toHaveBeenCalledWith(
        `Bearer ${key}`,
        expect.objectContaining({
          model: modelId,
          stream: true,
          tools: [
            expect.objectContaining({
              function: expect.objectContaining({
                name: 'evidence_connection_test',
              }),
            }),
          ],
        }),
      );
      await expect(read('models.json')).rejects.toMatchObject({
        code: 'ENOENT',
      });
      replyWithTool = false;
      expect(await service.testConnection(draft)).toMatchObject({
        success: false,
        error: expect.stringContaining('未完成工具调用'),
      });
      code = 401;
      expect((await service.testConnection(draft)).error).toContain('认证失败');
      code = 404;
      expect((await service.testConnection(draft)).error).toContain('模型 ID');
      code = 0;
      expect((await service.testConnection(draft)).error).toContain('连接超时');
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 10_000);
});
