import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  clampThinkingLevel,
  getSupportedThinkingLevels,
  normalizeContext,
  type AuthInteraction,
  type AuthResult,
  type OAuthCredential,
  type Tool,
} from '@earendil-works/pi-ai';
import { findEnvKeys } from '@earendil-works/pi-ai/compat';
import {
  CredentialSynchronizationError,
  type ModelRuntime,
  type SettingsManager,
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
  type ProviderCredentialStatus,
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
const subscriptionModelsSchema = z.array(modelId);
const subscriptionLabels: Record<string, string> = Object.assign(
  Object.create(null),
  {
    openai: 'ChatGPT',
    'github-copilot': 'GitHub Copilot',
    'kimi-coding': 'Kimi Code',
  },
);
const SUBSCRIPTION_UNAVAILABLE = '订阅授权不可用，请重新登录。';
const SUBSCRIPTION_MODEL_UNAVAILABLE = '所选模型不在当前订阅的可用模型中。';
const LAUNCH_UNAVAILABLE = `${AI_NOT_CONFIGURED}: 请在 AI 配置中选择可用模型并完成认证。`;
const modelsSchema = z
  .object({
    providers: z.record(
      providerIdSchema.refine((id) => !subscriptionLabels[id]),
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

const authenticationFailure = (message: string) =>
  /\b401\b|\b403\b|unauthorized|authentication|invalid.?api.?key/i.test(
    message,
  );

function connectionError(message: string, subscription?: boolean) {
  if (subscription && /\b429\b|rate.?limit|quota/i.test(message))
    return '订阅请求受到限流或额度限制，请稍后重试或检查订阅额度。';
  if (authenticationFailure(message)) {
    return subscription
      ? SUBSCRIPTION_UNAVAILABLE
      : '认证失败，请检查 API Key 及其模型权限。';
  }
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
  const { promise, reject } = Promise.withResolvers<never>();
  const onAbort = () => reject(signal.reason);
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    return await Promise.race([promise, work()]);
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
type SubscriptionStatus = NonNullable<ProviderCredentialStatus['subscription']>;
interface PiModelState {
  runtime: ModelRuntime;
  subscriptionRuntime?: ModelRuntime;
  settings: SettingsManager;
  customEndpoints: CustomProviderEndpoint[];
  keys: Record<string, string>;
  providers: ProviderCredentialStatus[];
  subscriptions: Map<string, SubscriptionStatus>;
  available: readonly Model[];
  saved?: Model;
  model?: Model;
}

function assertOfficialSubscriptionHost(providerId: string) {
  // Pi supports development overrides for Kimi OAuth, including its token
  // exchange endpoint. Never send an Evidence grant to a substituted host.
  if (providerId === 'kimi-coding') {
    const override =
      process.env.KIMI_CODE_OAUTH_HOST || process.env.KIMI_OAUTH_HOST;
    if (override && override.replace(/\/+$/, '') !== 'https://auth.kimi.com') {
      throw new Error('订阅登录不能使用自定义授权端点。');
    }
  }
}

class AiConfigService {
  private state?: Promise<PiModelState>;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly credentials: AiCredentialStore;
  private readonly modelsStore;
  private readonly deviceStore;
  private readonly logins = new Map<string, AbortController>();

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
    this.deviceStore = createLocalConfig(
      this.file('oauth-device.json'),
      z.strictObject({ deviceId: z.uuid().optional() }),
      {},
    );
  }

  private file(name: string) {
    return path.join(this.options.agentDir, name);
  }
  private getDeviceId() {
    const saved = this.deviceStore.read().deviceId;
    if (saved) return saved;
    const deviceId = randomUUID();
    this.deviceStore.save({ deviceId });
    return deviceId;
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
    const { providers } = this.modelsStore.read();
    const settings = await this.readSettings();
    const customEndpoints = Object.entries(providers).map(
      ([id, provider]): CustomProviderEndpoint => ({
        id,
        name: provider.name,
        api: provider.api,
        baseURL: provider.baseUrl,
        modelIds: provider.models.map(({ id }) => id),
      }),
    );
    const keys: Record<string, string> = {};
    for (const endpoint of customEndpoints) {
      const placeholder = localKey(endpoint);
      if (placeholder && !(await this.credentials.read(endpoint.id))) {
        keys[endpoint.id] = placeholder;
      }
    }
    const runtime = await createIsolatedPiModelRuntime(
      this.options.agentDir,
      keys,
      this.credentials,
    );
    if (runtime.getError()) throw new Error('无法加载 Pi 模型配置。');
    const subscriptions = new Map<string, SubscriptionStatus>();
    const providerStatuses: ProviderCredentialStatus[] = [];
    let hasSelectedSubscription = false;
    let hasConnectedSubscription = false;
    for (const { id: providerId, auth } of runtime.getProviders()) {
      const label = subscriptionLabels[providerId];
      const selection = label
        ? this.credentials.subscription(providerId)
        : undefined;
      const supported = auth.oauth?.isSubscription === true;
      if (
        !(label && (supported || selection)) &&
        !runtime.getModels(providerId).length
      ) {
        continue;
      }
      const stored = await this.credentials.read(providerId);
      let subscription: SubscriptionStatus | undefined;
      if (label && (supported || selection)) {
        subscription = {
          label,
          selected: selection !== undefined,
          state:
            !supported || selection === 'expired'
              ? 'expired'
              : selection === 'connected' && stored?.type === 'oauth'
                ? 'connected'
                : 'signed-out',
        };
        subscriptions.set(providerId, subscription);
        hasSelectedSubscription ||= subscription.selected;
        hasConnectedSubscription ||= subscription.state === 'connected';
      }
      const apiKey =
        !selection && stored?.type === 'api_key' ? stored.key : undefined;
      const envVarName =
        findEnvKeys(providerId)?.[0] ??
        (providerId === 'google' && process.env.GOOGLE_GENERATIVE_AI_API_KEY
          ? 'GOOGLE_GENERATIVE_AI_API_KEY'
          : undefined);
      providerStatuses.push({
        providerId,
        hasStoredKey: Boolean(apiKey),
        maskedKey: apiKey
          ? `••••${apiKey.length > 8 ? apiKey.slice(-4) : ''}`
          : undefined,
        hasEnvKey: envVarName !== undefined,
        envVarName,
        subscription: supported ? subscription : undefined,
      });
    }
    const available = runtime
      .getAvailableSnapshot()
      .filter(
        ({ provider }) =>
          !subscriptions.get(provider)?.selected &&
          !runtime.isUsingOAuth(provider),
      );
    // No models.json, endpoint overrides, or saved model cache may participate
    // in a subscription request. Both SDK runtimes share this credential store.
    const subscriptionRuntime = hasConnectedSubscription
      ? await createIsolatedPiModelRuntime(undefined, {}, this.credentials)
      : undefined;
    if (subscriptionRuntime) {
      for (const model of subscriptionRuntime.getAvailableSnapshot()) {
        if (
          subscriptions.get(model.provider)?.state === 'connected' &&
          subscriptionRuntime.isUsingSubscription(model.provider)
        ) {
          available.push(model);
        }
      }
    }
    const defaultProvider = settings.getDefaultProvider();
    const defaultModel = settings.getDefaultModel();
    const saved = available.find(
      ({ provider, id }) => provider === defaultProvider && id === defaultModel,
    );
    let model = saved;
    // Do not fall back to a billed model when the chosen subscription has
    // been disconnected or its saved model is no longer eligible.
    if (
      !model &&
      !(defaultProvider && this.credentials.subscription(defaultProvider))
    ) {
      model = hasSelectedSubscription
        ? available.find(
            ({ provider }) => subscriptions.get(provider)?.selected,
          )
        : available[0];
    }
    return {
      runtime,
      subscriptionRuntime,
      settings,
      customEndpoints,
      keys,
      providers: providerStatuses,
      subscriptions,
      available,
      saved,
      model,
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
      this.credentials.reload();
      this.state = undefined;
    });
  }

  async settleCredentialWrites(): Promise<void> {
    const state = await this.state?.catch(() => undefined);
    await Promise.all([
      state?.runtime.settleCredentialWrites(),
      state?.subscriptionRuntime?.settleCredentialWrites(),
      this.credentials.settleCredentialWrites(),
    ]);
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
        state?.providers.flatMap(({ providerId }) => {
          const models = state.subscriptions.get(providerId)?.selected
            ? state.available.filter(({ provider }) => provider === providerId)
            : state.runtime.getModels(providerId);
          return models.map((entry) => ({
            provider: entry.provider,
            id: entry.id,
            name: entry.name,
            thinkingLevels: getSupportedThinkingLevels(entry),
          }));
        }) ?? [],
      providerCredentials: state?.providers ?? [],
      customEndpoints: state?.customEndpoints ?? [],
      credentialsPersisted: this.options.cipher !== undefined,
      notice:
        state && !state.saved && state.settings.getDefaultModel()
          ? state.subscriptions.get(state.settings.getDefaultProvider() ?? '')
              ?.selected
            ? '已保存的模型在当前订阅中不可用，请检查登录状态和可用模型。'
            : '已保存的模型不可用，请检查该提供商的 API Key 和模型选项。'
          : undefined,
      error: state ? undefined : '无法读取模型服务配置，请检查配置文件与权限。',
    };
  }

  saveProviderKey(input: unknown) {
    const request = parse(credentialSchema, input, '无效的提供商或 API Key。');
    if (request.apiKey === '') return Promise.resolve();
    this.logins.get(request.providerId)?.abort();
    return this.serialize(async () => {
      if (!(await this.load()).runtime.getProvider(request.providerId))
        throw new Error('请先添加该提供商。');
      await this.credentials.setApiKey(request.providerId, request.apiKey);
      this.state = undefined;
    });
  }

  async loginSubscription(
    providerId: string,
    interaction: AuthInteraction,
  ): Promise<void> {
    if (!subscriptionLabels[providerId])
      throw new Error('此提供商不支持订阅登录。');
    const controller = new AbortController();
    const signal = interaction.signal
      ? AbortSignal.any([interaction.signal, controller.signal])
      : controller.signal;
    this.logins.get(providerId)?.abort();
    this.logins.set(providerId, controller);
    let runtime: ModelRuntime | undefined;
    try {
      // Stage the SDK login in its own runtime. The existing key/grant remains
      // usable while the browser is open and survives cancellation or failure.
      await this.options.environmentReady;
      signal.throwIfAborted();
      assertOfficialSubscriptionHost(providerId);
      runtime = await createIsolatedPiModelRuntime();
      if (
        runtime.getProvider(providerId)?.auth.oauth?.isSubscription !== true
      ) {
        throw new Error('此提供商不支持订阅登录。');
      }
      const credential = await runtime.login(
        providerId,
        'oauth',
        {
          signal,
          prompt: interaction.prompt.bind(interaction),
          notify: interaction.notify.bind(interaction),
          catchRedirect: interaction.catchRedirect?.bind(interaction),
        },
        {
          getDeviceId: () => this.getDeviceId(),
          agentName: 'Evidence Modeling',
        },
      );
      if (credential.type !== 'oauth' || credential.expires <= Date.now()) {
        throw new Error(SUBSCRIPTION_UNAVAILABLE);
      }
      await this.serialize(async () => {
        signal.throwIfAborted();
        await this.credentials.connectSubscription(
          providerId,
          credential,
          signal,
        );
        this.state = undefined;
      });
    } catch {
      if (signal.aborted) throw new Error('已取消订阅登录。');
      throw new Error('订阅登录未完成，请重试。');
    } finally {
      if (this.logins.get(providerId) === controller)
        this.logins.delete(providerId);
      await runtime?.dispose();
    }
  }

  logoutSubscription(providerId: string): Promise<void> {
    this.logins.get(providerId)?.abort();
    return this.serialize(async () => {
      const { runtime, subscriptionRuntime } = await this.load();
      const authRuntime = subscriptionRuntime ?? runtime;
      if (
        !subscriptionLabels[providerId] ||
        authRuntime.getProvider(providerId)?.auth.oauth?.isSubscription !== true
      ) {
        throw new Error('此提供商不支持订阅登录。');
      }
      try {
        await authRuntime.logout(providerId);
      } catch (error) {
        // The SDK deletes the credential before recomputing its model snapshot.
        if (!(error instanceof CredentialSynchronizationError)) {
          throw new Error('无法断开订阅，请重试。');
        }
      } finally {
        this.state = undefined;
      }
    });
  }

  private expireSubscription(state: PiModelState, providerId: string) {
    return this.serialize(async () => {
      if (this.state && (await this.state) === state) {
        await this.credentials.expireSubscription(providerId);
        this.state = undefined;
      }
    });
  }

  private async refreshSubscription(
    state: PiModelState,
    model: Model,
    signal?: AbortSignal,
  ) {
    const providerId = model.provider;
    const runtime = state.subscriptionRuntime;
    if (
      !runtime ||
      state.subscriptions.get(providerId)?.state !== 'connected'
    ) {
      throw new Error(SUBSCRIPTION_UNAVAILABLE);
    }
    let auth: AuthResult | undefined;
    let credential: OAuthCredential;
    try {
      assertOfficialSubscriptionHost(providerId);
      auth = await runtime.getAuth(model, { signal });
      const stored = await this.credentials.read(providerId, { signal });
      if (
        auth?.source !== 'OAuth' ||
        stored?.type !== 'oauth' ||
        stored.expires <= Date.now()
      ) {
        throw new Error(SUBSCRIPTION_UNAVAILABLE);
      }
      credential = stored;
    } catch {
      if (!signal?.aborted) await this.expireSubscription(state, providerId);
      throw new Error(SUBSCRIPTION_UNAVAILABLE);
    }
    // Refresh can change the model entitlement list (e.g. GitHub Copilot).
    const available = await runtime.getAvailable(providerId, { signal });
    await this.queue;
    if (!this.state || (await this.state) !== state) {
      throw new Error(SUBSCRIPTION_UNAVAILABLE);
    }
    const cached = state.available.filter(
      ({ provider }) => provider === providerId,
    );
    if (
      available.length !== cached.length ||
      available.some(({ id }, i) => cached[i]?.id !== id)
    ) {
      this.state = undefined;
    }
    if (!available.some(({ id }) => id === model.id)) {
      throw new Error(SUBSCRIPTION_MODEL_UNAVAILABLE);
    }
    return { auth, credential };
  }

  async resolveSubscription(providerId: string) {
    await this.queue;
    const state = await this.load().catch(() => undefined);
    const model = state?.model;
    if (
      !state ||
      model?.provider !== providerId ||
      !state.subscriptions.get(providerId)?.selected
    ) {
      throw new Error(SUBSCRIPTION_UNAVAILABLE);
    }
    const { credential } = await this.refreshSubscription(state, model);
    const { access, expires } = credential;
    const modelIds = subscriptionModelsSchema.safeParse(
      credential.availableModelIds,
    );
    return {
      access,
      expires,
      ...(modelIds.success && { availableModelIds: modelIds.data }),
    };
  }

  saveCustomEndpoint(input: unknown) {
    const endpoint = parse(
      customEndpointSchema,
      input,
      '请填写有效的提供商 ID、模型 ID 和端点 URL。',
    );
    return this.serialize(async () => {
      const { providers } = this.modelsStore.read();
      const { runtime } = await this.load();
      if (
        subscriptionLabels[endpoint.id] ||
        (!Object.hasOwn(providers, endpoint.id) &&
          runtime.getProvider(endpoint.id))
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
      const { providers } = this.modelsStore.read();
      if (!Object.hasOwn(providers, id)) return;
      await this.credentials.setApiKey(id, null);
      this.state = undefined;
      delete providers[id];
      this.modelsStore.save({ providers });
    });
  }

  selectModel(input: unknown) {
    const request = parse(modelSelectionSchema, input, '无效的 Pi 模型选项。');
    return this.serialize(async () => {
      const { available, subscriptions } = await this.load();
      const settings = await this.readSettings();
      const model = available.find((entry) => matches(entry, request));
      if (!model) {
        throw new Error(
          subscriptions.get(request.providerId)?.selected
            ? SUBSCRIPTION_MODEL_UNAVAILABLE
            : '所选 Pi 模型不可用，请配置该提供商的 API Key。',
        );
      }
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
    const current = this.load();
    const state = await current.catch(() => undefined);
    const model = state?.model;
    if (!model || !state) throw new Error(LAUNCH_UNAVAILABLE);
    const spec = {
      agentDir: this.options.agentDir,
      providerId: model.provider,
      modelId: model.id,
      thinkingLevel: thinkingLevel(model, state.settings),
      sessionDirectory,
    };
    if (state.subscriptions.get(model.provider)?.selected) {
      return { ...spec, subscription: true };
    }
    const auth = await state.runtime.getAuth(model);
    await this.queue;
    if (this.state !== current || auth?.source === 'OAuth') {
      throw new Error(LAUNCH_UNAVAILABLE);
    }
    return { ...spec, apiKey: auth?.auth.apiKey };
  }

  async testConnection(input: unknown): Promise<TestAiConnectionResult> {
    const started = Date.now();
    const signal = AbortSignal.timeout(
      this.options.connectionTimeoutMs ?? 15_000,
    );
    let subscription = false;
    let probe: { state: PiModelState; providerId: string } | undefined;
    try {
      const request = parse(testSchema, input, '无效的连接测试参数。');
      await this.queue;
      const current = this.load();
      const state = await current;
      subscription =
        state.subscriptions.get(request.providerId)?.selected === true;
      let runtime = subscription ? state.subscriptionRuntime : state.runtime;
      if (subscription && (request.endpoint || request.apiKey)) {
        return {
          success: false,
          error: '请先切换到 API Key，再测试自定义凭据。',
        };
      }
      if (request.endpoint || request.apiKey) {
        const endpoint = request.endpoint;
        if (
          endpoint &&
          (endpoint.id !== request.providerId ||
            subscriptionLabels[endpoint.id] ||
            (!state.customEndpoints.some(({ id }) => id === endpoint.id) &&
              state.runtime.getProvider(endpoint.id)))
        )
          return {
            success: false,
            error: '自定义端点的提供商 ID 无效或已被内置使用。',
          };
        const stored = await this.credentials.read(request.providerId, {
          signal,
        });
        const apiKey =
          request.apiKey ||
          (stored?.type === 'api_key' ? stored.key : undefined) ||
          localKey(endpoint);
        const keys = { ...state.keys };
        if (apiKey) keys[request.providerId] = apiKey;
        else if (endpoint) delete keys[request.providerId];
        runtime = await createIsolatedPiModelRuntime(
          this.options.agentDir,
          keys,
          this.credentials,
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
      const model = (
        subscription ? state.available : runtime?.getModels(request.providerId)
      )?.find((entry) => matches(entry, request));
      if (!model || !runtime)
        return {
          success: false,
          error: subscription
            ? SUBSCRIPTION_UNAVAILABLE
            : '找不到选定的模型，请检查模型 ID。',
        };
      const context = normalizeContext({
        messages: [
          {
            role: 'user',
            content: `Call ${connectionProbe.name} with status "ok".`,
            timestamp: Date.now(),
          },
        ],
        tools: [connectionProbe],
      });
      const options = { maxTokens: 128, signal };
      const resolved = subscription
        ? (await this.refreshSubscription(state, model, signal)).auth
        : await runtime.getAuth(model, { signal });
      if (!subscription) {
        await this.queue;
        if (this.state !== current || resolved?.source === 'OAuth') {
          return { success: false, error: '认证方式已更改，请重新测试连接。' };
        }
        if (!resolved)
          return {
            success: false,
            error: '请输入此提供商的 API Key，或配置对应环境变量。',
          };
      }
      if (!resolved) throw new Error(SUBSCRIPTION_UNAVAILABLE);
      // Pin the resolved auth for this probe. A second resolution after
      // concurrent logout could otherwise fall back to a billed API key.
      const { auth, env } = resolved;
      if (subscription) probe = { state, providerId: model.provider };
      const provider = runtime.getProvider(model.provider)!;
      const requestModel = auth.baseUrl
        ? { ...model, baseUrl: auth.baseUrl }
        : model;
      const response = await abortable(signal, () =>
        provider
          .streamSimple(requestModel, context, {
            ...options,
            apiKey: auth.apiKey,
            headers: auth.headers,
            env,
          })
          .result(),
      );
      if (response.stopReason !== 'toolUse' && response.stopReason !== 'stop') {
        throw new Error(response.errorMessage ?? '');
      }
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
      if (signal.aborted) {
        return { success: false, error: '连接超时，请检查端点和网络。' };
      }
      const message = error instanceof Error ? error.message : '';
      if (probe && authenticationFailure(message)) {
        await this.expireSubscription(probe.state, probe.providerId);
        return { success: false, error: SUBSCRIPTION_UNAVAILABLE };
      }
      return {
        success: false,
        error:
          message === SUBSCRIPTION_UNAVAILABLE ||
          message === SUBSCRIPTION_MODEL_UNAVAILABLE
            ? message
            : connectionError(message, subscription),
      };
    }
  }
}

export type AiConfiguration = Pick<
  AiConfigService,
  | 'getStatus'
  | 'reload'
  | 'settleCredentialWrites'
  | 'selectModel'
  | 'saveProviderKey'
  | 'loginSubscription'
  | 'logoutSubscription'
  | 'resolveSubscription'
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
