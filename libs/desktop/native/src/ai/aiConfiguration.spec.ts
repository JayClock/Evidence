import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAiConfiguration } from './aiConfiguration.js';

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
  it('configures a provider without global Pi, persists encrypted keys, keeps blanks and clears nulls', async () => {
    const { agentDir, service, endpoint, reloadFromDisk, read } = await setup();
    expect(await service.getStatus()).toMatchObject({
      credentialsPersisted: true,
    });
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel({ ...builtin, thinkingLevel: 'off' });
    await service.saveProviderKey({ providerId, apiKey: '' });
    const status = await reloadFromDisk().getStatus();
    expect(status).toMatchObject({
      isConfigured: true,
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
    const sessionDirectory = path.join(agentDir, 'transcripts');
    expect(await service.resolveLaunchSpec(sessionDirectory)).toEqual({
      agentDir,
      sessionDirectory,
      apiKey: key,
      providerId,
      modelId,
      thinkingLevel: 'off',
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

  it('resolves the selected provider environment key without sending the environment', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'fixture-only-openai');
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'fixture-google-key');
    vi.stubEnv('GEMINI_API_KEY', undefined);
    const { service, agentDir } = await setup();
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
    const thinkingLevel = google.thinkingLevels[0];
    await service.selectModel({
      providerId: 'google',
      modelId: google.id,
      thinkingLevel,
    });
    const sessionDirectory = path.join(agentDir, 'transcripts');
    const spec = await service.resolveLaunchSpec(sessionDirectory);
    expect(spec).toEqual({
      agentDir,
      sessionDirectory,
      providerId: 'google',
      modelId: google.id,
      thinkingLevel,
      apiKey: 'fixture-google-key',
    });
    expect(JSON.stringify(spec)).not.toContain('fixture-only-openai');
  });

  it('uses Pi settings even with an obsolete external agent selection on disk', async () => {
    const { service, agentDir, endpoint, read, reloadFromDisk } = await setup();
    const oldSelection = JSON.stringify({
      activeAgentId: 'custom',
      custom: { command: '/unused' },
    });
    await mkdir(agentDir);
    await writeFile(path.join(agentDir, 'agents.json'), oldSelection);
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel(builtin);
    const encrypted = JSON.parse(await read('credentials.json'));
    await writeFile(
      path.join(agentDir, 'credentials.json'),
      JSON.stringify({ ...encrypted, 'external/custom-env': '' }),
    );
    const reopened = reloadFromDisk();
    expect(await reopened.getStatus()).toMatchObject({
      isConfigured: true,
      activeProviderId: providerId,
      activeModelId: modelId,
    });
    await expect(reopened.resolveLaunchSpec(agentDir)).resolves.toMatchObject(
      builtin,
    );
    expect(await read('agents.json')).toBe(oldSelection);
  });

  it('offers a memory-only path when the system cipher is unavailable', async () => {
    const { service, endpoint, read } = await setup({ cipher: undefined });
    await service.saveCustomEndpoint(endpoint);
    await service.saveProviderKey({ providerId, apiKey: key });
    await service.selectModel(builtin);
    expect(await service.getStatus()).toMatchObject({
      credentialsPersisted: false,
      isConfigured: true,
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
