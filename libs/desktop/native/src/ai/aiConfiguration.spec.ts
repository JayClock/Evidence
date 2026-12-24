import fs from 'node:fs';
import fsPromises, {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_HARNESS_CONFIG_ENV, testAcpHandshake } from '@evidence/agent';
import { createAiConfiguration } from './aiConfiguration.js';
import { AcpRegistryService } from './acp/registry.js';
import { createLocalConfig } from '../config/index.js';
import { registryTarget } from './acp/registrySchema.js';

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
  options: Partial<Parameters<typeof createAiConfiguration>[0]> = {},
) => {
  const temp = await realpath(
    await mkdtemp(path.join(tmpdir(), 'evidence-pi-config-')),
  );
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
    cliEntry: '/test/cli.js',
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
    service: createAiConfiguration(settings),
    reloadFromDisk: () => createAiConfiguration(settings),
    read: (file: string) => readFile(path.join(agentDir, file), 'utf8'),
  };
};

function observeLegacyFiles(...directories: string[]) {
  const operations: { method: string; file: string }[] = [];
  const methods = [
    'access',
    'chmod',
    'createReadStream',
    'createWriteStream',
    'exists',
    'lstat',
    'mkdir',
    'open',
    'opendir',
    'readFile',
    'readdir',
    'readlink',
    'realpath',
    'rename',
    'rm',
    'rmdir',
    'stat',
    'unlink',
    'writeFile',
  ];
  for (const api of [fs, fsPromises]) {
    const functions = api as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    for (const method of [
      ...methods,
      ...methods.map((name) => `${name}Sync`),
    ]) {
      const original = functions[method];
      if (typeof original !== 'function') continue;
      vi.spyOn(functions, method).mockImplementation((...args) => {
        const paths = method.startsWith('rename')
          ? args.slice(0, 2)
          : args.slice(0, 1);
        for (const file of paths) {
          if (
            typeof file === 'string' &&
            directories.some(
              (directory) =>
                file === directory ||
                file.startsWith(`${directory}${path.sep}`),
            )
          )
            operations.push({ method, file });
        }
        return Reflect.apply(original, api, args);
      });
    }
  }
  syncBuiltinESMExports();
  return operations;
}

