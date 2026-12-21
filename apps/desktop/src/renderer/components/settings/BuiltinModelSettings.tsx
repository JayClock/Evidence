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
import {
  BUILTIN_AGENT_ID,
  type AiModelDescriptor,
  type CustomProviderEndpoint,
} from '@evidence/desktop-contracts/aiConfig';
import { CustomEndpointFields } from './CustomEndpointFields';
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
  form,
  providerId,
  model,
  endpointEditor,
  setEndpointEditor,
}: AiSettingsTabProps & {
  formId: string;
  busy: boolean;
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
  const models = status.availableModels.filter(
    ({ provider }) => provider === providerId,
  );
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
  };
  const saveKey = (apiKey: string | null) =>
    run('key', async () => {
      if (
        apiKey !== null &&
        !(await form.trigger(keyPath, { shouldFocus: true }))
      )
        return null;
      onStatus(await api.saveProviderKey({ providerId, apiKey }));
      form.resetField(keyPath, { defaultValue: '' });
      setShowKey(false);
      return {
        tone: 'success',
        title: apiKey === null ? '已清除保存的 API Key。' : '已保存 API Key。',
      };
    });
  const test = (
    modelId: string,
    providerId: string,
    endpoint?: CustomProviderEndpoint,
    apiKey?: string,
  ) =>
    run('test', async () =>
      connectionTestFeedback(
        await api.testConnection({
          modelId,
          providerId,
          apiKey: apiKey || undefined,
          endpoint,
        }),
        `已验证 ${modelId} 流式响应与工具调用链路可用。`,
      ),
    );
  const apply = form.handleSubmit(
    ({ providerId, modelId, thinkingLevel, apiKeys }) => {
      if (!model || endpointEditor || busy) return;
      return run(null, async () => {
        const apiKey = apiKeys[providerId];
        if (apiKey?.trim())
          onStatus(await api.saveProviderKey({ providerId, apiKey }));
        const selection = await api.selectModel({
          providerId,
          modelId,
          thinkingLevel:
            model.thinkingLevels.length > 1
              ? modelThinkingLevel(model.thinkingLevels, thinkingLevel)
              : undefined,
        });
        const saved =
          selection.activeAgentId === BUILTIN_AGENT_ID
            ? selection
            : await api.selectAgent({ agentId: BUILTIN_AGENT_ID });
        onStatus(saved);
        form.reset(builtinSettingsDefaults(saved));
        for (const [id, value] of Object.entries(apiKeys)) {
          if (id !== providerId && value)
            form.setValue(`apiKeys.${id}`, value, { shouldDirty: true });
        }
        setShowKey(false);
        return { tone: 'success', title: '已应用默认模型。' };
      });
    },
  );
  return (
    <div className="flex flex-col gap-4 p-1">
      <form
        id={formId}
        method="post"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={apply}
      >
        {status.builtinConfigured ? null : (
          <p className="text-sm text-muted-foreground">
            没有可用模型。请输入提供商 API Key，或添加本地端点。
          </p>
        )}
        {status.notice ? (
          <p className="text-sm text-muted-foreground">{status.notice}</p>
        ) : null}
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-key`}>
            API Key{credentials?.maskedKey ? ` · ${credentials.maskedKey}` : ''}
          </Label>
          <p id={`${id}-key-hint`} className="text-xs text-muted-foreground">
            {credentials?.hasEnvKey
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
              保存密钥
            </Button>
            {credentials?.hasStoredKey ? (
              <Popover key={providerId}>
                <PopoverTrigger asChild>
                  <Button type="button" variant="ghost" disabled={busy}>
                    清除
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
                  aria-labelledby={`${id}-clear-key`}
                >
                  <p
                    id={`${id}-clear-key`}
                    className="px-1 text-xs font-semibold"
                  >
                    清除已保存的 API Key？
                  </p>
                  <p className="px-1 pt-1 text-[11px] text-muted-foreground">
                    清除后需重新填写密钥才能使用此提供商。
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
                        确认清除
                      </Button>
                    </PopoverClose>
                  </div>
                </PopoverContent>
              </Popover>
            ) : null}
          </div>
          {keyState.error && (
            <p id={`${id}-key-error`} className="text-xs text-destructive">
              {keyState.error.message}
            </p>
          )}
        </div>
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
              onClick={form.handleSubmit(({ modelId, providerId, apiKeys }) =>
                test(modelId, providerId, undefined, apiKeys[providerId]),
              )}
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
