import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  FormProvider,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  DEFAULT_WORKSPACE_CONFIG,
  WORKSPACE_ACCEPTANCE_LIMITS,
} from '@evidence/delivery-contracts';
import { equalJsonData } from '@evidence/schema';
import {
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
} from '@evidence/desktop-ui-kit';
import {
  CUSTOM_AGENT_ID,
  isAcpAgentReady,
  type AiConfigStatus,
  type EvidenceAiConfigApi,
} from '@evidence/desktop-contracts/aiConfig';
import type {
  AppPreferences,
  AppPreferencesSnapshot,
  EvidenceSettingsApi,
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence/desktop-contracts/settings';
import { aiProviderLabel, type AiSettingsFeedback } from './aiSettingsCopy';
import {
  BuiltinModelSettings,
  type EndpointEditor,
} from './BuiltinModelSettings';
import { ExternalAcpSettings } from './ExternalAcpSettings';
import { DeliverySettings } from './DeliverySettings';
import { AcceptanceSettings } from './AcceptanceSettings';
import {
  workspaceConfigFromForm,
  workspaceFormDefaults,
  workspaceFormSchema,
} from './workspaceSettingsForm';
import {
  builtinSettingsDefaults,
  builtinSettingsSchema,
  externalSettingsDefaults,
  externalSettingsSchema,
} from './settingsForms';
import { McpStatusPill } from '../McpStatusPill';
import { GeneralSettings } from './GeneralSettings';
import { loadAppPreferences } from '../../state/appPreferences';

const workspaceTabs = [
  { id: 'delivery', label: '交付与契约', Icon: FileText },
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
  'min-h-0 min-w-0 overflow-y-auto overscroll-contain p-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
const form = 'flex flex-col gap-5';
interface WorkspaceError {
  field: string;
  message: string;
}

function firstWorkspaceError(
  errors: FieldErrors<WorkspaceSettingsConfig>,
): WorkspaceError | undefined {
  function find(issue: unknown, field: string): WorkspaceError | undefined {
    if (!issue || typeof issue !== 'object') return;
    if ('message' in issue && typeof issue.message === 'string')
      return { field, message: issue.message };
    for (const [name, value] of Object.entries(issue)) {
      const error = find(value, field ? `${field}.${name}` : name);
      if (error) return error;
    }
    return undefined;
  }
  return find(errors, '');
}

function WorkspaceSettingsForm({
  focusRequest,
  summary,
  ...props
}: ComponentProps<'form'> & {
  focusRequest?: { field: string };
  summary: RefObject<HTMLDivElement | null>;
}) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!focusRequest) return undefined;
    const frame = requestAnimationFrame(() => {
      const row = Array.from(
        form.current?.querySelectorAll<HTMLElement>('[data-settings-field]') ??
          [],
      ).find((element) => element.dataset.settingsField === focusRequest.field);
      const control = row?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not(:disabled), [role="combobox"]:not(:disabled)',
      );
      (control ?? summary.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [focusRequest, summary]);
  return <form ref={form} {...props} />;
}

interface SettingsModalProps {
  api: EvidenceAiConfigApi;
  settings: EvidenceSettingsApi;
  status: AiConfigStatus | null;
  workspace?: { rootPath: string; name: string } | null;
  shortcut: string;
  onStatus: (status: AiConfigStatus) => void;
  onWorkspaceSaved?: () => void;
  onClose: () => void;
  open?: boolean;
  onExited?: () => void;
  initialTab?: SettingsTab;
}

export function SettingsModal(props: SettingsModalProps) {
  return (
    <SettingsModalSession key={props.workspace?.rootPath ?? ''} {...props} />
  );
}

const SettingsModalSession = ({
  api,
  settings,
  status,
  workspace,
  shortcut,
  onStatus,
  onWorkspaceSaved,
  onClose,
  open,
  onExited,
  initialTab = 'builtin',
}: SettingsModalProps) => {
  const id = useId();
  const [tab, setTab] = useState(() =>
    !workspace && isWorkspaceTab(initialTab) ? 'builtin' : initialTab,
  );
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AiSettingsFeedback | null>(null);
  const [snapshot, setSnapshot] = useState<WorkspaceSettingsSnapshot | null>(
    null,
  );
  const [endpointEditor, setEndpointEditor] = useState<EndpointEditor>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const inFlight = useRef(false);
  const active = useRef(false);
  const [workspaceError, setWorkspaceError] = useState<string>();
  const [local, setLocal] = useState<AppPreferencesSnapshot | null>(null);
  const [localDraft, setLocalDraft] = useState<AppPreferences | null>(null);
  const [localError, setLocalError] = useState<string>();
  const [focusRequest, setFocusRequest] = useState<{ field: string }>();
  const validationSummary = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState(false);
  const builtinFormId = `${id}-builtin-model-settings-form`;
  const externalFormId = `${id}-external-cli-settings-form`;
  const workspaceFormId = `${id}-workspace-form`;
  const generalFormId = `${id}-general-form`;
  const rootPath = workspace?.rootPath;
  const limits = snapshot?.acceptanceLimits ?? WORKSPACE_ACCEPTANCE_LIMITS;
  const workspaceResolver = useMemo(
    () => zodResolver(workspaceFormSchema(limits), undefined, { mode: 'sync' }),
    [limits],
  );
  const workspaceForm = useForm({
    resolver: workspaceResolver,
    defaultValues: workspaceFormDefaults(DEFAULT_WORKSPACE_CONFIG),
    shouldFocusError: false,
  });
  const {
    reset: resetWorkspace,
    trigger: validateWorkspace,
    formState: {
      errors,
      isDirty: workspaceDirty,
      isSubmitting: workspaceSubmitting,
    },
  } = workspaceForm;
  const builtinForm = useForm({
    resolver: zodResolver(builtinSettingsSchema, undefined, { mode: 'sync' }),
    defaultValues: builtinSettingsDefaults(status),
  });
  const {
    reset: resetBuiltin,
    formState: {
      defaultValues: builtinBaseline,
      isDirty: builtinDirty,
      isSubmitting: builtinSubmitting,
    },
  } = builtinForm;
  const customProfile = status?.agents.find(({ id }) => id === CUSTOM_AGENT_ID);
  const externalForm = useForm({
    resolver: zodResolver(externalSettingsSchema, undefined, { mode: 'sync' }),
    defaultValues: externalSettingsDefaults(customProfile),
  });
  const {
    reset: resetExternal,
    formState: {
      defaultValues: externalBaseline,
      isDirty: externalDirty,
      isSubmitting: externalSubmitting,
    },
  } = externalForm;
  const [providerId, modelId] = useWatch({
    control: builtinForm.control,
    name: ['providerId', 'modelId'],
  });
  const workspaceValues = useWatch({ control: workspaceForm.control });
  const [customName, customCommand] = useWatch({
    control: externalForm.control,
    name: ['name', 'command'],
  });
  const model = status?.availableModels.find(
    (entry) => entry.provider === providerId && entry.id === modelId,
  );
  const submitting =
    workspaceSubmitting || builtinSubmitting || externalSubmitting;
  const busy = submitting || pending !== null;
  const workspaceTab = isWorkspaceTab(tab);
  const aiTab = tab === 'builtin' || tab === 'external';
  const readGeneral =
    tab === 'general' && local === null && localError === undefined;
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (builtinDirty || builtinSubmitting) return;
    const next = builtinSettingsDefaults(status);
    if (!equalJsonData(builtinBaseline, next)) resetBuiltin(next);
  }, [builtinBaseline, builtinDirty, builtinSubmitting, resetBuiltin, status]);
  useEffect(() => {
    if (externalDirty || externalSubmitting) return;
    const next = externalSettingsDefaults(customProfile);
    if (!equalJsonData(externalBaseline, next)) resetExternal(next);
  }, [
    customProfile,
    externalBaseline,
    externalDirty,
    externalSubmitting,
    resetExternal,
  ]);
  useEffect(() => {
    if (!rootPath) return;
    let active = true;
    void settings
      .getWorkspace(rootPath)
      .then((result) => {
        if (!active) return;
        if (result.success) {
          setSnapshot(result.data);
          resetWorkspace(workspaceFormDefaults(result.data.config));
        } else setWorkspaceError(result.error);
      })
      .catch((error: unknown) => {
        if (active) setWorkspaceError(errorText(error));
      });
    return () => {
      active = false;
    };
  }, [rootPath, settings, resetWorkspace]);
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
    if (inFlight.current || !active.current) return;
    inFlight.current = true;
    if (action) setPending(action);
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
      inFlight.current = false;
      if (action) setPending(null);
    }
  };
  const workspaceValidationError = firstWorkspaceError(errors);
  const hasWorkspaceError = Boolean(workspaceValidationError);
  useEffect(() => {
    // The resolver can attach errors to fields on either page or to the form.
    if (hasWorkspaceError && !workspaceSubmitting) void validateWorkspace();
  }, [
    hasWorkspaceError,
    validateWorkspace,
    workspaceSubmitting,
    workspaceValues,
  ]);
  const localDirty =
    localDraft &&
    JSON.stringify(localDraft) !== JSON.stringify(local?.preferences);
  const saveWorkspace = workspaceForm.handleSubmit(
    async (config) => {
      if (!snapshot || !rootPath || busy) return;
      setFocusRequest(undefined);
      await run(null, async () => {
        const result = await settings.updateWorkspace({
          rootPath,
          config,
          expectedRevision: snapshot.revision,
        });
        if (!result.success) throw new Error(result.error);
        if (!active.current) return null;
        setSnapshot(result.data);
        resetWorkspace(workspaceFormDefaults(result.data.config));
        onWorkspaceSaved?.();
        return {
          tone: 'success',
          title: '工作区设置已保存，正在同步交付产物。',
        };
      });
    },
    (errors) => {
      const first = firstWorkspaceError(errors);
      if (!first) return;
      setFeedback(null);
      setTab(first.field.startsWith('acceptance.') ? 'acceptance' : 'delivery');
      setFocusRequest(first);
    },
  );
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
        ...(localDraft.defaultProjectsDir !==
          local.preferences.defaultProjectsDir && {
          defaultProjectsDir: localDraft.defaultProjectsDir,
        }),
        ...(localDraft.reopenLastProject !==
          local.preferences.reopenLastProject && {
          reopenLastProject: localDraft.reopenLastProject,
        }),
        ...(localDraft.closeDashboardOnOpen !==
          local.preferences.closeDashboardOnOpen && {
          closeDashboardOnOpen: localDraft.closeDashboardOnOpen,
        }),
      });
      if (!result.success) throw new Error(result.error);
      setLocal(result.data);
      setLocalDraft(result.data.preferences);
      return { tone: 'success', title: '本机偏好已保存。' };
    });
  };
  const aiProps = { api, status, onStatus, pending, run };
  const workspacePanel = (
    section: (typeof workspaceTabs)[number],
    content: ReactNode,
  ) => (
    <WorkspaceSettingsForm
      id={`${workspaceFormId}-${section.id}`}
      focusRequest={section.id === tab && !busy ? focusRequest : undefined}
      summary={validationSummary}
      aria-label={section.label}
      className={form}
      method="post"
      noValidate
      onSubmit={saveWorkspace}
    >
      {snapshot ? (
        <fieldset disabled={busy} className="contents">
          {content}
        </fieldset>
      ) : workspaceError ? (
        <SettingsFeedback
          tone="destructive"
          title="工作区设置读取失败"
          description={workspaceError}
        />
      ) : (
        <p className="text-sm text-muted-foreground">正在读取工作区设置…</p>
      )}
    </WorkspaceSettingsForm>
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
      className="h-8 w-full justify-start gap-2.5 rounded-md px-2.5 text-[13px] font-medium text-secondary-foreground hover:bg-muted data-[state=active]:bg-accent data-[state=active]:font-semibold"
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {label}
    </TabsTrigger>
  );
  const activeForm = workspaceTab
    ? `${workspaceFormId}-${tab}`
    : tab === 'general'
      ? generalFormId
      : tab === 'builtin'
        ? builtinFormId
        : externalFormId;
  const canSave = workspaceTab
    ? snapshot !== null
    : tab === 'general'
      ? localDirty
      : tab === 'builtin'
        ? Boolean(model) && !endpointEditor
        : Boolean(
            customProfile &&
              customOpen &&
              customName.trim() &&
              customCommand.trim(),
          );
  const dirty = workspaceDirty || localDirty;
  const close = () => {
    resetWorkspace();
    resetBuiltin();
    resetExternal();
    setEndpointEditor(null);
    setCustomOpen(false);
    setPreview(false);
    setFocusRequest(undefined);
    setFeedback(null);
    setLocalDraft(local?.preferences ?? null);
    onClose();
  };

  return (
    <WorkbenchDialog
      size="settings"
      open={open}
      onExited={onExited}
      title="设置"
      description="管理项目交付、AI 模型服务和本机应用偏好。配置 API 密钥与默认模型，或接入本机已安装的 AI CLI。"
      busy={busy}
      onClose={close}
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
          setFocusRequest(undefined);
          setFeedback(null);
        }}
        className="grid min-h-0 flex-1 grid-cols-[minmax(10rem,25%)_minmax(0,1fr)] lg:grid-cols-[228px_minmax(0,1fr)]"
      >
        <TabsList
          aria-label="设置分类"
          variant="plain"
          className="w-full min-w-0 flex-col items-stretch gap-4 self-stretch overflow-auto border-r border-border bg-background px-3 py-4"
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
            <div className="px-3 py-1 text-xs font-semibold text-muted-foreground">
              本机与应用 <span className="font-normal">· 仅本机生效</span>
            </div>
            {localTabs.map(nav)}
          </div>
        </TabsList>
        {workspace && (
          <FormProvider {...workspaceForm}>
            <TabsContent value="delivery" className={panel}>
              {workspacePanel(
                workspaceTabs[0],
                snapshot && (
                  <DeliverySettings
                    saved={workspaceFormDefaults(snapshot.config).delivery}
                    ranges={limits}
                  />
                ),
              )}
            </TabsContent>
            <TabsContent value="acceptance" className={panel}>
              {workspacePanel(
                workspaceTabs[1],
                snapshot && (
                  <AcceptanceSettings
                    saved={snapshot.config.acceptance}
                    ranges={limits}
                  />
                ),
              )}
            </TabsContent>
          </FormProvider>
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
              busy={busy}
              form={builtinForm}
              providerId={providerId}
              model={model}
              endpointEditor={endpointEditor}
              setEndpointEditor={setEndpointEditor}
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
            {status?.notice ? (
              <p className="text-sm text-muted-foreground">{status.notice}</p>
            ) : null}
            <ExternalAcpSettings
              {...aiProps}
              formId={externalFormId}
              busy={busy}
              form={externalForm}
              customOpen={customOpen}
              setCustomOpen={setCustomOpen}
            />
          </div>
        </TabsContent>
        <TabsContent value="general" className={panel}>
          {workspace && (
            <div className="mb-4">
              <McpStatusPill />
            </div>
          )}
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
      {preview && snapshot && (
        <WorkspaceConfigPreview
          id={`${id}-config-preview`}
          control={workspaceForm.control}
        />
      )}
      {workspaceTab && workspaceValidationError && (
        <div
          ref={validationSummary}
          tabIndex={-1}
          className="max-h-[20%] shrink-0 overflow-auto px-5 py-2"
        >
          <SettingsFeedback
            tone="destructive"
            title="请修正工作区配置后再保存"
            description={workspaceValidationError.message}
          />
        </div>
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
      <DialogFooter className="min-h-14 shrink-0 justify-between gap-3 bg-background px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {snapshot && (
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
                  const local = await api.reload();
                  onStatus(local);
                  const next =
                    tab === 'external' ? await api.refreshRegistry() : local;
                  if (next !== local) onStatus(next);
                  return next.error ||
                    (tab === 'external' && next.registry.state !== 'ready')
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
            onClick={close}
          >
            取消
          </Button>
          <Button
            type="submit"
            variant="default"
            form={activeForm}
            disabled={busy || !canSave}
            loading={submitting || pending === 'apply'}
          >
            保存并应用
          </Button>
        </div>
      </DialogFooter>
    </WorkbenchDialog>
  );
};

function WorkspaceConfigPreview({
  id,
  control,
}: {
  id: string;
  control: Control<WorkspaceSettingsConfig>;
}) {
  const [delivery, acceptance] = useWatch({
    control,
    name: ['delivery', 'acceptance'],
  });
  return (
    <section
      id={id}
      aria-label="工作区配置预览"
      className="max-h-[30%] shrink-0 overflow-auto overscroll-contain border-t border-border bg-muted px-5 py-3"
    >
      <h3 className="mb-2 text-xs font-semibold">.evidence/config.json</h3>
      <pre className="text-xs">
        <code>
          {JSON.stringify(
            workspaceConfigFromForm({ delivery, acceptance }),
            null,
            2,
          )}
        </code>
      </pre>
    </section>
  );
}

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
  if (
    status?.isConfigured &&
    active?.kind === 'external' &&
    isAcpAgentReady(active)
  ) {
    engine = active.name;
    readiness = '本地 CLI · 已就绪';
  } else if (
    active?.source === 'builtin' &&
    status?.builtinConfigured &&
    status.activeProviderId &&
    model
  ) {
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
  run: (
    action: string | null,
    operation: () => Promise<AiSettingsFeedback | null>,
  ) => Promise<void>;
}
