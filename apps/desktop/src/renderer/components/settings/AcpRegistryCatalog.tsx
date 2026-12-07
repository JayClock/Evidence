import { useEffect, useState } from 'react';
import { ArrowUpRight, RefreshCw, Search, Terminal } from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import {
  isAcpAgentReady,
  type AcpAgentProfile,
  type AcpInstallProgress,
  type AcpRegistryStatus,
} from '@evidence-poc/desktop-contracts/aiConfig';
import type { AiSettingsTabProps } from './SettingsModal';

type Filter = 'all' | 'ready' | 'installable';
type AgentAction = 'install' | 'uninstall' | 'test' | 'select' | 'repository';
const installable = (agent: AcpAgentProfile) =>
  agent.installStatus === 'not-installed' && agent.canInstall;
const clock = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function syncText(status?: AcpRegistryStatus) {
  const lastSync = status?.fetchedAt
    ? ` · ${status.agentCount} 个助手 · ${clock.format(new Date(status.fetchedAt))}`
    : '';
  switch (status?.state) {
    case 'ready':
      return `已同步${lastSync}`;
    case 'offline':
      return `离线模式${lastSync}`;
    case 'error':
      return `同步失败${lastSync}`;
    default:
      return `正在同步 ACP 目录…${lastSync}`;
  }
}

const AgentIcon = ({ url }: { url?: string }) => {
  const [failed, setFailed] = useState(false);
  return url && !failed ? (
    <img
      src={url}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="size-4 shrink-0 object-contain"
    />
  ) : (
    <Terminal
      aria-hidden="true"
      className="size-4 shrink-0 text-muted-foreground"
    />
  );
};

function progressLabel(phase: AcpInstallProgress['phase']) {
  switch (phase) {
    case 'verifying':
      return '正在校验 SHA-256 摘要…';
    case 'extracting':
      return '正在解压安装包…';
    default:
      return '正在下载安装包…';
  }
}

