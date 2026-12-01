import {
  WorkbenchDialog,
  Input,
  Label,
  Button,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence-poc/desktop-ui-kit';
import { useState } from 'react';

import type {
  CreateProjectInput,
  EvidenceProjectSummary,
  ProjectTemplateId,
  ProjectTemplateMeta,
} from '@evidence-poc/desktop-contracts/projects';

export interface CreateProjectModalProps {
  templates: readonly ProjectTemplateMeta[];
  /** Template the dashboard already had in mind, if any. */
  initialTemplateId?: ProjectTemplateId;
  onCreated: (project: EvidenceProjectSummary) => void;
  onClose: () => void;
}

const DEFAULT_NAME = '新履约模型';

/**
 * Collects the three decisions a new project needs: a name, a starter and a
 * destination. The destination comes from the main process dialog, so the
 * renderer never resolves a path on its own.
 */
export const CreateProjectModal = ({
  templates,
  initialTemplateId = 'procurement',
  onCreated,
  onClose,
}: CreateProjectModalProps) => {
  const [name, setName] = useState(DEFAULT_NAME);
  const [templateId, setTemplateId] =
    useState<ProjectTemplateId>(initialTemplateId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const trimmed = name.trim();
    const projectName = trimmed.length > 0 ? trimmed : DEFAULT_NAME;

    setBusy(true);
    setError(null);

    try {
      const dialog = await window.evidenceAPI.projects.showCreateDialog();

      if (!dialog.success) {
        if (dialog.canceled !== true) {
          setError(dialog.error);
        }

        return;
      }

      const input: CreateProjectInput = {
        targetPath: dialog.targetPath,
        name: projectName,
        templateId,
      };
      const created = await window.evidenceAPI.projects.create(input);

      if (!created.success) {
        setError(created.error);
        return;
      }

      onCreated(created.project);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '无法新建模型。');
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkbenchDialog
      size="md"
      title="新建履约模型"
      description="选择起点模板和保存位置。模型将写入 .evidence/model/，随后在工作台打开。"
      busy={busy}
      onClose={onClose}
    >
      <form
        className="flex min-h-0 flex-col gap-4 overflow-auto"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submit();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="create-project-name">模型名称</Label>
          <Input
            id="create-project-name"
            name="modelName"
            data-dialog-autofocus=""
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <fieldset className="min-w-0" disabled={busy}>
          <legend
            id="create-template-label"
            className="mb-1.5 text-xs font-medium text-secondary-foreground"
          >
            起点模板
          </legend>
          <ToggleGroup
            type="single"
            orientation="vertical"
            aria-labelledby="create-template-label"
            disabled={busy}
            value={templateId}
            onValueChange={(value) => {
              if (value) setTemplateId(value as ProjectTemplateId);
            }}
            className="grid w-full gap-2 bg-transparent p-0"
          >
            {templates.map((template) => (
              <ToggleGroupItem
                key={template.id}
                value={template.id}
                className="grid h-auto w-full justify-stretch gap-1 rounded-md border border-border px-3 py-2 text-left hover:bg-muted data-[state=on]:border-primary data-[state=on]:bg-accent"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-foreground">
                    {template.name}
                  </span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {template.entityCount} 业务对象 · {template.ruleCount} 规则
                  </span>
                </span>
                <span className="text-[11px] text-secondary-foreground">
                  {template.description}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {template.source}
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </fieldset>
        {error && (
          <p
            role="alert"
            className="rounded-md border border-destructive-border bg-destructive-subtle px-3 py-2 text-xs whitespace-pre-wrap text-destructive"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" disabled={busy} onClick={onClose}>
            取消
          </Button>
          <Button type="submit" variant="default" size="md" loading={busy}>
            {busy ? '正在创建…' : '选择位置并创建'}
          </Button>
        </div>
      </form>
    </WorkbenchDialog>
  );
};
