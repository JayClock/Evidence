import { useId, useState } from 'react';
import { ArrowUpRight, RefreshCw, Search, Terminal } from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence/desktop-ui-kit';
import {
  isAcpAgentReady,
  type AcpAgentProfile,
  type AcpRegistryStatus,
  type SelectAgentRequest,
} from '@evidence/desktop-contracts/aiConfig';
import type { AiSettingsTabProps } from './SettingsModal';

type Filter = 'all' | 'ready';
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

interface CatalogActions {
  disabled: boolean;
  onTest: (request: SelectAgentRequest) => void;
  onSelect: (request: SelectAgentRequest) => void;
  onConfigure: () => void;
}

function RegistryAgentCard({
  agent,
  active,
  pending,
  disabled,
  onTest,
  onSelect,
  onConfigure,
  onRepository,
}: CatalogActions & {
  agent: AcpAgentProfile;
  active: boolean;
  pending: string | null;
  onRepository: (id: string) => void;
}) {
  const hintId = useId();
  const ready = isAcpAgentReady(agent);
  const { registryRuntime } = agent;
  const request: SelectAgentRequest = { agentId: agent.id, registryRuntime };
  const command =
    agent.command && [agent.command, ...(agent.args ?? [])].join(' ');
  return (
    <li
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-md border border-border p-3',
        !ready && 'bg-muted/40 text-muted-foreground',
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <AgentIcon key={agent.iconUrl} url={agent.iconUrl} />
        <strong className="wrap-anywhere text-sm">{agent.name}</strong>
        {agent.version ? (
          <span className="wrap-anywhere text-xs text-muted-foreground">
            v{agent.version}
          </span>
        ) : null}
        <Badge variant={ready ? 'success' : 'secondary'}>
          {registryRuntime
            ? `${registryRuntime} ${ready ? '就绪' : '不可用'}`
            : '需要配置'}
        </Badge>
      </div>
      <div className="flex min-w-0 items-center gap-1">
        <p className="min-w-0 wrap-anywhere text-xs text-muted-foreground">
          {agent.description ? `${agent.id} · ${agent.description}` : agent.id}
        </p>
        {agent.license ? (
          <span
            className="max-w-32 truncate text-xs text-muted-foreground"
            title={agent.license}
          >
            {agent.license}
          </span>
        ) : null}
      </div>
      {command ? (
        <code className="wrap-anywhere text-xs text-muted-foreground">
          {command}
        </code>
      ) : null}
      {agent.launchHint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {agent.launchHint}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {ready ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              loading={pending === `test-${agent.id}`}
              aria-label={`测试连接 · ${agent.name}`}
              onClick={() => onTest(request)}
            >
              测试连接
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={disabled || active}
              loading={pending === `select-${agent.id}`}
              aria-label={
                active ? `使用中 · ${agent.name}` : `启用 ${agent.name}`
              }
              onClick={() => onSelect(request)}
            >
              {active ? '使用中' : '启用'}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            aria-label={`配置本地命令 · ${agent.name}`}
            aria-describedby={agent.launchHint ? hintId : undefined}
            onClick={onConfigure}
          >
            配置本地命令
          </Button>
        )}
        {agent.repository ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            aria-label={`查看仓库 · ${agent.name}`}
            onClick={() => onRepository(agent.id)}
          >
            <ArrowUpRight aria-hidden="true" />
            查看仓库
          </Button>
        ) : null}
      </div>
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
  onConfigure,
  disabled,
}: Pick<AiSettingsTabProps, 'api' | 'status' | 'onStatus' | 'pending' | 'run'> &
  CatalogActions) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase();
  const rank = (agent: AcpAgentProfile) =>
    !isAcpAgentReady(agent)
      ? 2
      : status?.isConfigured && agent.id === status.activeAgentId
        ? 0
        : 1;
  const entries = (status?.agents ?? [])
    .filter(
      (agent) =>
        agent.source === 'registry' &&
        (filter === 'all' || isAcpAgentReady(agent)) &&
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
  const candidates = entries.filter(isAcpAgentReady);
  const unavailable = entries.filter((agent) => !isAcpAgentReady(agent));
  const row = (agent: AcpAgentProfile) => (
    <RegistryAgentCard
      key={agent.id}
      agent={agent}
      active={Boolean(
        status?.isConfigured && status.activeAgentId === agent.id,
      )}
      pending={pending}
      disabled={disabled}
      onTest={onTest}
      onSelect={onSelect}
      onConfigure={onConfigure}
      onRepository={(id) => {
        void run(`repository-${id}`, async () => {
          await api.openAgentRepository(id);
          return null;
        });
      }}
    />
  );
  const registry = status?.registry;
  return (
    <>
      <p className="text-sm text-muted-foreground">
        确认目录条目显示的启动方式后，再测试连接或启用。npx 和 uvx
        首次运行可能需要联网获取软件包。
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
              if (value === 'all' || value === 'ready') setFilter(value);
            }}
            aria-label="按运行状态筛选"
            className="shrink-0"
          >
            <ToggleGroupItem value="all">全部</ToggleGroupItem>
            <ToggleGroupItem value="ready">已就绪</ToggleGroupItem>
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
            disabled={disabled || registry?.state === 'refreshing'}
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
            需要配置 · {unavailable.length} 个助手
          </summary>
          <ul
            className="mt-2 flex flex-col gap-2"
            aria-label="需要配置的 ACP 助手"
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
