import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  Boxes,
  CircleAlert,
  CircleCheck,
  Code2,
  FileText,
  Info,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Terminal,
  UserRound,
} from 'lucide-react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  DialogFooter,
  Kbd,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  WorkbenchDialog,
  cn,
} from '@evidence-poc/desktop-ui-kit';
import type {
  AiConfigStatus,
  EvidenceAiConfigApi,
} from '@evidence-poc/desktop-contracts/aiConfig';
import type {
  AppPreferences,
  AppPreferencesSnapshot,
  EvidenceSettingsApi,
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence-poc/desktop-contracts/settings';
import { aiProviderLabel, type AiSettingsFeedback } from './aiSettingsCopy';
import { BuiltinModelSettings } from './BuiltinModelSettings';
import { ExternalAcpSettings } from './ExternalAcpSettings';
import { DeliverySettings } from './DeliverySettings';
import {
  editOverlay,
  overlayDocument,
  DeploymentOverlaySettings,
} from './DeploymentOverlaySettings';
import {
  AcceptanceSettings,
  acceptanceFields,
  acceptanceNumbers,
  isAcceptanceNumber,
  type AcceptanceNumber,
  type AcceptanceNumbers,
} from './AcceptanceSettings';
import { GeneralSettings } from './GeneralSettings';
import { loadAppPreferences } from '../../state/appPreferences';

const workspaceTabs = [
  { id: 'delivery', label: '交付与契约', Icon: FileText },
  { id: 'deployment', label: '部署单元切分', Icon: Boxes },
  { id: 'acceptance', label: '验收与门禁', Icon: ShieldCheck },
] as const;
const localTabs = [
  { id: 'builtin', label: 'AI 模型服务', Icon: UserRound },
  { id: 'external', label: '本地 CLI 助手', Icon: Terminal },
  { id: 'general', label: '工作台与通用', Icon: Settings2 },
] as const;
export type SettingsTab = (
  | typeof workspaceTabs
  | typeof localTabs
)[number]['id'];
const isWorkspaceTab = (tab: SettingsTab) =>
  workspaceTabs.some(({ id }) => id === tab);
const panel =
  'min-h-0 min-w-0 overflow-y-auto overscroll-contain p-5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
const form = 'flex flex-col gap-4';
const toNumbers = ({
  acceptance,
}: WorkspaceSettingsConfig): AcceptanceNumbers => ({
  timeoutMs: String(acceptance.timeoutMs),
  concurrency: String(acceptance.concurrency),
});
const draftOf = (snapshot: WorkspaceSettingsSnapshot) => ({
  snapshot,
  config: snapshot.config,
  numbers: toNumbers(snapshot.config),
  overlay: editOverlay(snapshot.deploymentOverlay),
  overlayChanged: false,
});

export const SettingsModal = ({
  api,
  settings,
  status,
  workspace,
  shortcut,
  onStatus,
  onWorkspaceSaved,
  onClose,
  initialTab = 'builtin',
}: {
  api: EvidenceAiConfigApi;
  settings: EvidenceSettingsApi;
  status: AiConfigStatus | null;
  workspace?: { rootPath: string; name: string } | null;
  shortcut: string;
  onStatus: (status: AiConfigStatus) => void;
  onWorkspaceSaved?: () => void;
  onClose: () => void;
  initialTab?: SettingsTab;
}) => {
  const id = useId();
  const [tab, setTab] = useState(() =>
    !workspace && isWorkspaceTab(initialTab) ? 'builtin' : initialTab,
  );
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AiSettingsFeedback | null>(null);
  const [canApplyBuiltin, setCanApplyBuiltin] = useState(false);
  const [canApplyExternal, setCanApplyExternal] = useState(false);
  const [draft, setDraft] = useState<ReturnType<typeof draftOf> | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string>();
  const [local, setLocal] = useState<AppPreferencesSnapshot | null>(null);
  const [localDraft, setLocalDraft] = useState<AppPreferences | null>(null);
  const [localError, setLocalError] = useState<string>();
  const [invalid, setInvalid] = useState<AcceptanceNumber | null>(null);
  const [preview, setPreview] = useState(false);
  const builtinFormId = `${id}-builtin-model-settings-form`;
  const externalFormId = `${id}-external-cli-settings-form`;
  const workspaceFormId = `${id}-workspace-form`;
  const generalFormId = `${id}-general-form`;
  const rootPath = workspace?.rootPath;
  const busy = pending !== null;
  const workspaceTab = isWorkspaceTab(tab);
  const aiTab = tab === 'builtin' || tab === 'external';
  const readGeneral =
    tab === 'general' && local === null && localError === undefined;
  useEffect(() => {
    if (!rootPath) return;
    let active = true;
    void settings
      .getWorkspace(rootPath)
      .then((result) => {
        if (!active) return;
        if (result.success) setDraft(draftOf(result.data));
        else setWorkspaceError(result.error);
      })
      .catch((error: unknown) => {
        if (active) setWorkspaceError(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [rootPath, settings]);
  useEffect(() => {
    if (!readGeneral) return;
    let active = true;
    void loadAppPreferences(settings)
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setLocal(result.data);
          setLocalDraft(result.data.preferences);
        } else setLocalError(result.error);
      })
      .catch((error: unknown) => {
        if (active) setLocalError(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [readGeneral, settings]);

  const run: AiSettingsTabProps['run'] = async (action, operation) => {
    if (busy) return;
    setPending(action);
    setFeedback(null);
    try {
      setFeedback(await operation());
    } catch (error) {
      setFeedback({
        tone: 'destructive',
        title: '操作失败',
        description: errorText(error),
      });
    } finally {
      setPending(null);
    }
  };
  const draftedConfig = draft && {
    ...draft.config,
    acceptance: {
      ...draft.config.acceptance,
      timeoutMs:
        draft.numbers.timeoutMs === '' ? null : Number(draft.numbers.timeoutMs),
      concurrency:
        draft.numbers.concurrency === ''
          ? null
          : Number(draft.numbers.concurrency),
    },
  };
  const workspaceDirty =
    draft &&
    (JSON.stringify(draftedConfig) !== JSON.stringify(draft.snapshot.config) ||
      draft.overlayChanged);
  const localDirty =
    localDraft &&
    JSON.stringify(localDraft) !== JSON.stringify(local?.preferences);
  const saveWorkspace = () => {
    if (!draft || !rootPath) return;
    const invalidField = acceptanceNumbers.find(
      (field) =>
        !isAcceptanceNumber(
          draft.numbers[field],
          draft.snapshot.acceptanceLimits[field],
        ),
    );
    if (invalidField) {
      const range = draft.snapshot.acceptanceLimits[invalidField];
      setInvalid(invalidField);
      setTab('acceptance');
      setFeedback({
        tone: 'destructive',
        title: `${acceptanceFields[invalidField]}须为 ${range.min}–${range.max} 的整数。`,
      });
      return;
    }
    setInvalid(null);
    const config: WorkspaceSettingsConfig = {
      ...draft.config,
      acceptance: {
        ...draft.config.acceptance,
        timeoutMs: Number(draft.numbers.timeoutMs),
        concurrency: Number(draft.numbers.concurrency),
      },
    };
    const overlay = overlayDocument(draft.overlay);
    if (config.delivery.deploymentOverlay && overlay.units.length === 0) {
      setTab('deployment');
      setFeedback({ tone: 'destructive', title: '请先添加至少一个部署单元。' });
      return;
    }
    void run('apply', async () => {
      const result = await settings.updateWorkspace({
        rootPath,
        config,
        expectedRevision: draft.snapshot.revision,
        ...(config.delivery.deploymentOverlay &&
          draft.overlayChanged && { deploymentOverlay: overlay }),
      });
      if (!result.success) throw new Error(result.error);
      setDraft(draftOf(result.data));
      onWorkspaceSaved?.();
      return { tone: 'success', title: '工作区设置已保存，正在同步交付产物。' };
    });
  };
  const saveGeneral = () => {
    if (!local || !localDraft) return;
    void run('apply', async () => {
      const result = await settings.updateAppPreferences({
        ...(localDraft.canvasLens !== local.preferences.canvasLens && {
          canvasLens: localDraft.canvasLens,
        }),
        ...(localDraft.autoUpdate !== local.preferences.autoUpdate && {
          autoUpdate: localDraft.autoUpdate,
        }),
      });
      if (!result.success) throw new Error(result.error);
      setLocal(result.data);
      setLocalDraft(result.data.preferences);
      return { tone: 'success', title: '本机偏好已保存。' };
    });
  };
  const aiProps = { api, status, onStatus, pending, run };
  const workspacePanel = (label: string, content: ReactNode) => (
    <form
      id={workspaceFormId}
      aria-label={label}
      className={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        saveWorkspace();
      }}
    >
      {draft ? (
        content
      ) : workspaceError ? (
        <SettingsFeedback
          tone="destructive"
          title="工作区设置读取失败"
          description={workspaceError}
        />
      ) : (
        <p className="text-sm text-muted-foreground">正在读取工作区设置…</p>
      )}
    </form>
  );
  const nav = ({
    id,
    label,
    Icon,
  }: (typeof workspaceTabs | typeof localTabs)[number]) => (
    <TabsTrigger
      key={id}
      value={id}
      disabled={busy}
      data-dialog-autofocus={tab === id ? '' : undefined}
      className="h-9 w-full justify-start gap-2.5 px-3 text-[13px] font-medium data-[state=active]:bg-surface"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {label}
    </TabsTrigger>
  );
  const activeForm = workspaceTab
    ? workspaceFormId
    : tab === 'general'
      ? generalFormId
      : tab === 'builtin'
        ? builtinFormId
        : externalFormId;
  const canSave = workspaceTab
    ? draft !== null
    : tab === 'general'
      ? localDirty
      : tab === 'builtin'
        ? canApplyBuiltin
        : canApplyExternal;
  const dirty = workspaceDirty || localDirty;

  return (
    <WorkbenchDialog
      size="settings"
      title="设置"
      description="管理项目交付、AI 模型服务和本机应用偏好。配置 API 密钥与默认模型，或接入本机已安装的 AI CLI。"
      busy={busy}
      onClose={onClose}
      headerAccessory={
        <>
          {workspace && (
            <Badge
              variant="secondary"
              className="max-w-56"
              title={workspace.name}
            >
              <span className="truncate">{workspace.name}</span>
            </Badge>
          )}
          <Kbd>{shortcut}</Kbd>
        </>
      }
    >
      <Tabs
        value={tab}
        orientation="vertical"
        onValueChange={(value) => {
          setTab(value as SettingsTab);
          setFeedback(null);
        }}
        className="grid min-h-0 flex-1 grid-cols-[minmax(10rem,25%)_minmax(0,1fr)] lg:grid-cols-[228px_minmax(0,1fr)]"
      >
        <TabsList
          aria-label="设置分类"
          className="w-full min-w-0 flex-col items-stretch gap-1 self-stretch overflow-auto rounded-none border-r border-border p-3"
        >
          {workspace && (
            <div
              role="group"
              aria-label="项目与交付（当前工作区）"
              className="flex flex-col gap-1"
            >
              <div className="px-3 pt-1 pb-1 text-xs font-semibold text-muted-foreground">
                项目与交付 <span className="font-normal">· 当前工作区</span>
              </div>
              {workspaceTabs.map(nav)}
            </div>
          )}
          <div
            role="group"
            aria-label="本机与应用（仅本机生效）"
            className="flex flex-col gap-1"
          >
            <div className="px-3 pt-3 pb-1 text-xs font-semibold text-muted-foreground">
              本机与应用 <span className="font-normal">· 仅本机生效</span>
            </div>
            {localTabs.map(nav)}
          </div>
        </TabsList>
        {workspace && (
          <>
            <TabsContent value="delivery" className={panel}>
              {workspacePanel(
                '交付与契约',
                draft && (
                  <DeliverySettings
                    value={draft.config.delivery}
                    savedFormat={
                      draft.snapshot.config.delivery.hypermediaFormat
                    }
                    onChange={(delivery) =>
                      setDraft({
                        ...draft,
                        config: { ...draft.config, delivery },
                      })
                    }
                  />
                ),
              )}
            </TabsContent>
            <TabsContent value="deployment" className={panel}>
              {workspacePanel(
                '部署单元切分',
                draft && (
                  <DeploymentOverlaySettings
                    enabled={draft.config.delivery.deploymentOverlay}
                    draft={draft.overlay}
                    error={draft.snapshot.deploymentOverlayError}
                    onToggle={(deploymentOverlay) =>
                      setDraft({
                        ...draft,
                        config: {
                          ...draft.config,
                          delivery: {
                            ...draft.config.delivery,
                            deploymentOverlay,
                          },
                        },
                      })
                    }
                    onChange={(overlay) =>
                      setDraft({ ...draft, overlay, overlayChanged: true })
                    }
                  />
                ),
              )}
            </TabsContent>
            <TabsContent value="acceptance" className={panel}>
              {workspacePanel(
                '验收与门禁',
                draft && (
                  <AcceptanceSettings
                    value={draft.config.acceptance}
                    numbers={draft.numbers}
                    limits={draft.snapshot.acceptanceLimits}
                    invalid={invalid}
                    onChange={(acceptance) =>
                      setDraft({
                        ...draft,
                        config: { ...draft.config, acceptance },
                      })
                    }
                    onNumberChange={(field, value) => {
                      setDraft({
                        ...draft,
                        numbers: { ...draft.numbers, [field]: value },
                      });
                      if (
                        invalid === field &&
                        isAcceptanceNumber(
                          value,
                          draft.snapshot.acceptanceLimits[field],
                        )
                      ) {
                        setInvalid(null);
                        setFeedback(null);
                      }
                    }}
                  />
                ),
              )}
            </TabsContent>
          </>
        )}
        <TabsContent
          value="builtin"
          forceMount
          hidden={tab !== 'builtin'}
          className={panel}
        >
          <div className={form}>
            {tab === 'builtin' && <EngineStatusBanner status={status} />}
            <BuiltinModelSettings
              {...aiProps}
              formId={builtinFormId}
              onCanApplyChange={setCanApplyBuiltin}
            />
          </div>
        </TabsContent>
        <TabsContent
          value="external"
          forceMount
          hidden={tab !== 'external'}
          className={panel}
        >
          <div className={form}>
            {tab === 'external' && <EngineStatusBanner status={status} />}
            <ExternalAcpSettings
              {...aiProps}
              formId={externalFormId}
              onCanApplyChange={setCanApplyExternal}
            />
          </div>
        </TabsContent>
        <TabsContent value="general" className={panel}>
          <form
            id={generalFormId}
            aria-label="工作台与通用"
            className={form}
            onSubmit={(event) => {
              event.preventDefault();
              saveGeneral();
            }}
          >
            {local && localDraft ? (
              <GeneralSettings
                value={localDraft}
                updateOverride={local.autoUpdateDisabledByEnvironment}
                onChange={setLocalDraft}
              />
            ) : localError ? (
              <SettingsFeedback
                tone="destructive"
                title="本机偏好读取失败"
                description={localError}
              />
            ) : (
              <p className="text-sm text-muted-foreground">正在读取本机偏好…</p>
            )}
          </form>
        </TabsContent>
      </Tabs>
      {preview && draftedConfig && (
        <section
          id={`${id}-config-preview`}
          aria-label="工作区配置预览"
          className="max-h-[30%] shrink-0 overflow-auto overscroll-contain border-t border-border bg-muted px-5 py-3"
        >
          <h3 className="mb-2 text-xs font-semibold">.evidence/config.json</h3>
          <pre className="text-xs">
            <code>{JSON.stringify(draftedConfig, null, 2)}</code>
          </pre>
        </section>
      )}
      {((aiTab && status?.error) || feedback) && (
        <div className="flex max-h-[25%] shrink-0 flex-col gap-2 overflow-auto px-5 py-2">
          {aiTab && status?.error && (
            <SettingsFeedback
              tone="destructive"
              title="配置读取失败"
              description={status.error}
            />
          )}
          {feedback && <SettingsFeedback {...feedback} />}
        </div>
      )}
      <DialogFooter className="min-h-14 shrink-0 justify-between gap-3 bg-surface px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {draft && (
            <Button
              type="button"
              variant="outline"
              aria-expanded={preview}
              aria-controls={preview ? `${id}-config-preview` : undefined}
              onClick={() => setPreview(!preview)}
            >
              <Code2 aria-hidden="true" />
              {preview ? '收起 config.json' : '预览 config.json'}
            </Button>
          )}
          {aiTab && (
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
              <RefreshCw aria-hidden="true" />
              刷新配置
            </Button>
          )}
          {dirty && (
            <span role="status" className="text-xs font-medium text-warning">
              有未保存的更改
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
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
            form={activeForm}
            disabled={busy || !canSave}
            loading={pending === 'apply'}
          >
            保存并应用
          </Button>
        </div>
      </DialogFooter>
    </WorkbenchDialog>
  );
};

const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(
        /^Error invoking remote method '[^']+': (?:Error: )?/,
        '',
      )
    : '无法更新设置。';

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
