import { useState } from 'react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@evidence-poc/desktop-ui-kit';
import { Check, ChevronDown } from 'lucide-react';
import { isAcpAgentReady } from '@evidence-poc/desktop-contracts/aiConfig';
import { useAiConfiguration } from '../../state/AiConfiguration';
import { thinkingLevelLabels } from './aiSettingsCopy';

export const AgentSwitch = () => {
  const ai = useAiConfiguration();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  if (!ai?.status) return null;
  const { status, selectAgent, openSettings } = ai;
  const active = status.agents.find(({ id }) => id === status.activeAgentId);
  const engineName = !status.isConfigured
    ? '选择引擎'
    : active?.kind === 'external'
      ? `CLI · ${active.name}`
      : (status.activeModelName ?? '内置模型');
  const thinking =
    status.isConfigured &&
    active?.kind !== 'external' &&
    status.thinkingLevel !== 'off'
      ? `${thinkingLevelLabels[status.thinkingLevel]}思考`
      : null;
  const label = thinking ? `${engineName} · ${thinking}` : engineName;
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
            className="max-w-52 min-w-0 rounded-full"
            title={label}
            aria-label={`切换对话引擎 · ${label}`}
          >
            <span className="truncate">{engineName}</span>
            {thinking ? (
              <span className="-ms-0.5 shrink-0">
                {' · '}
                {thinking}
              </span>
            ) : null}
            <ChevronDown aria-hidden="true" className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {status.agents
            .filter((agent) =>
              agent.source === 'builtin'
                ? status.builtinConfigured
                : isAcpAgentReady(agent),
            )
            .map(({ id, kind, name }) => (
              <DropdownMenuItem
                key={id}
                onSelect={() => {
                  if (id !== status.activeAgentId) void choose(id);
                }}
              >
                {kind === 'builtin' ? '模型服务' : name}{' '}
                {id === status.activeAgentId ? (
                  <Check aria-label="当前引擎" />
                ) : null}
              </DropdownMenuItem>
            ))}
          <DropdownMenuItem onSelect={openSettings}>配置模型…</DropdownMenuItem>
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
