import { useState } from 'react';
import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@evidence/desktop-ui-kit';
import { Check, ChevronDown } from 'lucide-react';
import {
  isAcpAgentReady,
  type SelectAgentRequest,
} from '@evidence/desktop-contracts/aiConfig';
import type {
  AcpConfigOption,
  AcpConfigSelectChoice,
} from '@evidence/agent/browser';
import { useAiConfiguration } from '../../state/AiConfiguration';
import { useAgentSession } from '../../state/AgentSessionState';
import { thinkingLevelLabels } from './aiSettingsCopy';

const rank = ({ category }: AcpConfigOption) =>
  category === 'model'
    ? 0
    : category === 'thought_level'
      ? 1
      : category === 'mode'
        ? 2
        : 3;

type SelectOption = Extract<AcpConfigOption, { type: 'select' }>;

const currentLabel = ({ currentValue, options }: SelectOption) =>
  options
    .flatMap((entry) => ('group' in entry ? entry.options : [entry]))
    .find(({ value }) => value === currentValue)?.name ?? currentValue;

function SessionOption({
  option,
  busy,
  choose,
}: {
  option: AcpConfigOption;
  busy: boolean;
  choose: (id: string, value: string | boolean) => void;
}) {
  if (option.type === 'boolean')
    return (
      <DropdownMenuGroup>
        <DropdownMenuCheckboxItem
          checked={option.currentValue}
          disabled={busy}
          title={option.description ?? undefined}
          onCheckedChange={(value) => choose(option.id, value)}
        >
          {option.name}
        </DropdownMenuCheckboxItem>
      </DropdownMenuGroup>
    );
  const renderChoice = ({
    value,
    name,
    description,
  }: AcpConfigSelectChoice) => (
    <DropdownMenuRadioItem
      key={value}
      value={value}
      disabled={busy}
      title={description ?? undefined}
    >
      {name}
    </DropdownMenuRadioItem>
  );
  return (
    <DropdownMenuRadioGroup
      aria-label={option.name}
      value={option.currentValue}
      onValueChange={(value) => {
        if (value !== option.currentValue) choose(option.id, value);
      }}
    >
      <DropdownMenuLabel>{option.name}</DropdownMenuLabel>
      {option.options.map((entry) =>
        'group' in entry ? (
          <DropdownMenuGroup key={entry.group} aria-label={entry.name}>
            <DropdownMenuLabel>{entry.name}</DropdownMenuLabel>
            {entry.options.map(renderChoice)}
          </DropdownMenuGroup>
        ) : (
          renderChoice(entry)
        ),
      )}
    </DropdownMenuRadioGroup>
  );
}

export const AgentSwitch = () => {
  const ai = useAiConfiguration();
  const session = useAgentSession();
  const [pendingEngine, setPendingEngine] = useState(false);
  const [error, setError] = useState<{
    agentId: string;
    message: string;
  } | null>(null);
  if (!ai?.status) return null;
  const { status, selectAgent, openSettings } = ai;
  const active = status.agents.find(({ id }) => id === status.activeAgentId);
  const external = active?.kind === 'external';
  const snapshot = session?.sessionState;
  // Engine changes and workspace state arrive on different IPC channels.
  const state =
    external &&
    snapshot &&
    (snapshot.agentId === active.id || snapshot.agentId === null)
      ? snapshot
      : null;
  const options =
    state?.phase === 'ready'
      ? [...state.configOptions].sort((a, b) => rank(a) - rank(b))
      : [];
  const model = options.find(
    (option): option is SelectOption =>
      option.category === 'model' && option.type === 'select',
  );
  const engineName = external
    ? `CLI · ${active.name}${model ? ` · ${currentLabel(model)}` : ''}`
    : status.isConfigured
      ? (status.activeModelName ?? '内置模型')
      : '选择引擎';
  const suffix = external
    ? !status.isConfigured
      ? '待配置'
      : state?.phase === 'warming'
        ? '连接中…'
        : state?.phase === 'error'
          ? '未连接'
          : null
    : status.isConfigured && status.thinkingLevel !== 'off'
      ? `${thinkingLevelLabels[status.thinkingLevel]}思考`
      : null;
  const label = suffix ? `${engineName} · ${suffix}` : engineName;
  const choose = async (request: SelectAgentRequest) => {
    setPendingEngine(true);
    setError(null);
    try {
      await selectAgent(request);
    } catch {
      setError({
        agentId: status.activeAgentId,
        message: '无法切换对话引擎。',
      });
    } finally {
      setPendingEngine(false);
    }
  };
  const changeSession = async (
    action: () => Promise<void>,
    fallback: string,
  ) => {
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError({
        agentId: status.activeAgentId,
        message: cause instanceof Error ? cause.message : fallback,
      });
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
            disabled={pendingEngine || session?.pending}
            className="max-w-52 min-w-0 rounded-full"
            title={
              status.notice ??
              (state?.error ? `${label}：${state.error}` : label)
            }
            aria-label={`切换对话引擎 · ${label}`}
          >
            <span className="truncate">{engineName}</span>
            {suffix ? (
              <span
                className={cn(
                  '-ms-0.5 shrink-0',
                  state?.phase === 'error' && 'text-destructive',
                )}
              >
                {' · '}
                {suffix}
              </span>
            ) : null}
            <ChevronDown aria-hidden="true" className="size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {session && status.isConfigured && state?.phase === 'error' ? (
            <>
              <DropdownMenuGroup>
                {state.error ? (
                  <DropdownMenuLabel className="max-w-56 whitespace-normal">
                    {state.error}
                  </DropdownMenuLabel>
                ) : null}
                <DropdownMenuItem
                  disabled={session.busy}
                  onSelect={() =>
                    void changeSession(
                      session.reconnectSession,
                      '无法重新连接 CLI 会话。',
                    )
                  }
                >
                  重新连接 CLI 会话
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          ) : null}
          {session && options.length > 0 ? (
            <>
              {options.map((option) => (
                <SessionOption
                  key={option.id}
                  option={option}
                  busy={session.busy}
                  choose={(id, value) => {
                    void changeSession(
                      () => session.setConfigOption(id, value),
                      '无法切换 CLI 会话配置。',
                    );
                  }}
                />
              ))}
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuGroup>
            {status.agents
              .filter((agent) =>
                agent.source === 'builtin'
                  ? status.builtinConfigured
                  : isAcpAgentReady(agent),
              )
              .map(({ id, kind, name, registryRuntime }) => {
                const current =
                  status.isConfigured && id === status.activeAgentId;
                return (
                  <DropdownMenuItem
                    key={id}
                    onSelect={() => {
                      if (!current)
                        void choose({ agentId: id, registryRuntime });
                    }}
                  >
                    {kind === 'builtin' ? '模型服务' : name}
                    {registryRuntime ? ` · ${registryRuntime}` : null}
                    {current ? <Check aria-label="当前引擎" /> : null}
                  </DropdownMenuItem>
                );
              })}
            <DropdownMenuItem onSelect={openSettings}>
              配置模型…
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {error?.agentId === status.activeAgentId ? (
        <span role="alert" className="text-xs text-destructive">
          {error.message}
        </span>
      ) : null}
    </div>
  );
};
