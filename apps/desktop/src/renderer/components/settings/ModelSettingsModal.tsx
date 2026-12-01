import { useId, useState, type SubmitEvent } from 'react';
import {
  cn,
  SelectField,
  SelectItem,
  Label,
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  WorkbenchDialog,
} from '@evidence-poc/desktop-ui-kit';
import type {
  AiConfigStatus,
  AiModelDescriptor,
  AiThinkingLevel,
  EvidenceAiConfigApi,
} from '@evidence-poc/desktop-contracts/aiConfig';

const modelKey = ({ provider, id }: AiModelDescriptor) =>
  JSON.stringify([provider, id]);

const levelLabels: Record<AiThinkingLevel, string> = {
  off: '关闭',
  minimal: '极低',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '很高',
  max: '最高',
};

export const ModelSettingsModal = ({
  api,
  status,
  onStatus,
  onClose,
}: {
  api: EvidenceAiConfigApi;
  status: AiConfigStatus | null;
  onStatus: (status: AiConfigStatus) => void;
  onClose: () => void;
}) => {
  const levelId = useId();
  const [key, setKey] = useState('');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [pending, setPending] = useState<
    'select' | 'test' | 'reload' | 'open' | null
  >(null);
  const [message, setMessage] = useState('');
  const models = status?.availableModels ?? [];
  const active = models.find(
    ({ provider, id }) =>
      provider === status?.activeProviderId && id === status.activeModelId,
  );
  const selected = models.find((entry) => modelKey(entry) === key) ?? active;
  const effectiveLevel =
    selected === active ? status?.thinkingLevel : undefined;
  const request = selected && {
    providerId: selected.provider,
    modelId: selected.id,
  };
  const groups = new Map<string, AiModelDescriptor[]>();
  for (const entry of models) {
    const group = groups.get(entry.provider);
    if (group) group.push(entry);
    else groups.set(entry.provider, [entry]);
  }
  const busy = pending !== null;

  const selectModel = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!request || busy) return;
    const thinkingLevel = selected?.thinkingLevels.find(
      (option) => option === level,
    );
    setPending('select');
    setMessage('');
    try {
      onStatus(
        await api.selectModel({
          ...request,
          ...(thinkingLevel && { thinkingLevel }),
        }),
      );
      onClose();
    } catch {
      setMessage('无法保存模型选择，请检查 Pi 模型和配置目录权限。');
    } finally {
      setPending(null);
    }
  };

  const testConnection = async () => {
    if (!request || busy) return;
    setPending('test');
    setMessage('');
    try {
      const result = await api.testConnection(request);
      setMessage(
        result.success
          ? `连接成功 · ${result.latencyMs ?? 0} ms`
          : (result.error ?? '连接失败。'),
      );
    } catch {
      setMessage('连接失败，请检查 Pi 模型配置与网络。');
    } finally {
      setPending(null);
    }
  };

  const accessPi = async (action: 'reload' | 'open') => {
    if (busy) return;
    setPending(action);
    setMessage('');
    try {
      if (action === 'open') await api.openConfigDirectory();
      else {
        const next = await api.reload();
        onStatus(next);
        setKey('');
        setQuery('');
        setLevel('');
        if (!next.error) setMessage('已重新读取 Pi 配置。');
      }
    } catch {
      setMessage(
        action === 'open'
          ? '无法打开 Pi 配置目录。请确认目录存在。'
          : '无法重新读取 Pi 配置。',
      );
    } finally {
      setPending(null);
    }
  };

  return (
    <WorkbenchDialog
      size="md"
      title="大模型配置 (AI Model Settings)"
      description="从本地 Pi 模型目录选择并测试连接（⌘,）"
      busy={busy}
      onClose={onClose}
    >
      <form onSubmit={selectModel} className="flex min-h-0 flex-col gap-4">
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
          {!status && <p role="status">正在读取 Pi 配置…</p>}
          {status && (models.length === 0 || status.error) && (
            <section
              aria-label="Pi 配置状态"
              className="flex flex-col items-start gap-2 rounded-lg border border-warning-border bg-warning-subtle p-3"
            >
              {status.error ? (
                <p role="alert">{status.error}</p>
              ) : (
                <p>
                  没有可用模型。请在 Pi 中登录提供商，或在配置目录的 models.json
                  中定义自定义端点。
                </p>
              )}
              <p className="break-all text-xs text-muted-foreground">
                Pi 配置目录：{status.agentDir}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void accessPi('open')}
              >
                打开 Pi 配置目录
              </Button>
            </section>
          )}
          {status?.notice && <p role="status">{status.notice}</p>}
          {models.length > 0 && (
            <>
              <div role="search" aria-label="模型选择">
                <Command
                  label="搜索可用模型"
                  className="rounded-md border border-border"
                >
                  <CommandInput
                    name="modelSearch"
                    aria-label="搜索可用模型"
                    data-dialog-autofocus=""
                    placeholder="搜索模型名称、ID 或提供商…"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={busy}
                    value={query}
                    onValueChange={setQuery}
                  />
                  <CommandList label="Pi 可用模型" className="max-h-44">
                    <CommandEmpty>没有匹配的模型</CommandEmpty>
                    {[...groups].map(([provider, entries]) => (
                      <CommandGroup key={provider} heading={provider}>
                        {entries.map((entry) => {
                          const value = modelKey(entry);
                          const chosen = entry === selected;
                          return (
                            <CommandItem
                              key={value}
                              value={value}
                              keywords={[entry.name, entry.id, provider]}
                              aria-current={
                                entry === active ? 'true' : undefined
                              }
                              className={cn(chosen && 'bg-accent')}
                              disabled={busy}
                              onSelect={() => {
                                setKey(value);
                                setLevel('');
                                setMessage('');
                              }}
                            >
                              <span
                                aria-hidden="true"
                                className="w-3 shrink-0 text-primary"
                              >
                                {chosen ? '✓' : ''}
                              </span>
                              <span className="truncate">{entry.name}</span>
                              {entry.name !== entry.id && (
                                <span className="truncate text-muted-foreground">
                                  {entry.id}
                                </span>
                              )}
                              {entry === active && (
                                <span className="ms-auto shrink-0 text-primary">
                                  当前使用
                                </span>
                              )}
                              {chosen && entry !== active && (
                                <span className="sr-only">待应用</span>
                              )}
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    ))}
                  </CommandList>
                </Command>
              </div>
              {selected && selected.thinkingLevels.length > 1 && (
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor={levelId}>思考深度 (Thinking Level)</Label>
                  <SelectField
                    id={levelId}
                    name="thinkingLevel"
                    className="w-40"
                    disabled={busy}
                    value={level || effectiveLevel || 'pi'}
                    onValueChange={setLevel}
                  >
                    <SelectItem value="pi">沿用 Pi 设置</SelectItem>
                    {selected.thinkingLevels.map((option) => (
                      <SelectItem key={option} value={option}>
                        {levelLabels[option]} ({option})
                      </SelectItem>
                    ))}
                  </SelectField>
                </div>
              )}
            </>
          )}
          {message && (
            <p role="status" className="text-sm">
              {message}
            </p>
          )}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-between gap-2 border-t border-border pt-3">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || !request}
              onClick={() => void testConnection()}
            >
              {pending === 'test' ? '正在测试…' : '测试连接'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void accessPi('reload')}
            >
              {pending === 'reload' ? '正在读取…' : '重新读取'}
            </Button>
          </div>
          <div className="ms-auto flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              取消
            </Button>
            <Button type="submit" variant="default" disabled={busy || !request}>
              {pending === 'select' ? '正在保存…' : '保存并应用'}
            </Button>
          </div>
        </footer>
      </form>
    </WorkbenchDialog>
  );
};
