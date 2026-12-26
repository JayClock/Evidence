import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from 'react';
import { Paperclip, Sparkles } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Kbd,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { businessPresets } from '@evidence/model-core';
import { BusinessMatchPreview } from './BusinessMatchPreview';
import { ingestionFileAccept, readIngestionFile } from './readIngestionFile';
import { DEFAULT_PROJECT_NAME } from './projectLocation';

export interface ComposerHandle {
  focus: () => void;
  suggest: (text: string) => void;
  loadFiles: (files: readonly File[]) => void;
}

export function DashboardAiComposer({
  ref,
  canCollapse,
  disabled,
  aiConfigured,
  shortcut,
  onCreated,
  onBusyChange,
}: {
  ref: Ref<ComposerHandle>;
  canCollapse: boolean;
  disabled: boolean;
  aiConfigured: boolean;
  shortcut: string;
  onCreated: (project: EvidenceProjectSummary) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [collapsed, setCollapsed] = useState(true);
  const [content, setContent] = useState('');
  const [guided, setGuided] = useState(false);
  const [suggestion, setSuggestion] = useState<string>();
  const [fileName, setFileName] = useState<string>();
  const [busy, setBusy] = useState<'reading' | 'creating'>();
  const [error, setError] = useState<string>();
  const pending = useRef(false);
  const requestFocus = useRef<'source' | 'expand'>(null);
  const source = useRef<HTMLTextAreaElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const expanded = !canCollapse || !collapsed;
  const blocked = disabled || Boolean(busy);
  const canSubmit = !blocked && Boolean(content.trim());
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
    setSuggestion(undefined);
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
    suggest(text) {
      if (blocked || pending.current) return;
      if (!content.trim()) updateSource(text);
      else setSuggestion(text !== content ? text : undefined);
      focus();
    },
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
      const result = await api.startDraft({
        name: DEFAULT_PROJECT_NAME,
        initialPrompt: content,
        startAiDraft: aiConfigured,
        ...(guided && { guidedModeling: true }),
      });
      if (!result.success) throw new Error(result.error);
      onCreated(result.project);
      updateSource('');
      setGuided(false);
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
    <Card className="gap-0 overflow-hidden rounded-xl p-0" aria-label="AI 起草">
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
        <div className="flex min-h-[52px] items-center gap-3 px-3 py-2">
          {mark}
          <Input
            readOnly
            disabled={blocked}
            aria-label="快速输入业务原文"
            className="min-w-0 flex-1 cursor-text border-none bg-transparent px-0 shadow-none"
            placeholder="用大白话描述业务流程，或拖入需求/合同文件直接起草模型…"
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
          className="motion-safe:animate-surface-fade"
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
            <ToggleGroup
              aria-label="建模方式"
              role="radiogroup"
              type="single"
              value={guided ? 'guided' : 'rapid'}
              disabled={blocked}
              onValueChange={(value) => {
                if (value) setGuided(value === 'guided');
              }}
            >
              <ToggleGroupItem type="button" value="rapid">
                快速起草
              </ToggleGroupItem>
              <ToggleGroupItem type="button" value="guided">
                引导式建模
              </ToggleGroupItem>
            </ToggleGroup>
            <Textarea
              ref={source}
              aria-label="业务原文"
              value={content}
              readOnly={Boolean(busy)}
              disabled={disabled}
              className="min-h-24 resize-y bg-surface [@media(min-height:800px)]:min-h-36"
              placeholder={
                '像跟同事讲业务一样，直接写清谁做什么、什么时候付钱、出问题怎么处理…\n也可以粘贴需求文档、合同，或把文件拖到窗口任意位置。'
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
            {suggestion && (
              <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted p-2 text-xs">
                <p className="basis-full whitespace-pre-wrap">{suggestion}</p>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={blocked}
                  onClick={() => {
                    updateSource(suggestion);
                    focus();
                  }}
                >
                  替换原文
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={blocked}
                  onClick={() => {
                    setSuggestion(undefined);
                    focus();
                  }}
                >
                  保留原文
                </Button>
              </div>
            )}
            <BusinessMatchPreview content={content} />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-muted-foreground">
                快速填入示例
              </span>
              {businessPresets.map((preset) => (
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
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-3.5 py-2.5">
            <p className="text-xs text-muted-foreground">
              {busy === 'reading'
                ? '正在读取业务材料…'
                : busy === 'creating'
                  ? guided
                    ? '正在打开草稿，准备开始引导…'
                    : '正在打开草稿，准备起草业务剧本…'
                  : !aiConfigured
                    ? '原文会带到画布，不会自动发送给 AI。'
                    : guided
                      ? '从资金流或指标出发，逐项核对凭证和字段。'
                      : '从业务材料起草履约主线，标出待拍板事项与争议举证。'}
            </p>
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
              {!aiConfigured
                ? '打开草稿'
                : guided
                  ? '开始引导'
                  : '开始 AI 起草'}
              <span aria-hidden="true">{shortcut}↵</span>
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