afterEach(async () => {
  vi.restoreAllMocks();
  syncBuiltinESMExports();
  vi.unstubAllEnvs();
  await Promise.all(
    directories
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe('managed Evidence AI configuration', () => {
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
    expect(launch.args).toEqual(['/test/cli.js', 'acp', '--stdio']);
    expect(JSON.stringify(launch.args)).not.toContain(key);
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
    expect(launch.env).not.toHaveProperty('OPENAI_API_KEY');
    expect(launch.env?.GOOGLE_GENERATIVE_AI_API_KEY).toBe('fixture-google-key');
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

  it('blocks a missing approved registry entry without silently switching to the configured Pi model', async () => {
    const { agentDir, service, endpoint, read } = await setup();
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel(builtin);
    const old = { activeAgentId: 'retired-agent', registryRuntime: 'npx' };
    await writeFile(path.join(agentDir, 'agents.json'), JSON.stringify(old));
    await service.refreshRegistry();
    expect(await service.getStatus()).toMatchObject({
      activeAgentId: old.activeAgentId,
      isConfigured: false,
      builtinConfigured: true,
      notice: expect.stringContaining('请刷新列表或重新选择助手'),
      registry: { state: 'offline' },
    });
    await expect(service.resolveLaunchSpec(agentDir)).rejects.toMatchObject({
      agentId: old.activeAgentId,
    });
    expect(JSON.parse(await read('agents.json'))).toEqual(old);
    await service.selectAgent({ agentId: 'builtin' });
    expect((await service.resolveLaunchSpec(agentDir)).agentId).toBe('builtin');
    expect(JSON.parse(await read('agents.json'))).toEqual({
      activeAgentId: 'builtin',
    });
  });

  it.each([
    { selected: 'uvx', alternate: 'npx', installHint: '请安装 uv' },
    { selected: 'npx', alternate: 'uvx', installHint: '请安装 Node.js' },
  ])(
    'preserves saved $selected when only $alternate is available',
    async ({ selected, alternate, installHint }) => {
      const { agentDir, read } = await setup();
      const agentId = 'dual-runtime-agent';
      const otherId = 'other-dual-runtime-agent';
      const bin = path.join(agentDir, 'bin');
      const executable = (runtime: string) =>
        process.platform === 'win32' ? `${runtime}.exe` : runtime;
      const selectedCommand = path.join(bin, executable(selected));
      const alternateCommand = path.join(bin, executable(alternate));
      const saved = JSON.stringify({
        activeAgentId: agentId,
        registryRuntime: selected,
      });
      await mkdir(bin, { recursive: true });
      await writeFile(alternateCommand, 'alternate fixture', { mode: 0o755 });
      await writeFile(path.join(agentDir, 'agents.json'), saved);
      vi.stubEnv('PATH', bin);
      // Ignore copies of the selected tool in the host's usual install locations.
      const access = fsPromises.access;
      vi.spyOn(fsPromises, 'access').mockImplementation(async (file, mode) => {
        if (
          typeof file === 'string' &&
          path.basename(file) === executable(selected) &&
          file !== selectedCommand
        )
          throw new Error('Runtime is absent from the fixture PATH');
        return access(file, mode);
      });
      syncBuiltinESMExports();
      const entry = {
        id: agentId,
        name: 'Dual Runtime Agent',
        version: '1.0.0',
        distribution: {
          npx: { package: '@fixture/dual-runtime@1' },
          uvx: { package: 'dual-runtime==1' },
        },
      };
      const registry = new AcpRegistryService(
        agentDir,
        'https://registry.example.test',
        async () =>
          Response.json({
            version: '1',
            agents: [entry, { ...entry, id: otherId }],
          }),
      );
      const service = createAiConfiguration({ agentDir, registry });
      vi.mocked(testAcpHandshake).mockClear();
      await service.refreshRegistry();
      const status = await service.getStatus();
      expect(status).toMatchObject({
        activeAgentId: agentId,
        isConfigured: false,
        notice: expect.stringContaining(installHint),
      });
      const active = status.agents.find(({ id }) => id === agentId);
      expect(active).toMatchObject({
        registryRuntime: selected,
        runnable: false,
        launchHint: expect.stringContaining(installHint),
      });
      expect(active?.command).toBeUndefined();
      expect(active?.args).toBeUndefined();
      expect(status.agents.find(({ id }) => id === otherId)).toMatchObject({
        registryRuntime: alternate,
        runnable: true,
        command: alternateCommand,
      });
      const selection = { agentId, registryRuntime: selected };
      await expect(service.resolveLaunchSpec(agentDir)).rejects.toThrow(
        installHint,
      );
      await expect(service.selectAgent(selection)).rejects.toThrow(installHint);
      expect(await service.testAgentHandshake(selection)).toMatchObject({
        success: false,
        error: expect.stringContaining(installHint),
      });
      expect(testAcpHandshake).not.toHaveBeenCalled();
      expect(await read('agents.json')).toBe(saved);

      await writeFile(selectedCommand, 'restored fixture', { mode: 0o755 });
      expect(await service.getStatus()).toMatchObject({
        isConfigured: true,
        agents: expect.arrayContaining([
          expect.objectContaining({
            id: agentId,
            registryRuntime: selected,
            runnable: true,
            command: selectedCommand,
          }),
        ]),
      });
      expect(await service.resolveLaunchSpec(agentDir)).toMatchObject({
        agentId,
        launch: { command: selectedCommand },
      });
      expect(await read('agents.json')).toBe(saved);
    },
  );

  it('makes zero legacy reads or writes, rejects ID-only authorization, and checks only an explicitly selected local file', async () => {
    const { agentDir, read } = await setup();
    vi.mocked(testAcpHandshake).mockClear();
    const agentId = 'fixture-agent';
    const target = registryTarget()!;
    const legacy = path.join(agentDir, 'acp-agents');
    const manifest = path.join(legacy, 'installed.json');
    const command = path.join(legacy, agentId, '1.0.0', 'agent.exe');
    const keep = path.join(legacy, 'user-notes.txt');
    const oldManifest = JSON.stringify({
      [agentId]: {
        version: '1.0.0',
        target,
        cmd: './agent.exe',
        installedAt: '2024-01-01T00:00:00.000Z',
      },
    });
    const oldSelection = JSON.stringify({ activeAgentId: agentId });
    const bin = path.join(agentDir, 'test-bin');
    const npx = path.join(
      bin,
      process.platform === 'win32' ? 'npx.exe' : 'npx',
    );
    const uvx = path.join(
      bin,
      process.platform === 'win32' ? 'uvx.exe' : 'uvx',
    );
    await mkdir(path.dirname(command), { recursive: true });
    await mkdir(bin);
    await Promise.all([
      writeFile(manifest, oldManifest),
      writeFile(command, 'legacy executable', { mode: 0o755 }),
      writeFile(keep, 'user owned'),
      writeFile(npx, 'npx fixture', { mode: 0o755 }),
      writeFile(uvx, 'uvx fixture', { mode: 0o755 }),
      writeFile(path.join(agentDir, 'agents.json'), oldSelection),
    ]);
    vi.stubEnv('PATH', bin);
    const npxPackage = { package: '@fixture/agent@2', args: ['--acp'] };
    const uvxPackage = { package: 'fixture-agent==2', args: ['--acp'] };
    const binary = {
      [target]: {
        archive: 'https://release.example.test/agent.zip',
        cmd: './agent.exe',
      },
    };
    const entry = {
      id: agentId,
      name: 'Fixture Agent',
      version: '2.0.0',
      distribution: { binary, npx: npxPackage, uvx: uvxPackage },
    };
    const url = 'https://registry.example.test';
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ version: '1', agents: [entry] }))
      .mockResolvedValueOnce(
        Response.json({
          version: '2',
          agents: [{ ...entry, distribution: { binary, npx: npxPackage } }],
        }),
      );
    const registry = new AcpRegistryService(agentDir, url, fetcher);
    const service = createAiConfiguration({ agentDir, registry });
    const moved = path.join(agentDir, 'historical-installation-backup');
    const operations = observeLegacyFiles(legacy, moved);
    // Negative control for an indirect read through the same configuration store the old installer used.
    expect(createLocalConfig(manifest, z.unknown(), null).read()).toEqual(
      JSON.parse(oldManifest),
    );
    expect(operations).toContainEqual({
      method: 'readFileSync',
      file: manifest,
    });
    operations.length = 0;

    await service.refreshRegistry();
    expect(await service.getStatus()).toMatchObject({
      activeAgentId: agentId,
      isConfigured: false,
      notice: expect.stringContaining('重新确认启动方式'),
      agents: expect.arrayContaining([
        expect.objectContaining({
          id: agentId,
          registryRuntime: 'npx',
          runnable: true,
          command: npx,
        }),
      ]),
    });
    await expect(service.resolveLaunchSpec(agentDir)).rejects.toThrow(
      '重新确认启动方式',
    );
    await expect(service.selectAgent({ agentId })).rejects.toThrow(
      '重新确认启动方式',
    );
    expect(await service.testAgentHandshake({ agentId })).toMatchObject({
      success: false,
      error: expect.stringContaining('重新确认启动方式'),
    });
    expect(testAcpHandshake).not.toHaveBeenCalled();
    expect(await read('agents.json')).toBe(oldSelection);
    expect(operations).toEqual([]);

    const confirmed = { agentId, registryRuntime: 'uvx' };
    expect(await service.testAgentHandshake(confirmed)).toMatchObject({
      success: true,
    });
    expect(await read('agents.json')).toBe(oldSelection);
    await service.selectAgent(confirmed);
    const reloaded = createAiConfiguration({ agentDir, registry });
    const { launch } = await reloaded.resolveLaunchSpec(agentDir);
    expect(launch).toMatchObject({
      command: uvx,
      args: ['fixture-agent==2', '--acp'],
    });
    expect(testAcpHandshake).toHaveBeenCalledExactlyOnceWith(
      launch,
      agentDir,
      10_000,
      undefined,
    );
    expect(await reloaded.getStatus()).toMatchObject({
      activeAgentId: agentId,
      isConfigured: true,
    });
    await reloaded.refreshRegistry();
    const unavailable = await reloaded.getStatus();
    expect(unavailable).toMatchObject({
      activeAgentId: agentId,
      isConfigured: false,
      notice: expect.stringContaining('不再提供 uvx'),
    });
    const unavailableAgent = unavailable.agents.find(
      ({ id }) => id === agentId,
    );
    expect(unavailableAgent).toMatchObject({
      registryRuntime: 'uvx',
      runnable: false,
      launchHint: expect.stringContaining('不再提供 uvx'),
    });
    expect(unavailableAgent?.command).toBeUndefined();
    expect(unavailableAgent?.args).toBeUndefined();
    await expect(reloaded.resolveLaunchSpec(agentDir)).rejects.toThrow(
      '不再提供 uvx',
    );
    expect(JSON.parse(await read('agents.json'))).toEqual({
      activeAgentId: agentId,
      registryRuntime: 'uvx',
    });
    expect(
      fetcher.mock.calls.map(([request]) => (request as Request).url),
    ).toEqual([`${url}/`, `${url}/`]);
    expect(operations).toEqual([]);

    await rename(legacy, moved);
    operations.length = 0;
    const afterMove = createAiConfiguration({ agentDir, registry });
    expect(await afterMove.getStatus()).toMatchObject({
      activeAgentId: agentId,
      isConfigured: false,
    });
    await afterMove.selectAgent({ agentId, registryRuntime: 'npx' });
    expect((await afterMove.resolveLaunchSpec(agentDir)).launch).toMatchObject({
      command: npx,
      args: ['-y', '@fixture/agent@2', '--acp'],
    });
    expect(operations).toEqual([]);

    const movedCommand = path.join(moved, path.relative(legacy, command));
    const manual = {
      agentId: 'custom',
      profile: {
        name: 'Existing program',
        command: movedCommand,
        args: ['--acp'],
        supportsMcpPassthrough: false,
      },
    };
    await afterMove.selectAgent(manual);
    expect(await afterMove.resolveLaunchSpec(agentDir)).toMatchObject({
      agentId: 'custom',
      launch: { command: movedCommand, args: ['--acp'] },
      supportsMcpPassthrough: false,
    });
    expect(await afterMove.testAgentHandshake(manual)).toMatchObject({
      success: true,
    });
    expect(operations).toEqual(
      Array.from({ length: 3 }, () => [
        { method: 'access', file: movedCommand },
        { method: 'stat', file: movedCommand },
      ]).flat(),
    );
    expect(await readFile(path.join(moved, 'installed.json'), 'utf8')).toBe(
      oldManifest,
    );
    expect(await readFile(movedCommand, 'utf8')).toBe('legacy executable');
    expect(await readFile(path.join(moved, 'user-notes.txt'), 'utf8')).toBe(
      'user owned',
    );
  });

  it('rejects a missing local draft without saving it and reports a disappeared executable recoverably', async () => {
    const { agentDir, service, read } = await setup();
    await mkdir(agentDir);
    const command = path.join(agentDir, 'local.exe');
    const draft = {
      agentId: 'custom',
      profile: { name: 'Local', command, supportsMcpPassthrough: false },
    };
    await expect(service.selectAgent(draft)).rejects.toThrow(
      '检查可执行文件路径',
    );
    await expect(read('agents.json')).rejects.toMatchObject({ code: 'ENOENT' });
    await writeFile(command, 'local fixture', { mode: 0o755 });
    await service.selectAgent(draft);
    const saved = await read('agents.json');
    await rm(command);
    expect(await service.getStatus()).toMatchObject({
      activeAgentId: 'custom',
      isConfigured: false,
      notice: expect.stringContaining('检查可执行文件路径'),
    });
    expect(
      await service.testAgentHandshake({ agentId: 'custom' }),
    ).toMatchObject({
      success: false,
      error: expect.stringContaining('检查可执行文件路径'),
    });
    await expect(service.resolveLaunchSpec(agentDir)).rejects.toThrow(
      '检查可执行文件路径',
    );
    expect(await read('agents.json')).toBe(saved);
    await writeFile(command, 'restored fixture', { mode: 0o755 });
    expect(await service.getStatus()).toMatchObject({ isConfigured: true });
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
