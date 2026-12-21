import { Compass, FilePlus2, Package, Repeat2 } from 'lucide-react';
import type {
  ProjectTemplateId,
  ProjectTemplateMeta,
} from '@evidence/desktop-contracts/projects';
import {
  ariaShortcuts,
  Button,
  commandKeys,
  Kbd,
  shortcutLabel,
} from '@evidence/desktop-ui-kit';

const icons = {
  procurement: Package,
  subscription: Repeat2,
  service_blueprint: Compass,
  blank: FilePlus2,
} satisfies Record<ProjectTemplateId, unknown>;
const order = [
  'procurement',
  'subscription',
  'service_blueprint',
  'blank',
] satisfies ProjectTemplateId[];

export function TemplateStrip({
  templates,
  disabled,
  shortcut,
  onSelect,
  onCreate,
}: {
  templates: readonly ProjectTemplateMeta[];
  disabled: boolean;
  shortcut: string;
  onSelect: (id: ProjectTemplateId) => void;
  onCreate: () => void;
}) {
  const ordered = [...templates].sort(
    (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
  );
  return (
    <section
      className="space-y-2.5"
      aria-labelledby="dashboard-templates-title"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 id="dashboard-templates-title" className="text-sm font-semibold">
          从起点模板创建
        </h2>
        <p className="mr-auto text-[11px] text-muted-foreground">
          {templates.length} 套内置履约模型
        </p>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={disabled}
          onClick={onCreate}
          aria-keyshortcuts={ariaShortcuts(commandKeys.createProject)}
        >
          自定义新建{' '}
          <Kbd aria-hidden="true">
            {shortcutLabel(
              commandKeys.createProject[0],
              shortcut === '⌘',
            ).replace('⌘+', '⌘')}
          </Kbd>
        </Button>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3">
        {ordered.map((template) => {
          const Icon = icons[template.id];
          return (
            <li key={template.id} className="min-w-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onSelect(template.id)}
                className="flex h-full w-full flex-col gap-1.5 rounded-lg border border-border bg-surface p-3.5 text-start transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-story-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <span className="flex items-center gap-2 text-[13px] font-semibold">
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  {template.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {template.description}
                </span>
                <span className="mt-auto text-[11px] text-muted-foreground">
                  {template.entityCount} 业务对象 · {template.ruleCount} 规则
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
