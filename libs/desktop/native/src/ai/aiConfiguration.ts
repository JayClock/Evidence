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
  createIsolatedPiModelRuntime,
  type BuiltinPiLaunchConfig,
} from '@evidence/agent';
import {
  AI_NOT_CONFIGURED,
  type AiConfigStatus,
  type CustomProviderEndpoint,
  type ModelRef,
  type TestAiConnectionResult,
} from '@evidence/desktop-contracts/aiConfig';
import {
  customEndpointSchema,
  modelSelectionSchema,
  providerIdSchema,
  providerKeySchema,
  validEndpoint,
} from '@evidence/desktop-contracts/aiConfigSchema';
import { z } from 'zod';
import { AiCredentialStore, type CredentialCipher } from './credentialStore.js';
import { createLocalConfig } from '../config/index.js';

type Model = Parameters<ModelRuntime['completeSimple']>[0];
const matches = (model: Model, ref: ModelRef) =>
  model.provider === ref.providerId && model.id === ref.modelId;
const endpointFields = customEndpointSchema.pick({
  name: true,
  api: true,
}).shape;
const modelId = modelSelectionSchema.shape.modelId;
const modelsSchema = z
  .object({
    providers: z.record(
      providerIdSchema,
      z
        .object({
          ...endpointFields,
          baseUrl: z.string().refine(validEndpoint),
          models: z.array(z.strictObject({ id: modelId })).min(1),
        })
        .strict(),
    ),
  })
  .strict();
const testSchema = modelSelectionSchema.omit({ thinkingLevel: true }).extend({
  apiKey: providerKeySchema.optional(),
  endpoint: customEndpointSchema.optional(),
});
const credentialSchema = z.strictObject({
  providerId: providerIdSchema,
  apiKey: providerKeySchema.nullable(),
});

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

interface AiConfigurationOptions {
  agentDir: string;
  cipher?: CredentialCipher;
  connectionTimeoutMs?: number;
  environmentReady?: Promise<void>;
}
interface PiModelState {
  runtime: ModelRuntime;
  settings: SettingsManager;
  customEndpoints: CustomProviderEndpoint[];
  stored: Record<string, string>;
  keys: Record<string, string>;
  saved?: Model;
  model?: Model;
}

class AiConfigService {
  private state?: Promise<PiModelState>;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly credentials: AiCredentialStore;
  private readonly modelsStore;

  constructor(private readonly options: AiConfigurationOptions) {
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

  private async readModels(): Promise<PiModelState> {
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
    const keys = { ...stored };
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
    return (this.state ??= this.readModels());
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

  async getStatus(): Promise<AiConfigStatus> {
    await this.queue;
    const state = await this.load().catch(() => undefined);
    const model = state?.model;
    return {
      isConfigured: model !== undefined,
      activeProviderId: model?.provider ?? null,
      activeModelId: model?.id ?? null,
      activeModelName: model?.name ?? null,
      thinkingLevel:
        model && state ? thinkingLevel(model, state.settings) : 'off',
      availableModels:
        state?.runtime.getModels().map((entry) => ({
          provider: entry.provider,
          id: entry.id,
          name: entry.name,
          thinkingLevels: getSupportedThinkingLevels(entry),
        })) ?? [],
      providerCredentials:
        state?.runtime
          .getProviders()
          .filter(({ id }) => state.runtime.getModels(id).length > 0)
          .map(({ id: providerId }) => {
            const apiKey = state.stored[providerId];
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
      customEndpoints: state?.customEndpoints ?? [],
      credentialsPersisted: this.options.cipher !== undefined,
      notice:
        state && !state.saved && state.settings.getDefaultModel()
          ? '已保存的模型不可用，请检查该提供商的 API Key 和模型选项。'
          : undefined,
      error: state ? undefined : '无法读取模型服务配置，请检查配置文件与权限。',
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
      customEndpointSchema,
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
    const id = parse(providerIdSchema, input, '无效的自定义提供商 ID。');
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
    const request = parse(modelSelectionSchema, input, '无效的 Pi 模型选项。');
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

  async resolveLaunchSpec(
    sessionDirectory: string,
  ): Promise<BuiltinPiLaunchConfig> {
    await this.queue;
    const state = await this.load().catch(() => undefined);
    const model = state?.model;
    if (!model || !state)
      throw new Error(
        `${AI_NOT_CONFIGURED}: 请在 AI 配置中设置内置模型及 API Key。`,
      );
    return {
      agentDir: this.options.agentDir,
      providerId: model.provider,
      modelId: model.id,
      thinkingLevel: thinkingLevel(model, state.settings),
      apiKey: (await state.runtime.getAuth(model))?.auth.apiKey,
      sessionDirectory,
    };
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
  | 'testConnection'
  | 'resolveLaunchSpec'
>;
export function createAiConfiguration(
  options: AiConfigurationOptions,
): AiConfiguration {
  return new AiConfigService(options);
}
