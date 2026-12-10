import { useId, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { EvidenceDesktopApi } from '@evidence/desktop-contracts';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import {
  Button,
  DialogClose,
  Input,
  Label,
  Textarea,
  WorkbenchDialog,
} from '@evidence/desktop-ui-kit';
import { IngestionFilePicker } from './IngestionFilePicker';
import { readIngestionFile } from './readIngestionFile';

import { INGESTION_PRESETS } from './presets';

export interface IngestDraftModalProps {
  projects: Pick<
    EvidenceDesktopApi['projects'],
    'showCreateDialog' | 'create' | 'openEditorWindow'
  >;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onClose: () => void;
  onCreated: (project: EvidenceProjectSummary) => void;
}

export const IngestDraftModal = ({
  projects,
  aiConfigured,
  onConfigureAi,
  onClose,
  onCreated,
}: IngestDraftModalProps) => {
  const id = useId();
  const [content, setContent] = useState('');
  const [modelName, setModelName] = useState('文本导入的履约模型');
  const [createdProject, setCreatedProject] =
    useState<EvidenceProjectSummary>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const inputBusy = busy || readingFile;
  const sourceField = useRef<HTMLTextAreaElement>(null);

  const updateSource = (text: string, fileName: string | null = null) => {
    sourceField.current?.setCustomValidity('');
    setContent(text);
    setFileName(fileName);
    setError(null);
  };

  const loadFiles = async (files: readonly File[]) => {
    if (inputBusy) return;
    setReadingFile(true);
    setError(null);
    try {
      const file = await readIngestionFile(files);
      updateSource(file.content, file.name);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法读取文件。');
    } finally {
      setReadingFile(false);
    }
  };

  const openCanvas = async () => {
    if (inputBusy) return;
    setBusy(true);
    setError(null);
    try {
      let project = createdProject;
      if (!project) {
        const location = await projects.showCreateDialog();
        if (!location.success) {
          if (!location.canceled) setError(location.error);
          return;
        }
        const result = await projects.create({
          targetPath: location.targetPath,
          name: modelName.trim(),
          templateId: 'blank',
        });
        if (!result.success) {
          setError(result.error);
          return;
        }
        project = result.project;
        setCreatedProject(project);
        onCreated(project);
      }
      await projects.openEditorWindow(project.rootPath, content);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : '无法在画布中打开项目。',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkbenchDialog
      size="lg"
      title="从业务文档导入并 AI 起草"
      description="创建空白项目后，AI 根据业务原文在画布起草。你可以在画布上审阅修改。"
      busy={inputBusy}
      onClose={onClose}
    >
      <form
        className="flex min-h-0 flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!content.trim()) {
            sourceField.current?.setCustomValidity(
              '请粘贴或选择一段业务原文。',
            );
            sourceField.current?.reportValidity();
            return;
          }
          void openCanvas();
        }}
      >
        <fieldset
          className="flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto overscroll-contain p-1"
          disabled={inputBusy}
        >
          <legend className="sr-only">业务资料</legend>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-name`}>模型名称</Label>
            <Input
              id={`${id}-name`}
              name="modelName"
              data-dialog-autofocus=""
              required
              pattern={'.*\\S.*'}
              title="请填写模型名称"
              readOnly={createdProject !== undefined}
              value={modelName}
              onChange={(event) => {
                setModelName(event.currentTarget.value);
                setError(null);
              }}
            />
          </div>
          <IngestionFilePicker
            disabled={inputBusy}
            onFiles={(files) => void loadFiles(files)}
          />
          {fileName && (
            <p
              role="status"
              className="text-xs wrap-anywhere text-secondary-foreground"
            >
              已载入原文：{fileName}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-content`}>业务原文</Label>
            <Textarea
              className="min-h-28 resize-y"
              id={`${id}-content`}
              name="content"
              required
              ref={sourceField}
              placeholder="粘贴合同条款、需求段落、服务蓝图表格或接口说明…"
              value={content}
              onChange={(event) =>
                updateSource(event.currentTarget.value, fileName)
              }
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">示例</span>
            {INGESTION_PRESETS.map((preset) => (
              <Button
                type="button"
                size="xs"
                variant="outline"
                key={preset.id}
                onClick={() => updateSource(preset.content)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
          {aiConfigured === false ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <p>原文会带到画布，配置 AI 后即可起草。</p>
              {onConfigureAi && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={onConfigureAi}
                >
                  配置模型
                </Button>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              起草时，原文会发送给当前配置的 AI。
            </p>
          )}
        </fieldset>
        {error && (
          <p
            role="alert"
            className="text-xs whitespace-pre-wrap wrap-anywhere text-destructive"
          >
            {createdProject ? `空白项目已创建。${error}` : error}
          </p>
        )}
        {readingFile && (
          <p role="status" className="text-xs text-muted-foreground">
            正在载入本地文件…
          </p>
        )}
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button size="md" type="button" disabled={inputBusy}>
              取消
            </Button>
          </DialogClose>
          <Button
            size="md"
            type="submit"
            variant="default"
            disabled={inputBusy}
            loading={busy}
          >
            <Sparkles
              aria-hidden="true"
              className="size-4"
              data-icon="inline-start"
            />
            {createdProject ? '重试在画布中 AI 起草' : '创建并在画布中 AI 起草'}
          </Button>
        </div>
      </form>
    </WorkbenchDialog>
  );
};
