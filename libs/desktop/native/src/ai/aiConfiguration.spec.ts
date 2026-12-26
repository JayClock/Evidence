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
import type {
  AuthInteraction,
  OAuthAuth,
  OAuthCredential,
} from '@earendil-works/pi-ai';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createAiConfiguration,
  type AiConfiguration,
} from './aiConfiguration.js';

const directories: string[] = [];
const providerId = 'local-gateway';
const modelId = 'route/flash';
const builtin = { providerId, modelId };
const key = 'fixture-gateway-secret';
const interaction: AuthInteraction = {
  notify: () => undefined,
  prompt: async () => 'fixture-code',
};
const subscriptionGrant = (
  overrides: Partial<OAuthCredential> = {},
): OAuthCredential => ({
  type: 'oauth',
  access: 'fixture-subscription-access',
  refresh: 'fixture-subscription-refresh',
  expires: Date.now() + 30 * 60_000,
  ...overrides,
});

async function firstModel(service: AiConfiguration, providerId: string) {
  const model = (await service.getStatus()).availableModels.find(
    ({ provider }) => provider === providerId,
  );
  if (!model) throw new Error(`Missing fixture model for ${providerId}`);
  return { providerId, modelId: model.id };
}

function mockLogin(login: OAuthAuth['login']) {
  const original = ModelRuntime.prototype.login;
  vi.spyOn(ModelRuntime.prototype, 'login').mockImplementation(function (
    this: ModelRuntime,
    providerId,
    type,
    flow,
    options,
  ) {
    const oauth = this.getProvider(providerId)?.auth.oauth;
    if (!oauth) throw new Error('Missing test OAuth provider');
    vi.spyOn(oauth, 'login').mockImplementation(login);
    return original.call(this, providerId, type, flow, options);
  });
}

