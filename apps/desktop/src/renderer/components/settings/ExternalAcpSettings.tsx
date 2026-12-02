import { useId, useState } from 'react';
import {
  Badge,
  Button,
  Input,
  Label,
  Textarea,
} from '@evidence-poc/desktop-ui-kit';
import {
  CUSTOM_AGENT_ID,
  type AcpAgentProfile,
  type SelectAgentRequest,
} from '@evidence-poc/desktop-contracts/aiConfig';
import type { AiSettingsTabProps } from './ModelSettingsModal';

export const ExternalAcpSettings = ({
  api,
  status,
  onStatus,
  run,
  pending,
}: AiSettingsTabProps) => {
  const custom = status?.agents.find(({ id }) => id === CUSTOM_AGENT_ID);
  const busy = pending !== null;
  const test = (request: SelectAgentRequest) =>
    void run('handshake', async () => {
      const result = await api.testAgentHandshake(request);
      return result.success
        ? `ACP v1 握手成功 · ${result.latencyMs ?? 0} ms`
        : (result.error ?? 'ACP 握手失败。');
    });
  const select = (request: SelectAgentRequest) =>
    void run('select', async () => {
      onStatus(await api.selectAgent(request));
      return '已切换对话引擎。';
    });
  return (
    <div className="flex flex-col gap-3 px-1 py-1">
      <p className="text-sm text-muted-foreground">
        先在本机安装 ACP 命令并登录对应 CLI。Evidence 会复用 CLI 登录状态。
      </p>
      <ul className="flex flex-col gap-2" aria-label="外部 ACP 预设">
        {status?.agents
          .filter(
            ({ kind, id }) => kind === 'external' && id !== CUSTOM_AGENT_ID,
          )
          .map((profile) => (
            <li
              key={profile.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3"
            >
              <div className="flex flex-col gap-1">
                <span className="font-medium">
                  {profile.name}{' '}
                  <Badge variant={profile.detected ? 'success' : 'secondary'}>
                    {profile.detected ? '已检测到' : '未安装'}
                  </Badge>
                </span>
                <code className="text-xs text-muted-foreground">
                  {[profile.command, ...(profile.args ?? [])].join(' ')}
                </code>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !profile.detected}
                  aria-label={`测试 ACP 握手 · ${profile.name}`}
                  onClick={() => test({ agentId: profile.id })}
                >
                  测试 ACP 握手
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    busy ||
                    !profile.detected ||
                    status.activeAgentId === profile.id
                  }
                  aria-label={`启用 ${profile.name}`}
                  onClick={() => select({ agentId: profile.id })}
                >
                  {status.activeAgentId === profile.id ? '使用中' : '启用'}
                </Button>
              </div>
            </li>
          ))}
      </ul>
      {custom ? (
        <CustomAcpFields
          profile={custom}
          busy={busy}
          onTest={test}
          onSelect={select}
        />
      ) : null}
    </div>
  );
};

const CustomAcpFields = ({
  profile,
  busy,
  onTest,
  onSelect,
}: {
  profile: AcpAgentProfile;
  busy: boolean;
  onTest: (request: SelectAgentRequest) => void;
  onSelect: (request: SelectAgentRequest) => void;
}) => {
  const id = useId();
  const [name, setName] = useState(profile.name);
  const [command, setCommand] = useState(profile.command ?? '');
  const [args, setArgs] = useState(profile.args?.join('\n') ?? '');
  const [env, setEnv] = useState('');
  const [mcp, setMcp] = useState(profile.supportsMcpPassthrough);
  const [error, setError] = useState('');
  const submit = (action: (request: SelectAgentRequest) => void) => {
    const entries = env.split(/\r?\n/).filter((line) => line.trim());
    if (entries.some((line) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(line))) {
      setError('每行使用 NAME=value 格式。');
      return;
    }
    setError('');
    const variables = Object.fromEntries(
      entries.map((line) => {
        const equals = line.indexOf('=');
        return [line.slice(0, equals), line.slice(equals + 1)];
      }),
    );
    action({
      agentId: CUSTOM_AGENT_ID,
      profile: {
        name,
        command,
        args: args.split(/\r?\n/).filter(Boolean),
        env: entries.length ? variables : undefined,
        supportsMcpPassthrough: mcp,
      },
    });
  };
  return (
    <details className="rounded-md border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">
        自定义 ACP 命令
        {profile.command
          ? ` · ${profile.detected ? '已检测到' : '未检测到'}`
          : ''}
      </summary>
      <div className="mt-3 flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>显示名称</Label>
        <Input
          id={`${id}-name`}
          disabled={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Label htmlFor={`${id}-command`}>可执行命令或绝对路径</Label>
        <Input
          id={`${id}-command`}
          disabled={busy}
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          spellCheck={false}
        />
        <Label htmlFor={`${id}-args`}>启动参数（每行一个）</Label>
        <Textarea
          id={`${id}-args`}
          disabled={busy}
          rows={2}
          value={args}
          onChange={(event) => setArgs(event.target.value)}
          spellCheck={false}
        />
        <Label htmlFor={`${id}-env`}>环境变量（每行 NAME=value）</Label>
        <Textarea
          id={`${id}-env`}
          disabled={busy}
          rows={2}
          value={env}
          onChange={(event) => setEnv(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder={
            profile.envNames?.length
              ? `留空保留 ${profile.envNames.join('、')}`
              : undefined
          }
        />
        <label className="flex min-h-6 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mcp}
            disabled={busy}
            onChange={(event) => setMcp(event.target.checked)}
          />{' '}
          接入 Evidence 画布工具（MCP）
        </label>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy || !name.trim() || !command.trim()}
            onClick={() => submit(onTest)}
          >
            测试自定义 ACP 握手
          </Button>
          <Button
            type="button"
            disabled={busy || !name.trim() || !command.trim()}
            onClick={() =>
              submit((request) => {
                onSelect(request);
                setEnv('');
              })
            }
          >
            保存并启用
          </Button>
        </div>
      </div>
    </details>
  );
};
