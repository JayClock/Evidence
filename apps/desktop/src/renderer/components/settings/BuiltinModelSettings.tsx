import { useEffect, useId, useRef, useState } from 'react';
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
  type AiThinkingLevel,
  type CustomProviderEndpoint,
} from '@evidence/desktop-contracts/aiConfig';
import { CustomEndpointFields } from './CustomEndpointFields';
import {
  aiProviderLabel,
  connectionTestFeedback,
  thinkingLevelLabels,
} from './aiSettingsCopy';
import type { AiSettingsTabProps } from './SettingsModal';

export const BuiltinModelSettings = ({
  api,
  status,
  onStatus,
  pending,
  run,
  formId,
  onCanApplyChange,
}: AiSettingsTabProps) => {
  const id = useId();
  const keyField = useRef<HTMLInputElement>(null);
  const cleared = useRef(false);
  const focusAfterClear = useRef(false);
  const [provider, setProvider] = useState<string>();
  const [pickedModel, setPickedModel] = useState<string>();
  const [level, setLevel] = useState<AiThinkingLevel>();
  const [query, setQuery] = useState('');
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [showKey, setShowKey] = useState(false);
  const [endpointKey, setEndpointKey] = useState('');
  const [endpointDraft, setEndpointDraft] =
    useState<CustomProviderEndpoint | null>(null);
  const providerId = provider ?? status?.activeProviderId ?? 'openai';
  const models =
    status?.availableModels.filter(({ provider }) => provider === providerId) ??
    [];
  const activeModelId =
    status?.activeProviderId === providerId ? status.activeModelId : null;
  const model =
    models.find(({ id }) => id === pickedModel) ??
    models.find(({ id }) => id === activeModelId);
  const canApply = Boolean(model) && !endpointDraft;
  useEffect(() => onCanApplyChange(canApply), [canApply, onCanApplyChange]);

  useEffect(() => {
    if (pending === null && focusAfterClear.current) {
      focusAfterClear.current = false;
      keyField.current?.focus();
    }
  }, [pending]);

  if (!status) return <p className="text-sm">正在读取模型服务配置…</p>;
  const providerOptions = status.providerCredentials;
  const credentials = providerOptions.find(
    (entry) => entry.providerId === providerId,
  );
  const endpoint = status.customEndpoints.find(({ id }) => id === providerId);
  const preferredLevel =
    level ?? (model?.id === activeModelId ? status.thinkingLevel : 'off');
  const thinkingLevel = model?.thinkingLevels.includes(preferredLevel)
    ? preferredLevel
    : model?.thinkingLevels[0];
  const keyDraft = keyDrafts[providerId] ?? '';
  const busy = pending !== null;
  const selectProvider = (next: string | undefined) => {
    setProvider(next);
    setPickedModel(undefined);
    setLevel(undefined);
    setQuery('');
    setShowKey(false);
  };
  const saveKey = (apiKey: string | null) =>
    void run('key', async () => {
      onStatus(await api.saveProviderKey({ providerId, apiKey }));
      setKeyDrafts((current) => ({ ...current, [providerId]: '' }));
      setShowKey(false);
      return {
        tone: 'success',
        title: apiKey === null ? '已清除保存的 API Key。' : '已保存 API Key。',
      };
    });
  const test = (
    modelId: string,
    providerId: string,
    draft?: CustomProviderEndpoint,
    draftKey?: string,
  ) =>
    void run('test', async () => {
      const result = await api.testConnection({
        modelId,
        providerId,
        apiKey: draftKey || keyDrafts[providerId] || undefined,
        endpoint: draft,
      });
      return connectionTestFeedback(
        result,
        `已验证 ${modelId} 流式响应与工具调用链路可用。`,
      );
    });
  return (
    <form
      id={formId}
      method="post"
      className="flex flex-col gap-4 p-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || !canApply || !model) return;
        void run('apply', async () => {
          if (keyDraft.trim()) {
            onStatus(
              await api.saveProviderKey({ providerId, apiKey: keyDraft }),
            );
            setKeyDrafts((current) => ({ ...current, [providerId]: '' }));
            setShowKey(false);
          }
          const next = await api.selectModel({
            providerId,
            modelId: model.id,
            thinkingLevel:
              model.thinkingLevels.length > 1 ? thinkingLevel : undefined,
          });
          onStatus(next);
          if (next.activeAgentId !== BUILTIN_AGENT_ID)
            onStatus(await api.selectAgent({ agentId: BUILTIN_AGENT_ID }));
          return { tone: 'success', title: '已应用默认模型。' };
        });
      }}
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
          onValueChange={selectProvider}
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
              ref={keyField}
              name="apiKey"
              className="w-full pe-8"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={`${id}-key-hint`}
              value={keyDraft}
              placeholder={
                credentials?.hasStoredKey
                  ? status.credentialsPersisted
                    ? '已加密保存，留空则保持不变'
                    : '已保存在本次会话'
                  : '输入 API Key'
              }
              disabled={busy || !credentials}
              onChange={(event) => {
                const value = event.target.value;
                setKeyDrafts((current) => ({
                  ...current,
                  [providerId]: value,
                }));
              }}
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
            onClick={() => saveKey(keyDraft)}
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
                  focusAfterClear.current = keyField.current?.disabled === true;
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
                        saveKey(null);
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
      </div>
      {models.length ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-model`}>默认模型</Label>
          <Command label="搜索模型" className="rounded-md border border-border">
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
                  aria-current={entry.id === activeModelId ? 'true' : undefined}
                  className={cn(entry.id === model?.id && 'bg-accent')}
                  disabled={busy}
                  onSelect={() => {
                    setPickedModel(entry.id);
                    setLevel(undefined);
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
              if (next) setLevel(next);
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
      {endpointDraft ? (
        <CustomEndpointFields
          draft={endpointDraft}
          disabled={busy}
          onChange={setEndpointDraft}
          apiKey={endpointKey}
          onKeyChange={setEndpointKey}
          onCancel={() => {
            setEndpointDraft(null);
            setEndpointKey('');
          }}
          onTest={() =>
            test(
              endpointDraft.modelIds[0],
              endpointDraft.id,
              endpointDraft,
              endpointKey,
            )
          }
          onSave={() =>
            void run('endpoint', async () => {
              onStatus(await api.saveCustomEndpoint(endpointDraft));
              if (endpointKey.trim())
                onStatus(
                  await api.saveProviderKey({
                    providerId: endpointDraft.id.trim(),
                    apiKey: endpointKey,
                  }),
                );
              selectProvider(endpointDraft.id.trim());
              setEndpointDraft(null);
              setEndpointKey('');
              return { tone: 'success', title: '已保存自定义端点。' };
            })
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                setEndpointDraft({
                  id: '',
                  name: '',
                  baseURL: '',
                  api: 'openai-completions',
                  modelIds: [],
                })
              }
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
                  onClick={() => setEndpointDraft(endpoint)}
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
                      onStatus(await api.deleteCustomEndpoint(providerId));
                      selectProvider(undefined);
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
            onClick={() => model && test(model.id, providerId)}
          >
            <FlaskConical aria-hidden="true" className="size-3.5" />
            测试连接
          </Button>
        </div>
      )}
    </form>
  );
};
