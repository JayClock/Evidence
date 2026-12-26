import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import type {
  EvidenceProjectSummary,
  ProjectTemplateId,
  ProjectTemplateMeta,
} from '@evidence/desktop-contracts/projects';
import type {
  AppPreferences,
  AppPreferencesSnapshot,
} from '@evidence/desktop-contracts/settings';
import {
  activeCommandLayer,
  Button,
  cn,
  useCommandHotkeys,
} from '@evidence/desktop-ui-kit';
import { commandDefinitions } from '../state/commandRegistry';
import { CreateProjectModal } from '../components/dashboard/CreateProjectModal';
import {
  DashboardAiComposer,
  type ComposerHandle,
} from '../components/dashboard/DashboardAiComposer';
import { DashboardDropOverlay } from '../components/dashboard/DashboardDropOverlay';
import { DashboardFooter } from '../components/dashboard/DashboardFooter';
import { DashboardNavbar } from '../components/dashboard/DashboardNavbar';
import {
  RecentProjectsSection,
  type RecentProjectsHandle,
} from '../components/dashboard/RecentProjectsSection';
import { BusinessStarters } from '../components/dashboard/BusinessStarters';
import { businessStarters } from '../components/dashboard/starterCatalog';
import { useAiConfiguration } from '../state/AiConfiguration';
import { loadAppPreferences } from '../state/appPreferences';

const messageOf = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;

