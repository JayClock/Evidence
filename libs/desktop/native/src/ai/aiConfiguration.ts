import path from 'node:path';
import {
  clampThinkingLevel,
  getSupportedThinkingLevels,
  type Tool,
} from '@earendil-works/pi-ai';
import { findEnvKeys } from '@earendil-works/pi-ai/compat';
import type {
  ModelRuntime,
  SettingsManager,
} from '@earendil-works/pi-coding-agent';
import {
  AI_HARNESS_CONFIG_ENV,
  createIsolatedPiModelRuntime,
  PI_AGENT_DIR_ENV,
  testAcpHandshake,
  type BuiltinPiLaunchConfig,
} from '@evidence/agent';
import {
  AI_ENDPOINT_APIS,
  AI_NOT_CONFIGURED,
  AI_THINKING_LEVELS,
  BUILTIN_AGENT_ID,
  CUSTOM_AGENT_ID,
  type AcpAgentProfile,
  type AcpRegistryRuntime,
  type AiConfigStatus,
  type CustomProviderEndpoint,
  type ModelRef,
  type TestAiConnectionResult,
} from '@evidence/desktop-contracts/aiConfig';
import { z } from 'zod';
import {
  isHttpsUrl,
  ACP_ENV_CREDENTIAL,
  agentSettingsSchema,
  readCustomEnv,
  registryAgentId,
  selectAgentSchema,
  type AgentSettings,
} from './acp/registrySchema.js';
import { AcpRegistryService } from './acp/registry.js';
import { createAcpLaunchResolver } from './acp/launchResolver.js';
import { AiCredentialStore, type CredentialCipher } from './credentialStore.js';
import {
  AgentLaunchUnavailableError,
  type AgentLaunchSelection,
} from '@evidence/runtime/native';
import { createLocalConfig } from '../config/index.js';

type Model = Parameters<ModelRuntime['completeSimple']>[0];
const confirmRegistrySource =
  '请在 ACP 目录重新确认启动方式，或配置自定义 CLI 命令。';
const registryEntryUnavailable =
  '所选助手不在当前 ACP 目录中，请刷新列表或重新选择助手。';
const matches = (model: Model, ref: ModelRef) =>
  model.provider === ref.providerId && model.id === ref.modelId;
const id = z.string().trim().min(1).max(512);
const providerId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,95}$/)
  .refine((value) => value !== 'constructor' && value !== 'prototype');
const key = z
  .string()
  .trim()
  .max(16384)
  .refine((value) => !/[\r\n\0]/.test(value));