function mockRefresh(providerId: string, refresh: OAuthAuth['refresh']) {
  const original = ModelRuntime.prototype.getAuth;
  vi.spyOn(ModelRuntime.prototype, 'getAuth').mockImplementation(function (
    this: ModelRuntime,
    model,
    options,
  ) {
    const oauth = this.getProvider(providerId)?.auth.oauth;
    if (oauth) vi.spyOn(oauth, 'refresh').mockImplementation(refresh);
    return original.call(this, model, options);
  });
}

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
    cipher,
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

  it('keeps an existing encrypted API key when a subscription login is cancelled', async () => {
    const { agentDir, cipher, service, reloadFromDisk, read } = await setup();
    const providerId = 'openai';
    const key = '{"legacy":"key that looks like JSON"}';
    await mkdir(agentDir);
    await writeFile(
      path.join(agentDir, 'credentials.json'),
      JSON.stringify({
        [providerId]: cipher.encryptString(key).toString('base64'),
      }),
    );
    const model = await firstModel(service, providerId);
    await service.selectModel(model);
    const prompted = Promise.withResolvers<void>();
    const pendingCode = Promise.withResolvers<string>();
    const session = new AbortController();
    const deviceIds: string[] = [];
    mockLogin(async (flow, options) => {
      if (options?.getDeviceId) deviceIds.push(options.getDeviceId());
      expect(options?.agentName).toBe('Evidence Modeling');
      await flow.prompt({ type: 'manual_code', message: 'Enter code' });
      return subscriptionGrant();
    });
    const pending = service.loginSubscription(providerId, {
      ...interaction,
      signal: session.signal,
      prompt: () => {
        prompted.resolve();
        return pendingCode.promise;
      },
    });
    await prompted.promise;
    expect(await service.resolveLaunchSpec(agentDir)).toMatchObject({
      apiKey: key,
    });
    expect(
      (await service.getStatus()).providerCredentials.find(
        (row) => row.providerId === providerId,
      ),
    ).toMatchObject({
      hasStoredKey: true,
      subscription: { selected: false, state: 'signed-out' },
    });
    session.abort();
    await expect(pending).rejects.toThrow('取消');
    pendingCode.resolve('late code');
    const reopened = reloadFromDisk();
    await expect(reopened.resolveLaunchSpec(agentDir)).resolves.toMatchObject({
      apiKey: key,
    });
    await reopened.loginSubscription(providerId, interaction);
    expect(deviceIds).toEqual([
      expect.stringMatching(/^[a-f\d-]{36}$/),
      deviceIds[0],
    ]);
    const spec = await reopened.resolveLaunchSpec(agentDir);
    expect(spec).toMatchObject({ ...model, subscription: true });
    expect(spec).not.toHaveProperty('apiKey');
    const encrypted = await read('credentials.json');
    expect(encrypted).not.toContain('fixture-subscription-access');
    expect(encrypted).not.toContain('fixture-subscription-refresh');
    expect(encrypted).not.toContain(key);
  });

  it('keeps a disconnected subscription selected on disk until explicitly switching to an API key', async () => {
    const providerId = 'openai';
    vi.stubEnv('OPENAI_API_KEY', 'fixture-ambient-key');
    vi.stubEnv('ANTHROPIC_API_KEY', 'fixture-other-billed-key');
    const { agentDir, service, reloadFromDisk } = await setup();
    const model = await firstModel(service, providerId);
    await service.selectModel(model);
    mockLogin(async () => subscriptionGrant());
    await service.loginSubscription(providerId, interaction);
    await service.logoutSubscription(providerId);
    const reopened = reloadFromDisk();
    const status = await reopened.getStatus();
    expect(status.isConfigured).toBe(false);
    expect(
      status.providerCredentials.find((row) => row.providerId === providerId),
    ).toMatchObject({
      hasStoredKey: false,
      hasEnvKey: true,
      subscription: { selected: true, state: 'signed-out' },
    });
    await expect(reopened.resolveLaunchSpec(agentDir)).rejects.toThrow();
    await expect(reopened.resolveSubscription(providerId)).rejects.toThrow(
      '重新登录',
    );
    await reopened.saveProviderKey({ providerId, apiKey: '' });
    await expect(reopened.resolveLaunchSpec(agentDir)).rejects.toThrow();
    await reopened.saveProviderKey({ providerId, apiKey: null });
    await expect(reopened.resolveLaunchSpec(agentDir)).resolves.toMatchObject({
      ...model,
      apiKey: 'fixture-ambient-key',
    });
  });

  it('shares a rotating refresh across callers and expires the selection without billing fallback on failure', async () => {
    const providerId = 'openai';
    vi.stubEnv('OPENAI_API_KEY', 'fixture-ambient-key');
    const { agentDir, service, reloadFromDisk } = await setup();
    const current = subscriptionGrant({ expires: Date.now() + 60_000 });
    mockLogin(async () => current);
    await service.loginSubscription(providerId, interaction);
    const model = await firstModel(service, providerId);
    await service.selectModel(model);
    const refreshed = subscriptionGrant({
      access: 'rotated-access',
      refresh: 'rotated-refresh',
    });
    const refreshStarted = Promise.withResolvers<void>();
    const rotated = Promise.withResolvers<OAuthCredential>();
    const refresh = vi.fn<OAuthAuth['refresh']>(async () => {
      refreshStarted.resolve();
      return rotated.promise;
    });
    mockRefresh(providerId, refresh);
    const pending = Promise.all([
      service.resolveSubscription(providerId),
      service.resolveSubscription(providerId),
    ]);
    await refreshStarted.promise;
    const settled = vi.fn();
    const closing = service.settleCredentialWrites().then(settled);
    expect((await service.getStatus()).activeProviderId).toBe(providerId);
    expect(settled).not.toHaveBeenCalled();
    rotated.resolve(refreshed);
    await closing;
    await expect(pending).resolves.toEqual(
      Array(2).fill({ access: refreshed.access, expires: refreshed.expires }),
    );
    expect(refresh).toHaveBeenCalledTimes(1);
    await expect(
      reloadFromDisk().resolveSubscription(providerId),
    ).resolves.toEqual({
      access: refreshed.access,
      expires: refreshed.expires,
    });
    const now = Date.now() + 45 * 60_000;
    vi.spyOn(Date, 'now').mockReturnValue(now);
    refresh.mockRejectedValueOnce(
      new Error('invalid grant contains rotated-refresh'),
    );
    await expect(service.resolveSubscription(providerId)).rejects.toThrow(
      '重新登录',
    );
    const reopened = reloadFromDisk();
    const status = await reopened.getStatus();
    expect(
      status.providerCredentials.find((row) => row.providerId === providerId),
    ).toMatchObject({
      hasEnvKey: true,
      subscription: { selected: true, state: 'expired' },
    });
    expect(JSON.stringify(status)).not.toContain('rotated-refresh');
    await expect(reopened.resolveLaunchSpec(agentDir)).rejects.toThrow();
    await expect(reopened.testConnection(model)).resolves.toMatchObject({
      success: false,
      error: expect.stringContaining('重新登录'),
    });
    const login = vi.mocked(ModelRuntime.prototype.login);
    login.mockRejectedValueOnce(new Error('private login failure'));
    await expect(
      reopened.loginSubscription(providerId, interaction),
    ).rejects.toThrow('订阅登录未完成');
    await expect(reopened.resolveLaunchSpec(agentDir)).rejects.toThrow();
    const reauthorized = subscriptionGrant();
    login.mockResolvedValueOnce(reauthorized);
    await reopened.loginSubscription(providerId, interaction);
    await expect(reopened.resolveLaunchSpec(agentDir)).resolves.toMatchObject({
      ...model,
      subscription: true,
    });
    await expect(reopened.resolveSubscription(providerId)).resolves.toEqual({
      access: reauthorized.access,
      expires: reauthorized.expires,
    });
  });

  it('limits Copilot models and exports only active subscription access and model IDs', async () => {
    const providerId = 'github-copilot';
    vi.stubEnv('OPENAI_API_KEY', 'fixture-unrelated-key');
    const { endpoint, service, reloadFromDisk } = await setup();
    const allowed = await firstModel(service, providerId);
    const blocked = (await service.getStatus()).availableModels.find(
      (model) => model.provider === providerId && model.id !== allowed.modelId,
    )!;
    const credential = subscriptionGrant({
      availableModelIds: [allowed.modelId],
      extraProviderSecret: 'not-exported',
    });
    mockLogin(async () => credential);
    await service.loginSubscription(providerId, interaction);
    const reopened = reloadFromDisk();
    expect(
      (await reopened.getStatus()).availableModels
        .filter((model) => model.provider === providerId)
        .map((model) => model.id),
    ).toEqual([allowed.modelId]);
    await expect(
      reopened.selectModel({ providerId, modelId: blocked.id }),
    ).rejects.toThrow('可用模型');
    await reopened.selectModel(allowed);
    await expect(reopened.resolveSubscription(providerId)).resolves.toEqual({
      access: credential.access,
      expires: credential.expires,
      availableModelIds: [allowed.modelId],
    });
    const spoofed = {
      ...endpoint,
      id: providerId,
      modelIds: [allowed.modelId],
    };
    await expect(reopened.saveCustomEndpoint(spoofed)).rejects.toThrow('内置');
    await expect(
      reopened.testConnection({ ...allowed, endpoint: spoofed }),
    ).resolves.toMatchObject({ success: false });
    await reopened.selectModel(await firstModel(reopened, 'openai'));
    await expect(reopened.resolveSubscription(providerId)).rejects.toThrow(
      '重新登录',
    );
    await reopened.selectModel(allowed);
    const login = vi.mocked(ModelRuntime.prototype.login);
    login.mockImplementation(async () =>
      subscriptionGrant({ availableModelIds: [] }),
    );
    await reopened.loginSubscription(providerId, interaction);
    const empty = await reopened.getStatus();
    expect(
      empty.availableModels.some((model) => model.provider === providerId),
    ).toBe(false);
    expect(
      empty.providerCredentials.find((row) => row.providerId === providerId),
    ).toMatchObject({ subscription: { selected: true, state: 'connected' } });
    await expect(reopened.resolveLaunchSpec('unused')).rejects.toThrow();
  });

  it('retains the subscription choice but not its secret after a memory-only restart', async () => {
    const providerId = 'openai';
    vi.stubEnv('OPENAI_API_KEY', 'fixture-ambient-key');
    const { agentDir, service, reloadFromDisk, read } = await setup({
      cipher: undefined,
    });
    mockLogin(async () => subscriptionGrant());
    await service.loginSubscription(providerId, interaction);
    await expect(service.resolveLaunchSpec(agentDir)).resolves.toMatchObject({
      subscription: true,
    });
    expect(await read('credentials.json')).not.toContain(
      'fixture-subscription',
    );
    const reopened = reloadFromDisk();
    expect(
      (await reopened.getStatus()).providerCredentials.find(
        (row) => row.providerId === providerId,
      ),
    ).toMatchObject({
      hasEnvKey: true,
      subscription: { selected: true, state: 'signed-out' },
    });
    await expect(reopened.resolveLaunchSpec(agentDir)).rejects.toThrow();
  });

  it('reports subscription rate limits without API key advice and expires unauthorized probes', async () => {
    const providerId = 'openai';
    vi.stubEnv('OPENAI_API_KEY', 'fixture-ambient-key');
    const { service } = await setup();
    mockLogin(async () => subscriptionGrant());
    await service.loginSubscription(providerId, interaction);
    const model = await firstModel(service, providerId);
    const stream = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('HTTP 429 private quotas');
      })
      .mockImplementationOnce(() => {
        throw new Error('HTTP 401 private token');
      });
    const getProvider = ModelRuntime.prototype.getProvider;
    vi.spyOn(ModelRuntime.prototype, 'getProvider').mockImplementation(
      function (this: ModelRuntime, id) {
        const provider = getProvider.call(this, id);
        if (id === providerId && provider)
          vi.spyOn(provider, 'streamSimple').mockImplementation(stream);
        return provider;
      },
    );
    await expect(service.testConnection(model)).resolves.toEqual({
      success: false,
      error: expect.stringContaining('额度'),
    });
    await expect(service.testConnection(model)).resolves.toEqual({
      success: false,
      error: '订阅授权不可用，请重新登录。',
    });
    expect(stream).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ apiKey: 'fixture-subscription-access' }),
    );
    expect(
      (await service.getStatus()).providerCredentials.find(
        (row) => row.providerId === providerId,
      ),
    ).toMatchObject({ subscription: { selected: true, state: 'expired' } });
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
      await service.saveCustomEndpoint(draft.endpoint);
      await service.selectModel(builtin);
      expect(await service.testConnection(builtin)).toMatchObject({
        success: true,
      });
      expect(received.mock.lastCall?.[0]).not.toEqual(`Bearer ${key}`);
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
