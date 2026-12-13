import { Button } from '@evidence/desktop-ui-kit';

import { useAiConfiguration } from '../../state/AiConfiguration';

export const AiModelStatusPill = ({
  compact = false,
  size,
}: {
  compact?: boolean;
  size?: 'xs';
}) => {
  const ai = useAiConfiguration();
  if (!ai) return null;
  const active = ai.status?.agents.find(
    ({ id }) => id === ai.status?.activeAgentId,
  );
  const label =
    ai.status === null
      ? 'AI · 正在检测'
      : ai.status.error
        ? 'AI · 配置异常'
        : ai.aiConfigured
          ? active?.kind === 'external'
            ? `CLI · ${active.name}`
            : (ai.status.activeModelName ?? ai.status.activeModelId)
          : 'AI · 未配置';

  if (compact) {
    return (
      <Button
        type="button"
        onClick={ai.openBuiltinSettings}
        aria-label={`配置大模型：${label}`}
        title={`配置大模型：${label}`}
        className="max-w-40 rounded-full border-border bg-background px-2.5 font-medium hover:bg-muted"
        size="xs"
      >
        {ai.aiConfigured ? (
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-success"
          />
        ) : null}
        <span className="truncate">{label}</span>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size={size}
      onClick={ai.openBuiltinSettings}
      aria-label="配置大模型"
      title="打开 AI 模型服务设置"
      className="max-w-48 rounded-md border-border px-2.5 font-medium hover:bg-muted"
    >
      {ai.aiConfigured ? (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-success"
        />
      ) : null}
      <span className="truncate">{label}</span>
    </Button>
  );
};