const validEndpoint = (value: string) => {
  try {
    const url = new URL(value);
    return (
      ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
};
const endpointFields = {
  name: id.max(120),
  api: z.enum(AI_ENDPOINT_APIS),
};
const endpointSchema = z
  .object({
    ...endpointFields,
    id: providerId,
    baseURL: z.string().trim().max(2048).refine(validEndpoint),
    modelIds: z
      .array(id)
      .min(1)
      .max(100)
      .transform((models) => [...new Set(models)]),
  })
  .strict();
const modelsSchema = z
  .object({
    providers: z.record(
      providerId,
      z
        .object({
          ...endpointFields,
          baseUrl: z.string().refine(validEndpoint),
          models: z.array(z.object({ id }).strict()).min(1),
        })
        .strict(),
    ),
  })
  .strict();
const selectionSchema = z
  .object({
    providerId,
    modelId: id,
    thinkingLevel: z.enum(AI_THINKING_LEVELS).optional(),
  })
  .strict();
const testSchema = selectionSchema
  .omit({ thinkingLevel: true })
  .extend({ apiKey: key.optional(), endpoint: endpointSchema.optional() })
  .strict();
const credentialSchema = z
  .object({ providerId, apiKey: key.nullable() })
  .strict();

function parse<T>(schema: z.ZodType<T>, input: unknown, error: string) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error(error);
  return parsed.data;
}

const toPiProvider = (endpoint: CustomProviderEndpoint) => ({
  name: endpoint.name,
  api: endpoint.api,
  baseUrl: endpoint.baseURL.replace(/\/+$/, ''),
  models: endpoint.modelIds.map((id) => ({ id })),
});

function localKey(endpoint?: CustomProviderEndpoint) {
  if (
    endpoint &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(
      new URL(endpoint.baseURL).hostname,
    )
  )
    return 'evidence-local';
  return undefined;
}

const thinkingLevel = (model: Model, settings: SettingsManager) =>
  clampThinkingLevel(
    model,
    settings.getModelThinkingLevel(model.provider, model.id) ??
      settings.getDefaultThinkingLevel() ??
      'off',
  );

function connectionError(message: string) {
  if (
    /\b401\b|\b403\b|unauthorized|authentication|invalid.?api.?key/i.test(
      message,
    )
  )
    return '认证失败，请检查 API Key 及其模型权限。';
  if (/\b404\b|not found/i.test(message))
    return '找不到模型或接口，请核对模型 ID 和端点 URL。';
  return '连接失败，请检查模型、端点和网络。';
}

const connectionProbe: Tool = {
  name: 'evidence_connection_test',
  description: 'Report that the model connection test passed.',
  parameters: {
    type: 'object',
    properties: { status: { type: 'string', enum: ['ok'] } },
    required: ['status'],
    additionalProperties: false,
  },
};

// Return promptly even if a transport ignores cancellation. The caller receives
// the response only if it arrives before cancellation.
const abortable = async <T>(
  signal: AbortSignal,
  work: () => Promise<T>,
): Promise<T> => {
  signal.throwIfAborted();
  let onAbort: () => void = () => undefined;
  const cancelled = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([cancelled, work()]);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
};

type Registry = Pick<
  AcpRegistryService,
  'getCatalog' | 'refresh' | 'onUpdated'
>;
interface AiConfigurationOptions {
  agentDir: string;
  cipher?: CredentialCipher;
  cliEntry?: string;
  connectionTimeoutMs?: number;
  environmentReady?: Promise<void>;
  version?: string;
  registry?: Registry;
}
class AiConfigService {
  private state?: ReturnType<AiConfigService['readBuiltin']>;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly credentials: AiCredentialStore;
  private readonly agentsStore;
  private readonly modelsStore;
  private readonly registry: Registry;

  constructor(private readonly options: AiConfigurationOptions) {
    this.registry =
      options.registry ?? new AcpRegistryService(options.agentDir);
    this.agentsStore = createLocalConfig(
      this.file('agents.json'),
      agentSettingsSchema,
      { activeAgentId: BUILTIN_AGENT_ID },
    );
    this.modelsStore = createLocalConfig(
      this.file('models.json'),
      modelsSchema,
      { providers: {} },
    );
    this.credentials = new AiCredentialStore(
      this.file('credentials.json'),
      options.cipher,
    );
  }

  private file(name: string) {
    return path.join(this.options.agentDir, name);
  }
  private async readAgents() {
    return this.agentsStore.read();
  }
  private async readEndpoints() {
    return this.modelsStore.read();
  }
  private async readSettings() {
    const { SettingsManager } = await import('@earendil-works/pi-coding-agent');
    const settings = SettingsManager.create(
      this.options.agentDir,
      this.options.agentDir,
      { projectTrusted: false },
    );
    if (settings.drainErrors().length) throw new Error('无法读取 Pi 设置。');
    return settings;
  }

  private async readBuiltin() {
    await this.options.environmentReady;
    const [settings, { providers }, stored] = await Promise.all([
      this.readSettings(),
      this.readEndpoints(),
      this.credentials.read(),
    ]);
    const customEndpoints = Object.entries(providers).map(
      ([id, provider]): CustomProviderEndpoint => ({
        id,
        name: provider.name,
        api: provider.api,
        baseURL: provider.baseUrl,
        modelIds: provider.models.map(({ id }) => id),
      }),
    );
    const keys = Object.fromEntries(
      Object.entries(stored).filter(([id]) => id !== ACP_ENV_CREDENTIAL),
    );
    for (const endpoint of customEndpoints) {
      const placeholder = localKey(endpoint);
      if (placeholder && !keys[endpoint.id]) keys[endpoint.id] = placeholder;
    }
    const runtime = await createIsolatedPiModelRuntime(
      this.options.agentDir,
      keys,
    );
    if (runtime.getError()) throw new Error('无法加载 Pi 模型配置。');
    const available = runtime.getAvailableSnapshot();
    const saved = available.find(
      ({ provider, id }) =>
        provider === settings.getDefaultProvider() &&
        id === settings.getDefaultModel(),
    );
    return {
      runtime,
      settings,
      customEndpoints,
      stored,
      keys,
      saved,
      model: saved ?? available[0],
    };
  }

  private load() {
    return (this.state ??= this.readBuiltin());
  }
  private serialize<T>(action: () => Promise<T>) {
    const work = this.queue.then(action);
    this.queue = work.catch(() => undefined);
    return work;
  }

  reload() {
    return this.serialize(async () => {
      this.state = undefined;
    });
  }

  private async requireBuiltin() {
    const state = await this.load().catch(() => undefined);
    if (!state?.model)
      throw new Error(
        `${AI_NOT_CONFIGURED}: 请在 AI 配置中设置内置模型及 API Key。`,
      );
    return { ...state, model: state.model };
  }

  async getStatus(): Promise<AiConfigStatus> {
    await this.queue;
    const errors: string[] = [];
    const [config, builtin, customEnv, catalog] = await Promise.all([
      this.readAgents().catch((): AgentSettings => {
        errors.push('无法读取本地 CLI 助手配置。');
        return { activeAgentId: BUILTIN_AGENT_ID };
      }),
      this.load().catch(() => {
        errors.push('无法读取模型服务配置，请检查配置文件与权限。');
        return undefined;
      }),
      this.credentials
        .read()
        .then((keys) => readCustomEnv(keys[ACP_ENV_CREDENTIAL]))
        .catch(() => ({})),
      this.registry.getCatalog(),
    ]);
    await this.options.environmentReady;
    const resolver = createAcpLaunchResolver();
    const { activeAgentId, registryRuntime } = config;
    const [custom, registryAgents] = await Promise.all([
      resolver.custom(config.custom),
      Promise.all(
        catalog.agents.map(async (entry): Promise<AcpAgentProfile> => {
          const selected =
            entry.id === activeAgentId ? registryRuntime : undefined;
          const {
            launch,
            launchHint,
            registryRuntime: resolvedRuntime,
          } = await resolver.registry(entry, selected);
          const { id, name, description, license, repository, icon, version } =
            entry;
          return {
            registryRuntime: selected ?? resolvedRuntime,
            launchHint,
            runnable: Boolean(launch),
            id,
            name,
            description,
            license,
            repository,
            version,
            iconUrl: icon,
            source: 'registry',
            kind: 'external',
            supportsMcpPassthrough: true,
            command: launch?.command,
            args: launch?.args,
          };
        }),
      ),
    ]);
    const agents: AcpAgentProfile[] = [
      {
        id: BUILTIN_AGENT_ID,
        name: '内置 Pi',
        source: 'builtin',
        kind: 'builtin',
        runnable: builtin?.model !== undefined,
        supportsMcpPassthrough: true,
      },
      ...registryAgents,
      {
        id: CUSTOM_AGENT_ID,
        name: '自定义命令',
        source: 'custom',
        kind: 'external',
        runnable: Boolean(custom),
        launchHint:
          config.custom && !custom
            ? '未检测到命令，请检查可执行文件路径。'
            : undefined,
        supportsMcpPassthrough: true,
        ...config.custom,
        envNames: Object.keys(customEnv),
      },
    ];
    const model = builtin?.model;
    let isConfigured = false;
    let notice: string | undefined;
    if (activeAgentId === BUILTIN_AGENT_ID) {
      isConfigured = model !== undefined;
      if (builtin && !builtin.saved && builtin.settings.getDefaultModel())
        notice = '已保存的模型不可用，请检查该提供商的 API Key 和模型选项。';
    } else if (activeAgentId === CUSTOM_AGENT_ID) {
      isConfigured = Boolean(custom);
      if (!custom) notice = '无法启动自定义命令，请检查可执行文件路径。';
    } else if (!registryRuntime) {
      notice = confirmRegistrySource;
    } else {
      const active = registryAgents.find(({ id }) => id === activeAgentId);
      isConfigured = active?.runnable === true;
      if (!active) notice = registryEntryUnavailable;
      else if (active.launchHint)
        notice = `${active.launchHint} 恢复该运行时或重新选择助手。`;
    }
    return {
      isConfigured,
      builtinConfigured: model !== undefined,
      activeAgentId,
      agents,
      registry: catalog.status,
      activeProviderId: model?.provider ?? null,
      activeModelId: model?.id ?? null,
      activeModelName: model?.name ?? null,
      thinkingLevel:
        model && builtin ? thinkingLevel(model, builtin.settings) : 'off',
      availableModels:
        builtin?.runtime.getModels().map((entry) => ({
          provider: entry.provider,
          id: entry.id,
          name: entry.name,
          thinkingLevels: getSupportedThinkingLevels(entry),
        })) ?? [],
      providerCredentials:
        builtin?.runtime
          .getProviders()
          .filter(({ id }) => builtin.runtime.getModels(id).length > 0)
          .map(({ id: providerId }) => {
            const apiKey = builtin.stored[providerId];
            const envVarName =
              findEnvKeys(providerId)?.[0] ??
              (providerId === 'google' &&
              process.env.GOOGLE_GENERATIVE_AI_API_KEY
                ? 'GOOGLE_GENERATIVE_AI_API_KEY'
                : undefined);
            return {
              providerId,
              hasStoredKey: Boolean(apiKey),
              maskedKey: apiKey
                ? `••••${apiKey.length > 8 ? apiKey.slice(-4) : ''}`
                : undefined,
              hasEnvKey: envVarName !== undefined,
              envVarName,
            };
          }) ?? [],
      customEndpoints: builtin?.customEndpoints ?? [],
      credentialsPersisted: this.options.cipher !== undefined,
      notice,
      error: errors.length ? errors.join(' ') : undefined,
    };
  }

  saveProviderKey(input: unknown) {
    const request = parse(credentialSchema, input, '无效的提供商或 API Key。');
    return this.serialize(async () => {
      if (request.apiKey === '') return;
      if (!(await this.load()).runtime.getProvider(request.providerId))
        throw new Error('请先添加该提供商。');
      await this.credentials.save(request.providerId, request.apiKey);
      this.state = undefined;
    });
  }

  saveCustomEndpoint(input: unknown) {
    const endpoint = parse(
      endpointSchema,
      input,
      '请填写有效的提供商 ID、模型 ID 和端点 URL。',
    );
    return this.serialize(async () => {
      const [{ providers }, { runtime }] = await Promise.all([
        this.readEndpoints(),
        this.load(),
      ]);
      if (
        !Object.hasOwn(providers, endpoint.id) &&
        runtime.getProvider(endpoint.id)
      )
        throw new Error('此提供商 ID 已被内置提供商使用。');
      this.modelsStore.save({
        providers: { ...providers, [endpoint.id]: toPiProvider(endpoint) },
      });
      this.state = undefined;
    });
  }

  deleteCustomEndpoint(input: unknown) {
    const id = parse(providerId, input, '无效的自定义提供商 ID。');
    return this.serialize(async () => {
      const { providers } = await this.readEndpoints();
      if (!Object.hasOwn(providers, id)) return;
      await this.credentials.save(id, null);
      this.state = undefined;
      delete providers[id];
      this.modelsStore.save({ providers });
    });
  }

  selectModel(input: unknown) {
    const request = parse(selectionSchema, input, '无效的 Pi 模型选项。');
    return this.serialize(async () => {
      const { runtime } = await this.load();
      const settings = await this.readSettings();
      const model = runtime
        .getAvailableSnapshot()
        .find((entry) => matches(entry, request));
      if (!model)
        throw new Error('所选 Pi 模型不可用，请配置该提供商的 API Key。');
      const level = request.thinkingLevel;
      if (
        level !== undefined &&
        !getSupportedThinkingLevels(model).includes(level)
      )
        throw new Error('所选 Pi 模型不支持此思考级别。');
      settings.setDefaultModelAndProvider(model.provider, model.id);
      if (level !== undefined)
        settings.setModelThinkingLevel(model.provider, model.id, level);
      await settings.flush();
      if (settings.drainErrors().length) throw new Error('无法保存 Pi 设置。');
      this.state = undefined;
    });
  }

  selectAgent(input: unknown) {
    const { agentId, profile, registryRuntime } = parse(
      selectAgentSchema,
      input,
      '无效的 ACP Agent 配置。',
    );
    return this.serialize(async () => {
      const agents = await this.readAgents();
      if (profile && agentId !== CUSTOM_AGENT_ID)
        throw new Error('只有自定义 Agent 支持修改命令。');
      if (agentId === BUILTIN_AGENT_ID || agentId === CUSTOM_AGENT_ID) {
        if (registryRuntime) throw new Error('此助手不使用目录启动方式。');
        if (
          agentId === CUSTOM_AGENT_ID &&
          !(await this.customLaunch(profile ?? agents.custom, profile?.env))
        )
          throw new Error('未检测到自定义命令，请检查可执行文件路径。');
      } else {
        await this.requireRegistryLaunch(agentId, registryRuntime);
      }
      if (profile) {
        const { env, ...publicProfile } = profile;
        if (env)
          await this.credentials.save(ACP_ENV_CREDENTIAL, JSON.stringify(env));
        agents.custom = publicProfile;
      }
      this.agentsStore.save({
        ...agents,
        activeAgentId: agentId,
        registryRuntime,
      });
    });
  }

  onRegistryUpdated(listener: () => void) {
    return this.registry.onUpdated(listener);
  }

  refreshRegistry() {
    return this.registry.refresh();
  }

  private async findRegistryAgent(agentId: string) {
    return (await this.registry.getCatalog()).agents.find(
      ({ id }) => id === agentId,
    );
  }

  private async requireRegistryLaunch(
    agentId: string,
    runtime?: AcpRegistryRuntime,
  ) {
    if (!runtime)
      throw new AgentLaunchUnavailableError(agentId, confirmRegistrySource);
    const entry = await this.findRegistryAgent(agentId);
    if (!entry)
      throw new AgentLaunchUnavailableError(agentId, registryEntryUnavailable);
    await this.options.environmentReady;
    const result = await createAcpLaunchResolver().registry(entry, runtime);
    if (!result.launch)
      throw new AgentLaunchUnavailableError(agentId, result.launchHint);
    return result.launch;
  }

  private async customLaunch(
    profile: AgentSettings['custom'],
    env?: Record<string, string>,
  ) {
    await this.options.environmentReady;
    return createAcpLaunchResolver().custom(
      profile,
      env ?? (await this.customEnv()),
    );
  }

  async repositoryFor(input: unknown) {
    const agentId = parse(registryAgentId, input, '无效的 ACP 助手 ID。');
    const url = (await this.findRegistryAgent(agentId))?.repository;
    return url && isHttpsUrl(url) ? url : undefined;
  }

  async resolveLaunchSpec(
    sessionDirectory: string,
  ): Promise<AgentLaunchSelection> {
    await this.queue;
    const agents = await this.readAgents();
    const { activeAgentId: agentId } = agents;
    if (agentId !== BUILTIN_AGENT_ID) {
      const custom = agentId === CUSTOM_AGENT_ID;
      const launch = custom
        ? await this.customLaunch(agents.custom)
        : await this.requireRegistryLaunch(agentId, agents.registryRuntime);
      if (!launch)
        throw new AgentLaunchUnavailableError(
          agentId,
          '无法启动自定义命令，请检查可执行文件路径。',
        );
      return {
        agentId,
        launch,
        supportsMcpPassthrough:
          !custom || (agents.custom?.supportsMcpPassthrough ?? true),
      };
    }
    const { model, settings, keys } = await this.requireBuiltin();
    const { agentDir, cliEntry } = this.options;
    if (!cliEntry) throw new Error('随包 CLI ACP 启动入口缺失。');
    const config: BuiltinPiLaunchConfig = {
      providerId: model.provider,
      modelId: model.id,
      thinkingLevel: thinkingLevel(model, settings),
      sessionDirectory,
      apiKey: keys[model.provider],
    };
    const launch = {
      command: process.execPath,
      args: [cliEntry, 'acp', '--stdio'],
      env: {
        ...Object.fromEntries(
          [
            'HOME',
            'USERPROFILE',
            'PATH',
            'SystemRoot',
            'TMP',
            'TEMP',
            'TMPDIR',
            'LANG',
            'LC_ALL',
            'NODE_EXTRA_CA_CERTS',
            ...(findEnvKeys(model.provider) ?? []),
            ...(model.provider === 'google'
              ? ['GOOGLE_GENERATIVE_AI_API_KEY']
              : []),
          ]
            .filter((name) => process.env[name] !== undefined)
            .map((name) => [name, process.env[name]]),
        ),
        ELECTRON_RUN_AS_NODE: '1',
        PI_CODING_AGENT_DIR: agentDir,
        [PI_AGENT_DIR_ENV]: agentDir,
        [AI_HARNESS_CONFIG_ENV]: JSON.stringify(config),
      },
    };
    return { agentId: BUILTIN_AGENT_ID, launch, supportsMcpPassthrough: true };
  }

  private async customEnv() {
    return readCustomEnv((await this.credentials.read())[ACP_ENV_CREDENTIAL]);
  }

  async testAgentHandshake(input: unknown): Promise<TestAiConnectionResult> {
    const started = Date.now();
    try {
      const { agentId, profile, registryRuntime } = parse(
        selectAgentSchema,
        input,
        '无效的 ACP Agent 配置。',
      );
      await this.queue;
      let launch;
      if (agentId === CUSTOM_AGENT_ID && !registryRuntime) {
        launch = await this.customLaunch(
          profile ?? (await this.readAgents()).custom,
          profile?.env,
        );
      } else if (
        agentId !== BUILTIN_AGENT_ID &&
        agentId !== CUSTOM_AGENT_ID &&
        !profile
      ) {
        launch = await this.requireRegistryLaunch(agentId, registryRuntime);
      }
      if (!launch)
        return {
          success: false,
          error: '未检测到命令，请检查可执行文件路径。',
        };
      await testAcpHandshake(
        launch,
        this.options.agentDir,
        this.options.connectionTimeoutMs ?? 10_000,
        this.options.version,
      );
      return { success: true, latencyMs: Date.now() - started };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof AgentLaunchUnavailableError
            ? error.message
            : '无法连接本地 CLI 助手，请检查启动命令与登录状态。',
      };
    }
  }

  async testConnection(input: unknown): Promise<TestAiConnectionResult> {
    const started = Date.now();
    const signal = AbortSignal.timeout(
      this.options.connectionTimeoutMs ?? 15_000,
    );
    try {
      const request = parse(testSchema, input, '无效的连接测试参数。');
      await this.queue;
      const state = await this.load();
      let runtime = state.runtime;
      if (request.endpoint || request.apiKey) {
        const endpoint = request.endpoint;
        if (
          endpoint &&
          (endpoint.id !== request.providerId ||
            (!state.customEndpoints.some(({ id }) => id === endpoint.id) &&
              state.runtime.getProvider(endpoint.id)))
        )
          return {
            success: false,
            error: '自定义端点的提供商 ID 无效或已被内置使用。',
          };
        const apiKey =
          request.apiKey ||
          state.stored[request.providerId] ||
          localKey(endpoint);
        const keys = { ...state.keys };
        if (apiKey) keys[request.providerId] = apiKey;
        else if (endpoint) delete keys[request.providerId];
        runtime = await createIsolatedPiModelRuntime(
          this.options.agentDir,
          keys,
        );
        if (endpoint) {
          const provider = toPiProvider(endpoint);
          runtime.registerProvider(endpoint.id, {
            ...provider,
            models: provider.models.map(({ id }) => ({
              id,
              name: id,
              reasoning: false,
              input: ['text'],
              contextWindow: 128000,
              maxTokens: 16384,
              cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
            })),
          });
        }
      }
      const model = runtime
        .getModels(request.providerId)
        .find((entry) => matches(entry, request));
      if (!model)
        return { success: false, error: '找不到选定的模型，请检查模型 ID。' };
      if (!(await runtime.getAuth(model)))
        return {
          success: false,
          error: '请输入此提供商的 API Key，或配置对应环境变量。',
        };
      const response = await abortable(signal, () =>
        runtime.completeSimple(
          model,
          {
            messages: [
              {
                role: 'user',
                content: `Call ${connectionProbe.name} with status "ok".`,
                timestamp: Date.now(),
              },
            ],
            tools: [connectionProbe],
          },
          { maxTokens: 128, signal },
        ),
      );
      if (response.stopReason !== 'toolUse' && response.stopReason !== 'stop')
        return {
          success: false,
          error: connectionError(response.errorMessage ?? ''),
        };
      if (
        !response.content.some(
          (part) =>
            part.type === 'toolCall' &&
            part.name === connectionProbe.name &&
            part.arguments.status === 'ok',
        )
      )
        return {
          success: false,
          error: '模型已响应，但未完成工具调用。请检查模型和端点的兼容性。',
        };
      return { success: true, latencyMs: Date.now() - started };
    } catch (error) {
      return {
        success: false,
        error: signal.aborted
          ? '连接超时，请检查端点和网络。'
          : connectionError(error instanceof Error ? error.message : ''),
      };
    }
  }
}

export type AiConfiguration = Pick<
  AiConfigService,
  | 'getStatus'
  | 'reload'
  | 'selectModel'
  | 'saveProviderKey'
  | 'saveCustomEndpoint'
  | 'deleteCustomEndpoint'
  | 'selectAgent'
  | 'testConnection'
  | 'testAgentHandshake'
  | 'refreshRegistry'
  | 'onRegistryUpdated'
  | 'repositoryFor'
  | 'resolveLaunchSpec'
>;
export function createAiConfiguration(
  options: AiConfigurationOptions,
): AiConfiguration {
  return new AiConfigService(options);
}