function RegistryAgentCard({
  agent,
  active,
  pending,
  progress,
  onAction,
}: {
  agent: AcpAgentProfile;
  active: boolean;
  pending: string | null;
  progress?: AcpInstallProgress;
  onAction: (action: AgentAction, agentId: string) => void;
}) {
  const ready = isAcpAgentReady(agent);
  const installing =
    progress &&
    ['downloading', 'verifying', 'extracting'].includes(progress.phase);
  const percent =
    progress?.phase === 'downloading' && progress.totalBytes
      ? Math.min(
          100,
          Math.floor(
            ((progress.receivedBytes ?? 0) / progress.totalBytes) * 100,
          ),
        )
      : undefined;
  const version = agent.installedVersion ?? agent.version;
  const actionDisabled = pending !== null || installing;
  const command =
    agent.command && [agent.command, ...(agent.args ?? [])].join(' ');
  const details = [agent.id, agent.description ?? command]
    .filter(Boolean)
    .join(' · ');
  const state = installing
    ? `安装中${percent === undefined ? '' : ` · ${percent}%`}`
    : agent.installStatus === 'installed'
      ? '已安装'
      : agent.installStatus === 'runnable'
        ? `${agent.distributionKind} 就绪`
        : agent.installStatus === 'unsupported-platform'
          ? '不可用'
          : '未安装';
  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-md border border-border p-3',
        !ready && !agent.canInstall && 'bg-muted/40 text-muted-foreground',
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <AgentIcon key={agent.iconUrl} url={agent.iconUrl} />
        <strong className="wrap-anywhere text-sm">{agent.name}</strong>
        {version ? (
          <span className="wrap-anywhere text-xs text-muted-foreground">
            v{version}
          </span>
        ) : null}
        <Badge variant={ready && !installing ? 'success' : 'secondary'}>
          {state}
        </Badge>
        {agent.updateAvailable ? <Badge variant="outline">可更新</Badge> : null}
        {agent.distributionKind ? (
          <Badge variant="outline">{agent.distributionKind}</Badge>
        ) : null}
      </div>
      <div className="flex min-w-0 items-center gap-1">
        <p
          className="min-w-0 truncate text-xs text-muted-foreground"
          title={[details, command && agent.description ? command : null]
            .filter(Boolean)
            .join('\n')}
        >
          {details}
        </p>
        {agent.repository ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={pending !== null}
            aria-label={`查看仓库 · ${agent.name}`}
            onClick={() => onAction('repository', agent.id)}
          >
            <ArrowUpRight aria-hidden="true" />
          </Button>
        ) : null}
        {agent.license ? (
          <span
            className="max-w-32 truncate text-xs text-muted-foreground"
            title={agent.license}
          >
            {agent.license}
          </span>
        ) : null}
      </div>
      {agent.installHint && !installing ? (
        <p className="text-xs text-muted-foreground">{agent.installHint}</p>
      ) : null}
      {installing && progress ? (
        <div className="flex flex-col gap-1">
          <progress
            className="h-1.5 w-full accent-primary"
            value={percent}
            max={100}
            aria-label={`${agent.name} · ${progressLabel(progress.phase)}`}
          />
          <p className="text-xs text-muted-foreground">
            {progressLabel(progress.phase)}
          </p>
        </div>
      ) : progress?.phase === 'error' ? (
        <p className="text-xs text-destructive">
          {progress.error ?? '无法安装 ACP 助手。'}
        </p>
      ) : null}
      {ready || agent.canInstall || agent.canUninstall ? (
        <div className="flex flex-wrap items-center gap-2">
          {agent.canInstall && (!ready || agent.updateAvailable) ? (
            <Button
              type="button"
              size="sm"
              variant={ready ? 'outline' : 'default'}
              disabled={actionDisabled}
              loading={pending === `install-${agent.id}` && !installing}
              onClick={() => onAction('install', agent.id)}
            >
              {ready ? `更新 v${agent.version}` : '安装'}
            </Button>
          ) : null}
          {ready ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={actionDisabled}
                loading={pending === `test-${agent.id}`}
                aria-label={`测试连接 · ${agent.name}`}
                onClick={() => onAction('test', agent.id)}
              >
                测试连接
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={actionDisabled || active}
                loading={pending === `select-${agent.id}`}
                aria-label={
                  active ? `使用中 · ${agent.name}` : `启用 ${agent.name}`
                }
                onClick={() => onAction('select', agent.id)}
              >
                {active ? '使用中' : '启用'}
              </Button>
            </>
          ) : null}
          {agent.canUninstall ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={actionDisabled}
              loading={pending === `uninstall-${agent.id}`}
              className="ms-auto"
              onClick={() => onAction('uninstall', agent.id)}
            >
              卸载
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function AcpRegistryCatalog({
  api,
  status,
  onStatus,
  pending,
  run,
  onTest,
  onSelect,
}: Pick<
  AiSettingsTabProps,
  'api' | 'status' | 'onStatus' | 'pending' | 'run'
> & {
  onTest: (agentId: string) => void;
  onSelect: (agentId: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [progress, setProgress] = useState<Record<string, AcpInstallProgress>>(
    {},
  );
  const [lastFinished, setLastFinished] = useState<AcpInstallProgress>();
  useEffect(
    () =>
      api.onInstallProgress((update) => {
        setProgress((current) => ({ ...current, [update.agentId]: update }));
        if (update.phase === 'done' || update.phase === 'error')
          setLastFinished(update);
        else if (update.phase === 'downloading' && !update.receivedBytes)
          setLastFinished((previous) =>
            previous?.agentId === update.agentId ? undefined : previous,
          );
      }),
    [api],
  );
  const query = search.trim().toLocaleLowerCase();
  const rank = (agent: AcpAgentProfile) =>
    agent.id === status?.activeAgentId
      ? 0
      : isAcpAgentReady(agent)
        ? 1
        : installable(agent)
          ? 2
          : 3;
  const entries = (status?.agents ?? [])
    .filter(
      (agent) =>
        agent.source === 'registry' &&
        (filter === 'all' ||
          (filter === 'ready' ? isAcpAgentReady(agent) : installable(agent))) &&
        [agent.name, agent.id, agent.description].some((value) =>
          value?.toLocaleLowerCase().includes(query),
        ),
    )
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.name.localeCompare(b.name, 'zh-CN') ||
        a.id.localeCompare(b.id),
    );
  const candidates = entries.filter((agent) => rank(agent) < 3);
  const unavailable = entries.filter((agent) => rank(agent) === 3);
  const perform = (action: AgentAction, agentId: string) => {
    if (action === 'select') return onSelect(agentId);
    if (action === 'test') return onTest(agentId);
    void run(`${action}-${agentId}`, async () => {
      if (action === 'repository') {
        await api.openAgentRepository(agentId);
        return null;
      }
      onStatus(
        await (action === 'install'
          ? api.installAgent(agentId)
          : api.uninstallAgent(agentId)),
      );
      return {
        tone: 'success',
        title:
          action === 'install'
            ? '已安装本地 CLI 助手。'
            : '已卸载本地 CLI 助手。',
      };
    });
  };
  const row = (agent: AcpAgentProfile) => (
    <RegistryAgentCard
      key={agent.id}
      agent={agent}
      active={status?.activeAgentId === agent.id}
      pending={pending}
      progress={progress[agent.id]}
      onAction={perform}
    />
  );
  const registry = status?.registry;
  return (
    <>
      <p className="text-sm text-muted-foreground">
        从官方 ACP Registry 同步可用助手。助手在本机运行，请按需在 CLI
        中完成登录。
      </p>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-44 flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="搜索助手"
              placeholder="搜索名称、ID 或简介…"
              className="ps-8"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <ToggleGroup
            type="single"
            value={filter}
            onValueChange={(value) => {
              if (
                value === 'all' ||
                value === 'ready' ||
                value === 'installable'
              )
                setFilter(value);
            }}
            aria-label="按安装状态筛选"
            className="shrink-0"
          >
            <ToggleGroupItem value="all">全部</ToggleGroupItem>
            <ToggleGroupItem value="ready">已就绪</ToggleGroupItem>
            <ToggleGroupItem value="installable">可安装</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            title={registry?.error}
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full',
                registry?.state === 'ready' ? 'bg-success' : 'bg-neutral-dot',
              )}
            />
            {syncText(registry)}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending !== null || registry?.state === 'refreshing'}
            loading={pending === 'refresh-registry'}
            onClick={() =>
              void run('refresh-registry', async () => {
                onStatus(await api.refreshRegistry());
                return null;
              })
            }
          >
            <RefreshCw aria-hidden="true" />
            刷新列表
          </Button>
        </div>
      </div>
      <span role="status" className="sr-only">
        {status ? `找到 ${entries.length} 个助手` : ''}
      </span>
      <span role="status" className="sr-only">
        {lastFinished
          ? `${status?.agents.find(({ id }) => id === lastFinished.agentId)?.name ?? lastFinished.agentId} · ${lastFinished.phase === 'done' ? '安装完成' : '安装失败'}`
          : ''}
      </span>
      {candidates.length ? (
        <ul className="flex flex-col gap-2" aria-label="ACP 助手目录">
          {candidates.map(row)}
        </ul>
      ) : null}
      {unavailable.length ? (
        <details
          open={Boolean(query) || undefined}
          className="rounded-md border border-border p-3"
        >
          <summary className="cursor-pointer text-sm text-muted-foreground">
            暂不可用 · {unavailable.length} 个助手
          </summary>
          <ul
            className="mt-2 flex flex-col gap-2"
            aria-label="暂不可用的 ACP 助手"
          >
            {unavailable.map(row)}
          </ul>
        </details>
      ) : null}
      {entries.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">
          {registry?.agentCount
            ? '没有符合条件的助手。'
            : registry?.state === 'offline' || registry?.state === 'error'
              ? '暂无缓存目录；仍可使用内置 Pi 或自定义 CLI 命令。'
              : '暂无目录条目。'}
        </p>
      ) : null}
    </>
  );
}