export function DashboardScreen() {
  const ai = useAiConfiguration();
  const isMac = window.evidenceAPI.system.platform === 'darwin';
  const shortcut = isMac ? '⌘' : 'Ctrl+';
  const composer = useRef<ComposerHandle>(null);
  const recentList = useRef<RecentProjectsHandle>(null);
  const opening = useRef(false);
  const [openingPath, setOpeningPath] = useState<string>();
  const [projects, setProjects] = useState<readonly EvidenceProjectSummary[]>(
    [],
  );
  const [recentsLoading, setRecentsLoading] = useState(true);
  const [recentsError, setRecentsError] = useState<string>();
  const [templates, setTemplates] = useState<readonly ProjectTemplateMeta[]>();
  const [templatesError, setTemplatesError] = useState<string>();
  const [error, setError] = useState<string>();
  const [local, setLocal] = useState<AppPreferencesSnapshot>();
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [createRequest, setCreateRequest] = useState<{
    template: ProjectTemplateId;
    open: boolean;
  }>();
  const createTemplate = createRequest?.open
    ? createRequest.template
    : undefined;
  const setCreateTemplate = useCallback(
    (template: ProjectTemplateId) => setCreateRequest({ template, open: true }),
    [],
  );
  const [composerBusy, setComposerBusy] = useState(false);
  const [ignoreAi, setIgnoreAi] = useState(false);
  const returning = projects.length > 0;
  const busy = openingPath !== undefined || composerBusy;
  const catalog = useMemo(() => businessStarters(templates ?? []), [templates]);
  const { suggested } = catalog;
  const defaultProjectsDir = local?.preferences.defaultProjectsDir;

  useEffect(() => {
    let active = true;
    const { projects: api, settings } = window.evidenceAPI;
    void api
      .listRecent()
      .then((result) => {
        if (!active) return;
        if (!result.success) setRecentsError(result.error);
        else
          setProjects((current) => [
            ...current,
            ...result.projects.filter(
              ({ rootPath }) =>
                !current.some((item) => item.rootPath === rootPath),
            ),
          ]);
        setRecentsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setRecentsError('无法读取最近项目。');
        setRecentsLoading(false);
      });
    void api
      .listTemplates()
      .then((result) => {
        if (!active) return;
        if (result.success) setTemplates(result.templates);
        else setTemplatesError(result.error);
      })
      .catch(() => {
        if (active) setTemplatesError('无法读取起点模板。');
      });
    let changed = false;
    const unsubscribe = settings.onAppPreferencesChanged((next) => {
      changed = true;
      if (active) setLocal(next);
    });
    void loadAppPreferences(settings)
      .then((result) => {
        if (result.success && active && !changed) setLocal(result.data);
        else if (!result.success && active && !changed) setError(result.error);
      })
      .catch(() => {
        if (active && !changed) setError('无法读取本机偏好。');
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const rememberProject = useCallback((project: EvidenceProjectSummary) => {
    setProjects((current) =>
      [
        project,
        ...current.filter(({ rootPath }) => rootPath !== project.rootPath),
      ].slice(0, 20),
    );
  }, []);

  const openProject = useCallback(
    async (rootPath?: string) => {
      if (opening.current) return;
      opening.current = true;
      setError(undefined);
      setOpeningPath(rootPath ?? '');
      const api = window.evidenceAPI.projects;
      try {
        if (rootPath === undefined) {
          const picked = await api.showOpenDialog();
          if (!picked.success) {
            if (!picked.canceled) setError(picked.error);
            return;
          }
          rootPath = picked.rootPath;
          setOpeningPath(rootPath);
        }
        const result = await api.open(rootPath);
        if (!result.success) throw new Error(result.error);
        await api.openEditorWindow(result.project.rootPath);
        rememberProject(result.project);
      } catch (cause) {
        setError(messageOf(cause, '无法打开项目。'));
      } finally {
        opening.current = false;
        setOpeningPath(undefined);
      }
    },
    [rememberProject],
  );

  const removeProject = async (rootPath: string) => {
    setError(undefined);
    try {
      const result = await window.evidenceAPI.projects.removeRecent(rootPath);
      if (!result.success) throw new Error(result.error);
      setProjects((current) =>
        current.filter((project) => project.rootPath !== rootPath),
      );
    } catch (cause) {
      setError(messageOf(cause, '无法移除最近项目。'));
    }
  };
  const revealProject = async (rootPath: string) => {
    setError(undefined);
    try {
      await window.evidenceAPI.projects.revealInFinder(rootPath);
    } catch (cause) {
      setError(messageOf(cause, '无法在文件管理器中显示项目。'));
    }
  };
  const updatePreferences = async (patch: Partial<AppPreferences>) => {
    if (savingPreferences) return;
    setSavingPreferences(true);
    setError(undefined);
    try {
      const result =
        await window.evidenceAPI.settings.updateAppPreferences(patch);
      if (!result.success) throw new Error(result.error);
      setLocal(result.data);
    } catch (cause) {
      setError(messageOf(cause, '无法保存本机偏好。'));
    } finally {
      setSavingPreferences(false);
    }
  };

  const dashboardCommands = [
    ['dashboard.open', openProject],
    [
      'dashboard.create',
      suggested ? () => setCreateTemplate(suggested.id) : undefined,
    ],
    ['dashboard.composer', () => composer.current?.focus()],
    [
      'dashboard.recent-search',
      returning ? () => recentList.current?.focusSearch() : undefined,
    ],
  ] as const;
  const recentCommands = [
    ['dashboard.recent-previous', -1],
    ['dashboard.recent-next', 1],
    ['dashboard.recent-open', 0],
  ] as const;
  const available = (event: KeyboardEvent) =>
    !createTemplate &&
    !activeCommandLayer(event.target instanceof Element ? event.target : null);
  useCommandHotkeys([
    ...dashboardCommands.flatMap(([id, action]) =>
      action
        ? [
            {
              keys: commandDefinitions[id].keys,
              run: (event: KeyboardEvent) => {
                if (!available(event) || busy) return;
                event.preventDefault();
                void action();
              },
            },
          ]
        : [],
    ),
    ...recentCommands.map(([id, direction]) => ({
      keys: commandDefinitions[id].keys,
      repeat: direction !== 0,
      run: (event: KeyboardEvent) => {
        if (!busy && available(event))
          recentList.current?.navigate(event, direction);
      },
    })),
  ]);

  const dropFolder = useCallback(
    (rootPath: string) => {
      void openProject(rootPath);
    },
    [openProject],
  );
  const dropFiles = useCallback((files: readonly File[]) => {
    setError(undefined);
    composer.current?.loadFiles(files);
  }, []);

  return (
    <>
      <div
        className="flex h-full flex-col bg-background"
        data-dashboard
        inert={createTemplate !== undefined || undefined}
      >
        <DashboardNavbar
          isMac={isMac}
          openDisabled={busy}
          onOpen={() => void openProject()}
        />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div
            className={cn(
              'mx-auto flex w-full flex-col px-6 pb-5 md:px-9',
              returning
                ? 'max-w-[1192px] gap-5 pt-8'
                : 'max-w-[1112px] gap-3 pt-3 [@media(min-height:720px)]:gap-5 [@media(min-height:720px)]:pt-[clamp(1rem,calc(20dvh-8rem),4rem)]',
            )}
          >
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive-border bg-destructive-subtle px-3 py-2 text-xs whitespace-pre-wrap wrap-anywhere text-destructive"
              >
                {error}
              </p>
            )}
            {recentsError && (
              <p
                role="alert"
                className="text-xs wrap-anywhere text-destructive"
              >
                {recentsError}
              </p>
            )}
            {recentsLoading ? (
              <p role="status" className="text-xs text-muted-foreground">
                正在读取最近项目…
              </p>
            ) : (
              <>
                {!returning ? (
                  <div className="flex flex-col gap-1.5 text-center [@media(max-height:639px)]:sr-only">
                    <h1 className="text-2xl font-semibold">
                      从业务原文开始构建你的履约模型
                    </h1>
                    <p className="text-[13px] text-muted-foreground">
                      粘贴需求或拖入合同，在本机匹配业务模式。也可以选择下方模板直接建模。
                    </p>
                  </div>
                ) : (
                  <h1 className="sr-only">Evidence Studio 首页</h1>
                )}
                {ai?.status && !ai.aiConfigured && !ignoreAi && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                    <CircleAlert
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                    <p className="mr-auto">
                      <strong>AI 尚未配置。</strong> 配置后可让 AI
                      起草，也可以先带着原文进入画布。
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={ai.openSettings}
                    >
                      立即配置
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setIgnoreAi(true)}
                    >
                      忽略
                    </Button>
                  </div>
                )}
                <DashboardAiComposer
                  ref={composer}
                  canCollapse={returning}
                  disabled={openingPath !== undefined}
                  aiConfigured={ai?.aiConfigured === true}
                  shortcut={shortcut}
                  onCreated={rememberProject}
                  onBusyChange={setComposerBusy}
                />
                {returning && (
                  <RecentProjectsSection
                    ref={recentList}
                    projects={projects}
                    openingPath={openingPath}
                    disabled={busy}
                    homeDirectory={local?.homeDirectory}
                    shortcut={shortcut}
                    onOpen={(rootPath) => void openProject(rootPath)}
                    onRemove={(rootPath) => void removeProject(rootPath)}
                    onReveal={(rootPath) => void revealProject(rootPath)}
                  />
                )}
                <BusinessStarters
                  catalog={catalog}
                  disabled={busy}
                  shortcut={shortcut}
                  onSelect={setCreateTemplate}
                  onDraft={(brief) => composer.current?.suggest(brief)}
                />
                {templatesError && (
                  <p
                    role="alert"
                    className="text-xs wrap-anywhere text-destructive"
                  >
                    {templatesError}
                  </p>
                )}
                {!templates && !templatesError && (
                  <p role="status" className="text-xs text-muted-foreground">
                    正在读取起点模板…
                  </p>
                )}
              </>
            )}
          </div>
        </main>
        <DashboardFooter
          preferences={local?.preferences}
          disabled={savingPreferences || busy}
          shortcut={shortcut}
          hasRecents={returning}
          onChange={(patch) => void updatePreferences(patch)}
        />
      </div>
      <DashboardDropOverlay
        disabled={busy || recentsLoading || createTemplate !== undefined}
        onFolder={dropFolder}
        onFiles={dropFiles}
        onError={setError}
      />
      {createRequest && templates && (
        <CreateProjectModal
          key={createRequest.template}
          initialTemplateId={createRequest.template}
          open={createRequest.open}
          templates={templates}
          baseDirectory={defaultProjectsDir}
          homeDirectory={local?.homeDirectory}
          onCreated={rememberProject}
          onClose={() =>
            setCreateRequest(
              (request) => request && { ...request, open: false },
            )
          }
          onExited={() =>
            setCreateRequest((request) => (request?.open ? request : undefined))
          }
        />
      )}
    </>
  );
}
