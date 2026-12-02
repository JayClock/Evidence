import { useId, useState } from 'react';
import { CircleAlert, CircleCheck, Info, RefreshCw } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  DialogFooter,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  WorkbenchDialog,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import type {
  AiConfigStatus,
  AiSettingsTab,
  EvidenceAiConfigApi,
} from '@evidence-poc/desktop-contracts/aiConfig';
import { aiProviderLabel, type AiSettingsFeedback } from './aiSettingsCopy';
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
  const id = useId();
  const [tab, setTab] = useState(initialTab);
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AiSettingsFeedback | null>(null);
  const [canApplyBuiltin, setCanApplyBuiltin] = useState(false);
  const [canApplyExternal, setCanApplyExternal] = useState(false);
  const builtinFormId = `${id}-builtin-model-settings-form`;
  const externalFormId = `${id}-external-cli-settings-form`;
  const busy = pending !== null;
  const run: AiSettingsTabProps['run'] = async (action, operation) => {
    if (pending) return;
    setPending(action);
    setFeedback(null);
    try {
      setFeedback(await operation());
    } catch (error) {
      setFeedback({
        tone: 'destructive',
        title: '操作失败',
        description:
          error instanceof Error
            ? error.message.replace(
                /^Error invoking remote method '[^']+': (?:Error: )?/,
                '',
              )
            : '无法更新 AI 配置。',
      });
    } finally {
      setPending(null);
    }
  };
  const props = { api, status, onStatus, pending, run };
  return (
    <WorkbenchDialog
      size="lg"
      title="AI 模型与服务配置"
      description="配置 API 密钥与默认模型，或接入本机已安装的 AI CLI（⌘/Ctrl+,）"
      busy={busy}
      onClose={onClose}
    >
      <EngineStatusBanner status={status} />
      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (value !== 'builtin' && value !== 'external') return;
          setTab(value);
          setFeedback(null);
        }}
        className="flex min-h-0 flex-col gap-3"
      >
        <TabsList className="grid w-full grid-cols-2" aria-label="AI 配置">
          <TabsTrigger disabled={busy} value="builtin">
            模型服务
          </TabsTrigger>
          <TabsTrigger disabled={busy} value="external">
            本地 CLI 助手
          </TabsTrigger>
        </TabsList>
        <TabsContent
          forceMount
          hidden={tab !== 'builtin'}
          className="min-h-0 overflow-y-auto"
          value="builtin"
        >
          <BuiltinModelSettings
            {...props}
            formId={builtinFormId}
            onCanApplyChange={setCanApplyBuiltin}
          />
        </TabsContent>
        <TabsContent
          forceMount
          hidden={tab !== 'external'}
          className="min-h-0 overflow-y-auto"
          value="external"
        >
          <ExternalAcpSettings
            {...props}
            formId={externalFormId}
            onCanApplyChange={setCanApplyExternal}
          />
        </TabsContent>
      </Tabs>
      {status?.error || feedback ? (
        <div className="flex shrink-0 flex-col gap-2">
          {status?.error ? (
            <SettingsFeedback
              tone="destructive"
              title="配置读取失败"
              description={status.error}
            />
          ) : null}
          {feedback ? <SettingsFeedback {...feedback} /> : null}
        </div>
      ) : null}
      <DialogFooter className="shrink-0 justify-between px-0 pb-0">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          loading={pending === 'reload'}
          onClick={() =>
            void run('reload', async () => {
              const next = await api.reload();
              onStatus(next);
              return next.error
                ? null
                : { tone: 'info', title: '已刷新配置和命令检测。' };
            })
          }
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          刷新配置
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            取消
          </Button>
          <Button
            type="submit"
            variant="default"
            form={tab === 'builtin' ? builtinFormId : externalFormId}
            disabled={
              busy || !(tab === 'builtin' ? canApplyBuiltin : canApplyExternal)
            }
            loading={pending === 'apply'}
          >
            保存并应用
          </Button>
        </div>
      </DialogFooter>
    </WorkbenchDialog>
  );
};

const EngineStatusBanner = ({ status }: { status: AiConfigStatus | null }) => {
  let engine = '尚未配置';
  let readiness = '待配置';
  const active = status?.agents.find(({ id }) => id === status.activeAgentId);
  const model = status?.activeModelName ?? status?.activeModelId;
  if (status?.isConfigured && active?.kind === 'external') {
    engine = active.name;
    readiness = '本地 CLI · 已就绪';
  } else if (status?.isConfigured && status.activeProviderId && model) {
    engine = `${aiProviderLabel(status.activeProviderId, status.customEndpoints)} · ${model}`;
    readiness = 'API 直连 · 已就绪';
  }
  const ready = readiness !== '待配置';

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted px-3 py-2 text-sm">
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn(
            'size-[7px] shrink-0 rounded-full',
            ready ? 'bg-success' : 'bg-neutral-dot',
          )}
        />
        <span className="shrink-0 text-muted-foreground">当前生效：</span>
        <strong className="min-w-0 truncate" title={engine}>
          {engine}
        </strong>
      </div>
      <Badge variant={ready ? 'success' : 'secondary'}>{readiness}</Badge>
    </div>
  );
};

const feedbackIcons = {
  success: CircleCheck,
  destructive: CircleAlert,
  info: Info,
};

const SettingsFeedback = ({ tone, title, description }: AiSettingsFeedback) => {
  const Icon = feedbackIcons[tone];
  return (
    <Alert variant={tone}>
      <Icon aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      {description ? <AlertDescription>{description}</AlertDescription> : null}
    </Alert>
  );
};

export interface AiSettingsTabProps {
  api: EvidenceAiConfigApi;
  status: AiConfigStatus | null;
  onStatus: (status: AiConfigStatus) => void;
  pending: string | null;
  formId: string;
  onCanApplyChange: (ready: boolean) => void;
  run: (
    action: string,
    operation: () => Promise<AiSettingsFeedback | null>,
  ) => Promise<void>;
}
