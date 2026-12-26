import { useEffect, useId, useRef, useState } from 'react';
import { useController, type UseFormReturn } from 'react-hook-form';
import { Eye, EyeOff, FlaskConical, Plus } from 'lucide-react';
import {
  Button,
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  Input,
  Label,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence/desktop-ui-kit';
import type {
  AiModelDescriptor,
  CustomProviderEndpoint,
} from '@evidence/desktop-contracts/aiConfig';
import { CustomEndpointFields } from './CustomEndpointFields';
import { SubscriptionSettings } from './SubscriptionSettings';
import type { SubscriptionLogin } from './useSubscriptionLogin';
import {
  aiProviderLabel,
  connectionTestFeedback,
  thinkingLevelLabels,
} from './aiSettingsCopy';
import type { AiSettingsTabProps } from './SettingsModal';
import {
  builtinSettingsDefaults,
  modelThinkingLevel,
  type BuiltinSettingsValues,
} from './settingsForms';

export type EndpointEditor = CustomProviderEndpoint | 'new' | null;

export const BuiltinModelSettings = ({
  api,
  status,
  onStatus,
  pending,
  run,
  formId,
  busy,
  authMode,
  authBlocked,
  setAuthMode,
  subscriptionLogin,
  form,
  providerId,
  model,
  endpointEditor,
  setEndpointEditor,
}: AiSettingsTabProps & {
  formId: string;
  busy: boolean;
  authMode: 'api-key' | 'subscription';
  authBlocked: boolean;
  setAuthMode: (mode: 'api-key' | 'subscription' | null) => void;
  subscriptionLogin: SubscriptionLogin;
  form: UseFormReturn<BuiltinSettingsValues>;
  providerId: string;
  model: AiModelDescriptor | undefined;
  endpointEditor: EndpointEditor;
  setEndpointEditor: (endpoint: EndpointEditor) => void;
}) => {
  const id = useId();
  const keyField = useRef<HTMLInputElement>(null);
  const cleared = useRef(false);
  const focusAfterClear = useRef(false);
  const [query, setQuery] = useState('');
  const [showKey, setShowKey] = useState(false);
  const keyPath = `apiKeys.${providerId}` as const;
  const { field: key, fieldState: keyState } = useController({
    control: form.control,
    name: keyPath,
    defaultValue: '',
  });
  const { field: level } = useController({
    control: form.control,
    name: 'thinkingLevel',
  });

  useEffect(() => {
    if (!busy && focusAfterClear.current) {
      focusAfterClear.current = false;
      keyField.current?.focus();
    }
  }, [busy]);

  if (!status) return <p className="text-sm">正在读取模型服务配置…</p>;
  const providerOptions = status.providerCredentials;
  const credentials = providerOptions.find(
    (entry) => entry.providerId === providerId,
  );
  const endpoint = status.customEndpoints.find(({ id }) => id === providerId);
  const models = authBlocked
    ? []
    : status.availableModels.filter(({ provider }) => provider === providerId);
  const subscription = credentials?.subscription;
  const useSubscription = authMode === 'subscription';
  const switchingToKey = subscription?.selected === true;
  const activeModelId =
    status.activeProviderId === providerId ? status.activeModelId : null;
  const thinkingLevel =
    model && modelThinkingLevel(model.thinkingLevels, level.value);
  const keyDraft = key.value ?? '';
  const selectProvider = (next: string, persisted = status) => {
    const isActive = next === persisted.activeProviderId;
    form.setValue('providerId', next, { shouldDirty: true });
    form.setValue('modelId', isActive ? (persisted.activeModelId ?? '') : '', {
      shouldDirty: true,
    });
    form.setValue(
      'thinkingLevel',
      isActive ? (persisted.thinkingLevel ?? 'off') : 'off',
      { shouldDirty: true },
    );
    setQuery('');
    setShowKey(false);
    setAuthMode(null);
  };
  const clearKeyDraft = () => {
    form.resetField(keyPath, { defaultValue: '' });
    setShowKey(false);
  };
  const saveKey = (apiKey: string | null) =>
    run(
      'key',
      async () => {
        if (
          apiKey !== null &&
          !(await form.trigger(keyPath, { shouldFocus: true }))
        ) {
          return null;
        }
        onStatus(await api.saveProviderKey({ providerId, apiKey }));
        clearKeyDraft();
        if (switchingToKey) setAuthMode(null);
        return {
          tone: 'success',
          title: switchingToKey
            ? '已切换为 API Key 认证。'
            : apiKey === null
              ? '已清除保存的 API Key。'
              : '已保存 API Key。',
        };
      },
      switchingToKey ? '无法切换为 API Key 认证，请重试。' : undefined,
    );
  const test = (
    modelId: string,
    providerId: string,
    endpoint?: CustomProviderEndpoint,
    apiKey?: string,
    subscription = false,
  ) =>
    run(
      'test',
      async () => {
        const result = await api.testConnection({
          modelId,
          providerId,
          apiKey: apiKey || undefined,
          endpoint,
        });
        return connectionTestFeedback(
          subscription && !result.success ? { success: false } : result,
          `已验证 ${modelId} 流式响应与工具调用链路可用。`,
        );
      },
      subscription ? '连接测试失败' : undefined,
    );
  const apply = form.handleSubmit(
    ({ providerId, modelId, thinkingLevel, apiKeys }) => {
      if (!model || endpointEditor || busy) return;
      return run(
        null,
        async () => {
          const apiKey = useSubscription ? undefined : apiKeys[providerId];
          if (apiKey?.trim())
            onStatus(await api.saveProviderKey({ providerId, apiKey }));
          const saved = await api.selectModel({
            providerId,
            modelId,
            thinkingLevel:
              model.thinkingLevels.length > 1
                ? modelThinkingLevel(model.thinkingLevels, thinkingLevel)
                : undefined,
          });
          onStatus(saved);
          form.reset(builtinSettingsDefaults(saved));
          for (const [id, value] of Object.entries(apiKeys)) {
            if (id !== providerId && value)
              form.setValue(`apiKeys.${id}`, value, { shouldDirty: true });
          }
          setShowKey(false);
          return { tone: 'success', title: '已应用默认模型。' };
        },
        useSubscription ? '无法应用默认模型，请重试。' : undefined,
      );
    },
  );
  const confirmKeyAction = switchingToKey
    ? '使用环境变量并切换计费？'
    : '清除已保存的 API Key？';
  return (
    <div className="flex flex-col gap-4 p-1">
      {status.isConfigured ? null : (
        <p className="text-sm text-muted-foreground">
          没有可用模型。请配置提供商认证，或添加本地端点。
        </p>
      )}
      {status.notice ? (
        <p className="text-sm text-muted-foreground">{status.notice}</p>
      ) : null}
      <div className="flex flex-col gap-4 rounded-md border border-border p-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-provider`}>模型提供商</Label>
          <SelectField
            id={`${id}-provider`}
            value={providerId}
            onValueChange={(next) => {
              if (next) selectProvider(next);
            }}
            disabled={busy}
          >
            {providerOptions.map(({ providerId }) => (
              <SelectItem key={providerId} value={providerId}>
                {aiProviderLabel(providerId, status.customEndpoints)}
              </SelectItem>
            ))}
          </SelectField>
        </div>
        {subscription ? (
          <fieldset disabled={busy} className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">认证方式</legend>
            <div className="grid grid-cols-2 rounded-md bg-muted p-0.5">
              {(['api-key', 'subscription'] as const).map((mode) => (
                <div key={mode}>
                  <input
                    id={`${id}-${mode}`}
                    className="peer sr-only"
                    name={`${id}-authentication`}
                    type="radio"
                    value={mode}
                    checked={authMode === mode}
                    onChange={() => {
                      if (mode === 'subscription') clearKeyDraft();
                      setAuthMode(mode);
                    }}
                  />
                  <Label
                    htmlFor={`${id}-${mode}`}
                    className="flex min-h-7 cursor-pointer justify-center rounded-sm px-2 py-1 text-xs text-muted-foreground peer-checked:bg-background peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-ring peer-disabled:cursor-not-allowed"
                  >
                    {mode === 'api-key' ? 'API Key' : '订阅登录'}
                  </Label>
                </div>
              ))}
            </div>
          </fieldset>
        ) : null}
        {useSubscription && subscription ? (
          <SubscriptionSettings
            subscription={subscription}
            hasStoredKey={credentials?.hasStoredKey === true}
            disabled={busy || !!endpointEditor}
            progress={subscriptionLogin.progress}
            submittingCode={subscriptionLogin.submittingCode}
            onLogin={() =>
              void subscriptionLogin.start(providerId, (saved) => {
                const previous = form.getValues('modelId');
                clearKeyDraft();
                if (
                  saved.availableModels.some(
                    ({ provider, id }) =>
                      provider === providerId && id === previous,
                  )
                ) {
                  setAuthMode(null);
                  setQuery('');
                } else {
                  selectProvider(providerId, saved);
                }
                onStatus(saved);
              })
            }
            onLogout={() =>
              void run(
                'logout',
                async () => {
                  onStatus(await api.logoutSubscription(providerId));
                  clearKeyDraft();
                  setAuthMode(null);
                  return { tone: 'success', title: '已退出订阅登录。' };
                },
                '无法退出订阅登录，请重试。',
              )
            }
            onCancel={() => void subscriptionLogin.cancel()}
            onSubmitCode={(code) => void subscriptionLogin.submitCode(code)}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-key`}>
              API Key
              {credentials?.maskedKey ? ` · ${credentials.maskedKey}` : ''}
            </Label>
            <p id={`${id}-key-hint`} className="text-xs text-muted-foreground">
              {switchingToKey
                ? '切换会移除本机的订阅授权，并改用提供商的 API 计费。'
                : credentials?.hasEnvKey
                  ? `已检测到 ${credentials.envVarName}，可直接测试。`
                  : '密钥按提供商单独保存。'}
              {status.credentialsPersisted
                ? ''
                : ' 系统密钥环不可用，密钥仅在本次运行中生效。'}
            </p>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-36 flex-1">
                <Input
                  id={`${id}-key`}
                  ref={(element) => {
                    keyField.current = element;
                    key.ref(element);
                  }}
                  name={key.name}
                  className="w-full pe-8"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-describedby={`${id}-key-hint${keyState.invalid ? ` ${id}-key-error` : ''}`}
                  aria-invalid={keyState.invalid || undefined}
                  value={keyDraft}
                  placeholder={
                    credentials?.hasStoredKey
                      ? status.credentialsPersisted
                        ? '已加密保存，留空则保持不变'
                        : '已保存在本次会话'
                      : '输入 API Key'
                  }
                  disabled={busy || !credentials}
                  onChange={key.onChange}
                  onBlur={key.onBlur}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="absolute end-0.5 top-0.5"
                  disabled={busy || !credentials}
                  aria-label={showKey ? '隐藏 API Key' : '显示 API Key'}
                  aria-controls={`${id}-key`}
                  onClick={() => setShowKey((visible) => !visible)}
                >
                  {showKey ? (
                    <EyeOff aria-hidden="true" className="size-3.5" />
                  ) : (
                    <Eye aria-hidden="true" className="size-3.5" />
                  )}
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !keyDraft.trim()}
                onClick={() => void saveKey(keyDraft)}
              >
                {switchingToKey ? '切换并保存 API Key' : '保存密钥'}
              </Button>
              {(
                switchingToKey
                  ? credentials?.hasEnvKey
                  : credentials?.hasStoredKey
              ) ? (
                <Popover key={providerId}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="ghost" disabled={busy}>
                      {switchingToKey ? '使用环境变量' : '清除'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    side="top"
                    align="end"
                    onCloseAutoFocus={(event) => {
                      if (!cleared.current) return;
                      cleared.current = false;
                      event.preventDefault();
                      focusAfterClear.current =
                        keyField.current?.disabled === true;
                      if (!focusAfterClear.current) keyField.current?.focus();
                    }}
                    aria-labelledby={`${id}-confirm-key`}
                  >
                    <p
                      id={`${id}-confirm-key`}
                      className="px-1 text-xs font-semibold"
                    >
                      {confirmKeyAction}
                    </p>
                    <p className="px-1 pt-1 text-[11px] text-muted-foreground">
                      {switchingToKey
                        ? `切换后会移除本机订阅授权，改用 ${credentials?.envVarName} 按 API 用量计费。`
                        : '清除后需重新填写密钥才能使用此提供商。'}
                    </p>
                    <div className="flex justify-end gap-1 pt-2">
                      <PopoverClose asChild>
                        <Button type="button" size="xs" variant="ghost">
                          取消
                        </Button>
                      </PopoverClose>
                      <PopoverClose asChild>
                        <Button
                          type="button"
                          size="xs"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => {
                            cleared.current = true;
                            void saveKey(null);
                          }}
                        >
                          {switchingToKey ? '确认切换' : '确认清除'}
                        </Button>
                      </PopoverClose>
                    </div>
                  </PopoverContent>
                </Popover>
              ) : null}
            </div>
            {keyState.error ? (
              <p id={`${id}-key-error`} className="text-xs text-destructive">
                {keyState.error.message}
              </p>
            ) : null}
          </div>
        )}
      </div>
      <form
        id={formId}
        aria-label="AI 模型服务"
        method="post"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={apply}
      >
        {models.length ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-model`}>默认模型</Label>
            <Command
              label="搜索模型"
              className="rounded-md border border-border"
            >
              <CommandInput
                id={`${id}-model`}
                aria-label="搜索模型"
                placeholder="搜索模型名称或 ID…"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={query}
                onValueChange={setQuery}
                disabled={busy}
              />
              <CommandList label="模型目录" className="max-h-36">
                <CommandEmpty>没有匹配的模型</CommandEmpty>
                {models.map((entry) => (
                  <CommandItem
                    key={entry.id}
                    value={entry.id}
                    keywords={[entry.name]}
                    aria-current={
                      entry.id === activeModelId ? 'true' : undefined
                    }
                    className={cn(entry.id === model?.id && 'bg-accent')}
                    disabled={busy}
                    onSelect={() => {
                      form.setValue('modelId', entry.id, { shouldDirty: true });
                      form.setValue(
                        'thinkingLevel',
                        modelThinkingLevel(
                          entry.thinkingLevels,
                          entry.id === activeModelId
                            ? status.thinkingLevel
                            : undefined,
                        ),
                        { shouldDirty: true },
                      );
                    }}
                  >
                    <span className="truncate">{entry.name}</span>
                    {entry.id === model?.id ? (
                      <span className="ms-auto shrink-0 text-primary">
                        {entry.id === activeModelId ? '当前模型' : '待应用'}
                      </span>
                    ) : null}
                  </CommandItem>
                ))}
              </CommandList>
            </Command>
          </div>
        ) : null}
        {useSubscription && !authBlocked && !models.length ? (
          <p className="text-sm text-muted-foreground">
            此订阅目前没有可用模型。
          </p>
        ) : null}
        {model && model.thinkingLevels.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span id={`${id}-thinking`} className="text-xs font-medium">
              思考深度
            </span>
            <ToggleGroup
              type="single"
              orientation="horizontal"
              role="radiogroup"
              aria-labelledby={`${id}-thinking`}
              className="max-w-full flex-wrap"
              value={thinkingLevel}
              disabled={busy}
              onValueChange={(value) => {
                const next = model.thinkingLevels.find(
                  (level) => value === level,
                );
                if (next) level.onChange(next);
              }}
            >
              {model.thinkingLevels.map((option) => (
                <ToggleGroupItem key={option} value={option} type="button">
                  {thinkingLevelLabels[option]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        ) : null}
        {!endpointEditor && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => setEndpointEditor('new')}
              >
                <Plus aria-hidden="true" className="size-3.5" />
                添加自定义端点
              </Button>
              {endpoint ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setEndpointEditor(endpoint)}
                  >
                    编辑端点
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      void run('delete', async () => {
                        const saved =
                          await api.deleteCustomEndpoint(providerId);
                        onStatus(saved);
                        form.resetField(keyPath, { defaultValue: '' });
                        selectProvider(
                          saved.activeProviderId ?? 'openai',
                          saved,
                        );
                        return { tone: 'success', title: '已删除自定义端点。' };
                      })
                    }
                  >
                    移除端点
                  </Button>
                </>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !model}
              loading={pending === 'test'}
              onClick={form.handleSubmit(({ modelId, providerId, apiKeys }) => {
                if (!model || busy) return;
                return test(
                  modelId,
                  providerId,
                  undefined,
                  useSubscription ? undefined : apiKeys[providerId],
                  useSubscription,
                );
              })}
            >
              <FlaskConical aria-hidden="true" className="size-3.5" />
              测试连接
            </Button>
          </div>
        )}
      </form>
      {endpointEditor && (
        <CustomEndpointFields
          endpoint={endpointEditor === 'new' ? null : endpointEditor}
          disabled={busy}
          onCancel={() => setEndpointEditor(null)}
          onTest={(draft, apiKey) =>
            test(
              draft.modelIds[0],
              draft.id,
              draft,
              apiKey || form.getValues(`apiKeys.${draft.id}`),
            )
          }
          onSave={(draft, apiKey) =>
            run('endpoint', async () => {
              let saved = await api.saveCustomEndpoint(draft);
              if (apiKey)
                saved = await api.saveProviderKey({
                  providerId: draft.id,
                  apiKey,
                });
              onStatus(saved);
              selectProvider(draft.id, saved);
              setEndpointEditor(null);
              return { tone: 'success', title: '已保存自定义端点。' };
            })
          }
        />
      )}
    </div>
  );
};
