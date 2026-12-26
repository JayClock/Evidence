import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp, ListFilter } from 'lucide-react';
import { hasProjectExample } from '@evidence/desktop-contracts/ipc';
import type { ProjectTemplateId } from '@evidence/desktop-contracts/projects';
import { businessCatalog } from '@evidence/model-core';
import {
  ariaShortcuts,
  Button,
  commandKeys,
  Kbd,
  shortcutLabel,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { type StarterCatalog, patternStarters } from './starterCatalog';

export function BusinessStarters({
  catalog,
  disabled,
  shortcut,
  onSelect,
  onDraft,
}: {
  catalog: StarterCatalog;
  disabled: boolean;
  shortcut: string;
  onSelect: (id: ProjectTemplateId) => void;
  onDraft: (brief: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [filters, setFilters] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const { cards, suggested, standalone } = catalog;
  const selected = filters.length ? patternStarters(filters) : undefined;
  const visible = cards.filter((card) =>
    selected
      ? filters.every((id) => card.patternIds.includes(id))
      : expanded || card.featured,
  );

  const openExample = async (id: string) => {
    setError(undefined);
    try {
      await window.evidenceAPI.projects.openExample(id);
    } catch {
      setError('无法打开参考案例，请检查系统浏览器设置。');
    }
  };

  return (
    <section
      className="flex flex-col gap-3"
      aria-labelledby="business-starters-title"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2
          id="business-starters-title"
          className="mr-auto text-sm font-semibold"
        >
          从业务模式开始
        </h2>
        {standalone.map(({ id, name }) => (
          <Button
            type="button"
            key={id}
            size="xs"
            variant="outline"
            disabled={disabled}
            onClick={() => onSelect(id)}
          >
            {name}
          </Button>
        ))}
        {suggested && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={disabled}
            onClick={() => onSelect(suggested.id)}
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
        )}
        <Button
          type="button"
          size="xs"
          variant="ghost"
          aria-expanded={expanded}
          aria-controls="business-catalog"
          onClick={() => {
            setExpanded(!expanded);
            setFilters([]);
          }}
        >
          {expanded ? (
            <>
              收起目录 <ChevronUp aria-hidden="true" />
            </>
          ) : (
            <>
              全部 {cards.length} 个范式 <ChevronDown aria-hidden="true" />
            </>
          )}
        </Button>
      </div>
      <div id="business-catalog" className="flex flex-col gap-3">
        {expanded && (
          <div className="flex flex-col gap-2 rounded-lg bg-muted px-3 py-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <ListFilter className="size-3.5" aria-hidden="true" />
              按履约模式筛选，可多选组合
              {selected && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setFilters([])}
                >
                  清除筛选
                </Button>
              )}
            </div>
            <ToggleGroup
              type="multiple"
              aria-label="履约模式"
              value={filters}
              onValueChange={setFilters}
              className="w-full flex-wrap justify-start p-0"
            >
              {businessCatalog.patterns.map(({ patternId, title }) => (
                <ToggleGroupItem key={patternId} value={patternId}>
                  {title}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {selected && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="xs"
                  disabled={disabled}
                  onClick={() => onDraft(selected.brief)}
                >
                  按所选模式起草
                </Button>
                {selected.examples.map(({ id, label, content }) => (
                  <Button
                    key={id}
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => onDraft(content)}
                  >
                    填入示例 · {label}
                  </Button>
                ))}
                <p role="status" className="text-xs text-muted-foreground">
                  {visible.length
                    ? `${visible.length} 个相关范式`
                    : '没有同时包含这些模式的范式，可直接组合起草。'}
                </p>
              </div>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
          {visible.map(({ archetypeId, title, spine, template, brief }) => (
            <article
              key={archetypeId}
              aria-label={title}
              className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h3 className="text-sm font-semibold">{title}</h3>
                {hasProjectExample(archetypeId) && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    aria-label={`查看案例 · ${title}`}
                    disabled={disabled}
                    onClick={() => void openExample(archetypeId)}
                  >
                    查看案例 <ArrowUpRight aria-hidden="true" />
                  </Button>
                )}
              </div>
              <p className="flex-1 text-xs leading-relaxed text-secondary-foreground">
                {spine}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {template && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => onSelect(template.id)}
                    aria-label={`使用模板 · ${template.name} · ${template.entityCount} 业务对象 · ${template.ruleCount} 规则`}
                  >
                    使用模板
                  </Button>
                )}
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={disabled}
                  aria-label={`填入主线 · ${title}`}
                  onClick={() => onDraft(brief)}
                >
                  填入主线
                </Button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
