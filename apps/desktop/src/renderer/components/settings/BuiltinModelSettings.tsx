import { useId, useState } from 'react';
import {
  Button,
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  Input,
  Label,
  SelectField,
  SelectItem,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import {
  BUILTIN_AGENT_ID,
  type AiThinkingLevel,
  type CustomProviderEndpoint,
} from '@evidence-poc/desktop-contracts/aiConfig';
import { CustomEndpointFields } from './CustomEndpointFields';
import type { AiSettingsTabProps } from './ModelSettingsModal';

const providerLabels: Record<string, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google',
  deepseek: 'DeepSeek',
};
const levelLabels: Record<AiThinkingLevel, string> = {
  off: '关闭',
  minimal: '极低',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '很高',
  max: '最高',
};

export const BuiltinModelSettings = ({
  api,
  status,
  onStatus,
  pending,
  run,
}: AiSettingsTabProps) => {
  const id = useId();
  const [provider, setProvider] = useState<string>();
  const [pickedModel, setPickedModel] = useState<string>();
  const [level, setLevel] = useState<AiThinkingLevel>();
  const [query, setQuery] = useState('');
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [endpointKey, setEndpointKey] = useState('');
  const [endpointDraft, setEndpointDraft] =
    useState<CustomProviderEndpoint | null>(null);
  if (!status) return <p className="text-sm">正在读取内置模型配置…</p>;
  const providerOptions = status.providerCredentials;
  const providerId = provider ?? status.activeProviderId ?? 'openai';
  const credentials = providerOptions.find(
    (entry) => entry.providerId === providerId,
  );
  const endpoint = status.customEndpoints.find(({ id }) => id === providerId);
  const models = status.availableModels.filter(
    ({ provider }) => provider === providerId,
  );
  const activeModelId =
    status.activeProviderId === providerId ? status.activeModelId : null;
  const model =
    models.find(({ id }) => id === pickedModel) ??
    models.find(({ id }) => id === activeModelId);
  const keyDraft = keyDrafts[providerId] ?? '';
  const busy = pending !== null;
  const selectProvider = (next: string) => {
    setProvider(next);
    setPickedModel(undefined);
    setLevel(undefined);
    setQuery('');
  };
  const saveKey = (apiKey: string | null) =>
    void run('key', async () => {
      onStatus(await api.saveProviderKey({ providerId, apiKey }));
      setKeyDrafts((current) => ({ ...current, [providerId]: '' }));
      return apiKey === null ? '已清除保存的 API Key。' : '已保存 API Key。';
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
      return result.success
        ? `连接成功 · ${result.latencyMs ?? 0} ms`
        : (result.error ?? '连接失败。');
    });
  return (
    <div className="flex flex-col gap-4 px-1 py-1">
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
              {status.customEndpoints.find(({ id }) => id === providerId)
                ?.name ??
                providerLabels[providerId] ??
                providerId}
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
          <Input
            id={`${id}-key`}
            className="min-w-36 flex-1"
            type="password"
            autoComplete="off"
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
            onChange={(event) =>
              setKeyDrafts({ ...keyDrafts, [providerId]: event.target.value })
            }
          />
          <Button
            type="button"
            variant="outline"
            disabled={busy || !keyDraft.trim()}
            onClick={() => saveKey(keyDraft)}
          >
            保存密钥
          </Button>
          {credentials?.hasStoredKey ? (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => saveKey(null)}
            >
              清除密钥
            </Button>
          ) : null}
        </div>
      </div>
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
              return '已保存自定义端点。';
            })
          }
        />
      ) : (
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
                    setProvider(undefined);
                    setPickedModel(undefined);
                    return '已删除自定义端点。';
                  })
                }
              >
                移除端点
              </Button>
            </>
          ) : null}
        </div>
      )}
      {models.length ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-model`}>模型</Label>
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
            <CommandList label="Pi 模型目录" className="max-h-36">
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
          <Label htmlFor={`${id}-thinking`}>思考深度</Label>
          <SelectField
            id={`${id}-thinking`}
            className="w-32"
            value={
              level ??
              (model.id === activeModelId ? status.thinkingLevel : 'off')
            }
            disabled={busy}
            onValueChange={(value) =>
              setLevel(model.thinkingLevels.find((level) => value === level))
            }
          >
            {model.thinkingLevels.map((option) => (
              <SelectItem key={option} value={option}>
                {levelLabels[option]}
              </SelectItem>
            ))}
          </SelectField>
        </div>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy || !model}
          onClick={() => model && test(model.id, providerId)}
        >
          测试连接
        </Button>
        <Button
          type="button"
          disabled={busy || !model}
          onClick={() =>
            model &&
            void run('apply', async () => {
              if (keyDraft.trim()) {
                onStatus(
                  await api.saveProviderKey({ providerId, apiKey: keyDraft }),
                );
                setKeyDrafts((current) => ({ ...current, [providerId]: '' }));
              }
              const next = await api.selectModel({
                providerId,
                modelId: model.id,
                thinkingLevel: level,
              });
              onStatus(next);
              if (next.activeAgentId !== BUILTIN_AGENT_ID)
                onStatus(await api.selectAgent({ agentId: BUILTIN_AGENT_ID }));
              return '已应用内置模型。';
            })
          }
        >
          保存并应用
        </Button>
      </div>
    </div>
  );
};
