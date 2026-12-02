import { useState } from 'react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@evidence-poc/desktop-ui-kit';
import { Check, ChevronDown } from 'lucide-react';
import { useAiConfiguration } from '../../state/AiConfiguration';

export const AgentSwitch = () => {
  const ai = useAiConfiguration();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  if (!ai?.status) return null;
  const { status, selectAgent, openSettings } = ai;
  const active = status.agents.find(({ id }) => id === status.activeAgentId);
  const label = !status.isConfigured
    ? '选择引擎'
    : active?.kind === 'external'
      ? `ACP · ${active.name}`
      : `内置 · ${status.activeModelName ?? 'Pi'}`;
  const choose = async (id: string) => {
    setPending(true);
    setError('');
    try {
      await selectAgent(id);
    } catch {
      setError('无法切换对话引擎。');
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="min-w-0">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={pending}
            className="max-w-32 rounded-full"
            aria-label={`切换对话引擎 · ${label}`}
          >
            <span className="truncate">{label}</span>
            <ChevronDown aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {status.agents
            .filter(({ detected }) => detected)
            .map(({ id, name }) => (
              <DropdownMenuItem
                key={id}
                onSelect={() => {
                  if (id !== status.activeAgentId) void choose(id);
                }}
              >
                {name}{' '}
                {id === status.activeAgentId ? (
                  <Check aria-label="当前引擎" />
                ) : null}
              </DropdownMenuItem>
            ))}
          <DropdownMenuItem onSelect={openSettings}>AI 设置…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
};
