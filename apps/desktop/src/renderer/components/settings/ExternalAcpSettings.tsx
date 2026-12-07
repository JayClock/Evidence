import { useEffect, useId, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Badge,
  Button,
  Input,
  Label,
  Textarea,
} from '@evidence-poc/desktop-ui-kit';
import {
  CUSTOM_AGENT_ID,
  isAcpAgentReady,
  type AcpAgentProfile,
  type SelectAgentRequest,
} from '@evidence-poc/desktop-contracts/aiConfig';
import { connectionTestFeedback } from './aiSettingsCopy';
import type { AiSettingsTabProps } from './SettingsModal';

export const ExternalAcpSettings = ({
  api,
  status,
  onStatus,
  run,
  pending,
  formId,
  onCanApplyChange,
}: AiSettingsTabProps) => {
  const custom = status?.agents.find(({ id }) => id === CUSTOM_AGENT_ID);
  const busy = pending !== null;
  const test = (request: SelectAgentRequest) =>
    void run(`test-${request.agentId}`, async () =>
      connectionTestFeedback(await api.testAgentHandshake(request)),
    );
  const select = (request: SelectAgentRequest, onApplied?: () => void) =>
    void run(
      request.profile ? 'apply' : `select-${request.agentId}`,
      async () => {
        onStatus(await api.selectAgent(request));
        onApplied?.();
        return { tone: 'success', title: '已启用本地 CLI 助手。' };
      },
    );
  return (
    <div className="flex flex-col gap-3 px-1 py-1">
      <p className="text-sm text-muted-foreground">
        先在本机安装并登录对应的 AI CLI。Evidence 会复用 CLI 登录状态。
      </p>
      <ul className="flex flex-col gap-2" aria-label="本地 CLI 助手预设">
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
                  <Badge
                    variant={isAcpAgentReady(profile) ? 'success' : 'secondary'}
                  >
                    {isAcpAgentReady(profile) ? '已就绪' : '未安装'}
                  </Badge>
                </span>
                <code className="text-xs wrap-break-word text-muted-foreground">
                  {[profile.command, ...(profile.args ?? [])].join(' ')}
                </code>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || !isAcpAgentReady(profile)}
                  loading={pending === `test-${profile.id}`}
                  aria-label={`测试连接 · ${profile.name}`}
                  onClick={() => test({ agentId: profile.id })}
                >
                  测试连接
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    busy ||
                    !isAcpAgentReady(profile) ||
                    status.activeAgentId === profile.id
                  }
                  loading={pending === `select-${profile.id}`}
                  aria-label={
                    status.activeAgentId === profile.id
                      ? `使用中 · ${profile.name}`
                      : `启用 ${profile.name}`
                  }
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
          testing={pending === `test-${CUSTOM_AGENT_ID}`}
          formId={formId}
          onCanApplyChange={onCanApplyChange}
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
  testing,
  formId,
  onCanApplyChange,
  onTest,
  onSelect,
}: {
  profile: AcpAgentProfile;
  busy: boolean;
  testing: boolean;
  formId: string;
  onCanApplyChange: AiSettingsTabProps['onCanApplyChange'];
  onTest: (request: SelectAgentRequest) => void;
  onSelect: (request: SelectAgentRequest, onApplied: () => void) => void;
}) => {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(profile.name);
  const [command, setCommand] = useState(profile.command ?? '');
  const [args, setArgs] = useState(profile.args?.join('\n') ?? '');
  const [env, setEnv] = useState('');
  const [mcp, setMcp] = useState(profile.supportsMcpPassthrough);
  const [error, setError] = useState('');
  const canApply = open && Boolean(name.trim() && command.trim());
  useEffect(() => {
    onCanApplyChange(canApply);
    return () => onCanApplyChange(false);
  }, [canApply, onCanApplyChange]);

  const submit = (action: (request: SelectAgentRequest) => void) => {
    if (busy || !canApply) return;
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
    <details
      className="rounded-md border border-border p-3"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer text-sm font-medium">
        自定义 CLI 命令
        {profile.command
          ? ` · ${isAcpAgentReady(profile) ? '已检测到' : '未检测到'}`
          : ''}
      </summary>
      <form
        id={formId}
        method="post"
        className="mt-3 flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit((request) => onSelect(request, () => setEnv('')));
        }}
      >
        <Label htmlFor={`${id}-name`}>显示名称</Label>
        <Input
          id={`${id}-name`}
          name="name"
          disabled={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Label htmlFor={`${id}-command`}>可执行命令或绝对路径</Label>
        <Input
          id={`${id}-command`}
          name="command"
          disabled={busy}
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          spellCheck={false}
        />
        <Label htmlFor={`${id}-args`}>启动参数（每行一个）</Label>
        <Textarea
          id={`${id}-args`}
          name="args"
          disabled={busy}
          rows={2}
          value={args}
          onChange={(event) => setArgs(event.target.value)}
          spellCheck={false}
        />
        <Label htmlFor={`${id}-env`}>环境变量（每行 NAME=value）</Label>
        <Textarea
          id={`${id}-env`}
          name="env"
          disabled={busy}
          rows={2}
          value={env}
          onChange={(event) => {
            setEnv(event.target.value);
            setError('');
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-env-error` : undefined}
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
            name="supportsMcpPassthrough"
            checked={mcp}
            disabled={busy}
            onChange={(event) => setMcp(event.target.checked)}
          />{' '}
          接入 Evidence 画布工具
        </label>
        {error ? (
          <Alert variant="destructive" id={`${id}-env-error`}>
            <AlertTitle>{error}</AlertTitle>
          </Alert>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy || !canApply}
            loading={testing}
            aria-label="测试连接 · 自定义命令"
            onClick={() => submit(onTest)}
          >
            测试连接
          </Button>
        </div>
      </form>
    </details>
  );
};
