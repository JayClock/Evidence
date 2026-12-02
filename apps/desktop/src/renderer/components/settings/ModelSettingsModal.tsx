import { useState } from 'react';
import {
  Button,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  WorkbenchDialog,
} from '@evidence-poc/desktop-ui-kit';
import {
  BUILTIN_AGENT_ID,
  type AiConfigStatus,
  type AiSettingsTab,
  type EvidenceAiConfigApi,
} from '@evidence-poc/desktop-contracts/aiConfig';
import { BuiltinModelSettings } from './BuiltinModelSettings';
import { ExternalAcpSettings } from './ExternalAcpSettings';

export const ModelSettingsModal = ({
  api,
  status,
  onStatus,
  onClose,
  initialTab = 'builtin',
}: {
  api: EvidenceAiConfigApi;
  status: AiConfigStatus | null;
  onStatus: (status: AiConfigStatus) => void;
  onClose: () => void;
  initialTab?: AiSettingsTab;
}) => {
  const [tab, setTab] = useState(initialTab);
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const active = status?.agents.find(({ id }) => id === status.activeAgentId);
  const engine =
    active?.id === BUILTIN_AGENT_ID
      ? `内置 Pi${status?.activeModelName ? ` · ${status.activeModelName}` : ''}`
      : active
        ? `外部 ACP · ${active.name}`
        : '正在读取配置';
  const run = async (action: string, operation: () => Promise<string>) => {
    if (pending) return;
    setPending(action);
    setMessage('');
    try {
      setMessage(await operation());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '无法更新 AI 配置。');
    } finally {
      setPending(null);
    }
  };
  const props = { api, status, onStatus, pending, run };
  return (
    <WorkbenchDialog
      size="lg"
      title="大模型配置 (AI Model Settings)"
      description="配置内置模型或接入本机 ACP Agent（⌘/Ctrl+,）"
      busy={pending !== null}
      onClose={onClose}
    >
      <div className="rounded-md border border-border bg-muted px-3 py-2 text-sm">
        <span className="text-muted-foreground">当前对话引擎：</span>
        <strong>{engine}</strong>
      </div>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as AiSettingsTab);
          setMessage('');
        }}
        className="flex min-h-0 flex-col gap-3"
      >
        <TabsList variant="underline" aria-label="AI 引擎设置">
          <TabsTrigger disabled={pending !== null} value="builtin">
            内置 Pi
          </TabsTrigger>
          <TabsTrigger disabled={pending !== null} value="external">
            外部 Agent · ACP
          </TabsTrigger>
        </TabsList>
        <TabsContent
          forceMount
          hidden={tab !== 'builtin'}
          className="min-h-0 overflow-y-auto"
          value="builtin"
        >
          <BuiltinModelSettings {...props} />
        </TabsContent>
        <TabsContent
          forceMount
          hidden={tab !== 'external'}
          className="min-h-0 overflow-y-auto"
          value="external"
        >
          <ExternalAcpSettings {...props} />
        </TabsContent>
      </Tabs>
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border pt-3">
        <div className="min-w-0 text-sm">
          {status?.error ? (
            <p role="alert" className="text-destructive">
              {status.error}
            </p>
          ) : null}
          <p role="status">{message || (pending ? '正在处理…' : '')}</p>
        </div>
        <ButtonReload
          busy={pending !== null}
          onReload={() =>
            void run('reload', async () => {
              onStatus(await api.reload());
              return '已刷新配置和命令检测。';
            })
          }
        />
      </div>
    </WorkbenchDialog>
  );
};

const ButtonReload = ({
  busy,
  onReload,
}: {
  busy: boolean;
  onReload: () => void;
}) => (
  <Button type="button" variant="outline" disabled={busy} onClick={onReload}>
    刷新配置
  </Button>
);

export interface AiSettingsTabProps {
  api: EvidenceAiConfigApi;
  status: AiConfigStatus | null;
  onStatus: (status: AiConfigStatus) => void;
  pending: string | null;
  run: (action: string, operation: () => Promise<string>) => Promise<void>;
}
