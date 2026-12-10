import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react';
import { Paperclip, Sparkles } from 'lucide-react';
import { Button, Card, Input, Kbd, Textarea } from '@evidence/desktop-ui-kit';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { INGESTION_PRESETS } from './presets';
import { ingestionFileAccept, readIngestionFile } from './readIngestionFile';
import {
  DEFAULT_PROJECT_NAME,
  ProjectLocation,
  useProjectLocation,
} from './projectLocation';

export interface ComposerHandle {
  focus: () => void;
  loadFiles: (files: readonly File[]) => void;
}

export function DashboardAiComposer({
  ref,
  canCollapse,
  disabled,
  aiConfigured,
  homeDirectory,
  baseDirectory,
  latestProject,
  shortcut,
  onCreated,
  onBusyChange,
}: {
  ref: Ref<ComposerHandle>;
  canCollapse: boolean;
  disabled: boolean;
  aiConfigured: boolean;
  homeDirectory?: string;
  baseDirectory?: string;
  latestProject?: string;
  shortcut: string;
  onCreated: (project: EvidenceProjectSummary) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [collapsed, setCollapsed] = useState(true);
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState<string>();
  const [created, setCreated] = useState<EvidenceProjectSummary>();
  const [busy, setBusy] = useState<'reading' | 'creating'>();
  const [error, setError] = useState<string>();
  const pending = useRef(false);
  const requestFocus = useRef<'source' | 'expand'>(null);
  const source = useRef<HTMLTextAreaElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const location = useProjectLocation(
    DEFAULT_PROJECT_NAME,
    baseDirectory,
    latestProject,
  );
  const expanded = !canCollapse || !collapsed;
  const blocked = disabled || Boolean(busy) || location.choosing;
  const canSubmit =
    !blocked && Boolean(content.trim() && (created || location.destination));
  const focus = () => {
    if (expanded) source.current?.focus();
    else {
      requestFocus.current = 'source';
      setCollapsed(false);
    }
  };
  useLayoutEffect(() => {
    if (requestFocus.current === (expanded ? 'source' : 'expand')) {
      (expanded ? source : expandButton).current?.focus();
      requestFocus.current = null;
    }
  }, [expanded]);

  const updateSource = (text: string, name?: string) => {
    setContent(text);
    setFileName(name);
    setError(undefined);
  };
  const loadFiles = async (files: readonly File[]) => {
    if (blocked || pending.current) return;
    focus();
    pending.current = true;
    setBusy('reading');
    setError(undefined);
    try {
      const file = await readIngestionFile(files);
      updateSource(file.content, file.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法读取业务原文。');
    } finally {
      pending.current = false;
      setBusy(undefined);
      source.current?.focus();
    }
  };
  useImperativeHandle(ref, () => ({
    focus,
    loadFiles: (files) => void loadFiles(files),
  }));

  const submit = async () => {
    if (!canSubmit || pending.current) return;
    pending.current = true;
    onBusyChange(true);
    setBusy('creating');
    setCollapsed(false);
    setError(undefined);
    const api = window.evidenceAPI.projects;
    try {
      let project = created;
      if (!project && location.destination) {
        const result = await api.create({
          ...location.destination,
          name: DEFAULT_PROJECT_NAME,
          templateId: 'blank',
        });
        if (!result.success) {
          location.refresh();
          throw new Error(result.error);
        }
        project = result.project;
        setCreated(project);
        onCreated(project);
      }
      if (!project) return;
      await api.openEditorWindow(project.rootPath, content, aiConfigured);
      updateSource('');
      location.reset();
      setCreated(undefined);
      setCollapsed(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法创建并打开模型。');
    } finally {
      pending.current = false;
      setBusy(undefined);
      onBusyChange(false);
    }
  };

  const importButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={blocked}
      onClick={() => picker.current?.click()}
    >
      <Paperclip
        aria-hidden="true"
        className="size-3.5"
        data-icon="inline-start"
      />
      {expanded ? '选择或拖入文件' : '导入文件'}
    </Button>
  );
  const mark = (
    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-accent text-primary">
      <Sparkles aria-hidden="true" className="size-4" />
    </span>
  );

  return (
    <Card className="gap-0 overflow-hidden bg-surface p-0" aria-label="AI 起草">
      <input
        type="file"
        ref={picker}
        accept={ingestionFileAccept}
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          if (files.length) void loadFiles(files);
        }}
      />
      {!expanded ? (
        <div className="flex items-center gap-2.5 p-2.5">
          {mark}
          <Input
            readOnly
            disabled={blocked}
            aria-label="快速输入业务原文"
            className="min-w-0 flex-1 cursor-text border-none bg-transparent px-0 shadow-none"
            placeholder="粘贴合同条款、需求文档，或拖入本地文件直接起草模型…"
            onFocus={focus}
          />
          {importButton}
          <Button
            ref={expandButton}
            type="button"
            variant="outline"
            size="sm"
            disabled={blocked}
            onClick={focus}
          >
            展开 <Kbd aria-hidden="true">{shortcut}I</Kbd>
          </Button>
        </div>
      ) : (
        <form
          className="motion-safe:animate-in motion-safe:fade-in"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-2.5 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {mark}
              <h2 className="mr-auto text-sm font-semibold">
                从业务文档 AI 起草模型
              </h2>
              <span className="font-mono text-[11px] text-muted-foreground">
                .md / .txt / .docx
              </span>
              {importButton}
              {canCollapse && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={blocked}
                  onClick={() => {
                    requestFocus.current = 'expand';
                    setCollapsed(true);
                  }}
                >
                  收起
                </Button>
              )}
            </div>
            {fileName && (
              <p
                role="status"
                className="flex items-center gap-1.5 text-xs wrap-anywhere text-secondary-foreground"
              >
                <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
                已载入原文：{fileName}
              </p>
            )}
            <Textarea
              ref={source}
              aria-label="业务原文"
              value={content}
              readOnly={Boolean(busy)}
              disabled={disabled}
              className="min-h-36 resize-y bg-surface"
              placeholder={
                '直接粘贴合同条款、PRD 需求、服务蓝图或接口说明…\n也可以把业务文档拖到窗口任意位置。'
              }
              onChange={(event) =>
                updateSource(event.currentTarget.value, fileName)
              }
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  (event.metaKey || event.ctrlKey) &&
                  !event.altKey &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  if (!event.repeat) event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-muted-foreground">
                快速填入示例
              </span>
              {INGESTION_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={blocked}
                  onClick={() => {
                    updateSource(preset.content);
                    source.current?.focus();
                  }}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            {busy === 'reading' && (
              <p role="status" className="text-xs text-muted-foreground">
                正在载入本地文件…
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="text-xs whitespace-pre-wrap wrap-anywhere text-destructive"
              >
                {created ? '空白项目已创建。' : ''}
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3.5 py-2.5">
            <ProjectLocation
              location={location}
              homeDirectory={homeDirectory}
              disabled={blocked}
              rootPath={created?.rootPath}
            />
            <Button
              type="submit"
              variant="default"
              size="md"
              disabled={!canSubmit}
              loading={busy === 'creating'}
              aria-keyshortcuts={
                shortcut === '⌘' ? 'Meta+Enter' : 'Control+Enter'
              }
            >
              <Sparkles
                aria-hidden="true"
                className="size-4"
                data-icon="inline-start"
              />
              {created
                ? '重试打开画布'
                : aiConfigured
                  ? '创建并 AI 起草'
                  : '创建并进入画布'}
              <span aria-hidden="true">{shortcut}↵</span>
            </Button>
            {!aiConfigured && (
              <p className="basis-full text-xs text-muted-foreground">
                原文会带到画布，不会自动发送给 AI。
              </p>
            )}
          </div>
        </form>
      )}
    </Card>
  );
}
