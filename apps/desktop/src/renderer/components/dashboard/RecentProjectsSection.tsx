import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Search } from 'lucide-react';
import { Input, Kbd } from '@evidence/desktop-ui-kit';
import type { EvidenceProjectSummary } from '@evidence/desktop-contracts/projects';
import { RecentProjectCard } from './RecentProjectCard';

export interface RecentProjectsHandle {
  focusSearch: () => void;
  navigate: (event: KeyboardEvent) => void;
}

export function RecentProjectsSection({
  ref,
  projects,
  openingPath,
  disabled,
  homeDirectory,
  shortcut,
  onOpen,
  onRemove,
  onReveal,
}: {
  ref: Ref<RecentProjectsHandle>;
  projects: readonly EvidenceProjectSummary[];
  openingPath?: string;
  disabled: boolean;
  homeDirectory?: string;
  shortcut: string;
  onOpen: (rootPath: string) => void;
  onRemove: (rootPath: string) => void;
  onReveal: (rootPath: string) => void;
}) {
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>();
  const term = query.trim().toLowerCase();
  const filtered = projects.filter(
    ({ name, rootPath }) =>
      name.toLowerCase().includes(term) ||
      rootPath.toLowerCase().includes(term),
  );
  const openable = filtered.filter(({ exists }) => exists !== false);
  const activeIndex = Math.max(
    0,
    openable.findIndex(({ rootPath }) => rootPath === selectedPath),
  );
  const activePath = openable[activeIndex]?.rootPath;
  const mostRecentPath = projects.find(
    ({ exists }) => exists !== false,
  )?.rootPath;

  useImperativeHandle(ref, () => ({
    focusSearch: () => {
      search.current?.focus();
      search.current?.select();
    },
    navigate: (event) => {
      if (
        disabled ||
        !activePath ||
        event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const target = event.target;
      const row =
        target instanceof HTMLElement && target.matches('[data-recent-open]');
      if (
        target instanceof Element &&
        target !== search.current &&
        !row &&
        target.closest(
          'input, textarea, select, button, a[href], [contenteditable], [role="menu"], [role="menuitem"]',
        )
      )
        return;
      if (event.key === 'Enter' && !row) {
        event.preventDefault();
        onOpen(activePath);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const index = Math.max(
          0,
          Math.min(
            openable.length - 1,
            activeIndex + (event.key === 'ArrowDown' ? 1 : -1),
          ),
        );
        setSelectedPath(openable[index]?.rootPath);
        const button =
          list.current?.querySelectorAll<HTMLButtonElement>(
            '[data-recent-open]',
          )[index];
        if (row) button?.focus();
        else button?.scrollIntoView?.({ block: 'nearest' });
      }
    },
  }));

  return (
    <section className="space-y-2" aria-labelledby="recent-projects-title">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 id="recent-projects-title" className="text-sm font-semibold">
          最近打开的项目
        </h2>
        <p className="mr-auto text-[11px] text-muted-foreground">
          {projects.length} 个工作区 · ↑ ↓ 选择，Enter 打开
        </p>
        <div className="relative w-[270px] max-w-full">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={search}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setSelectedPath(undefined);
            }}
            aria-label="搜索最近项目"
            aria-keyshortcuts={shortcut === '⌘' ? 'Meta+F' : 'Control+F'}
            placeholder="过滤名称或路径…"
            className="h-8 bg-surface pr-12 pl-8"
          />
          <Kbd
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
          >
            {shortcut}F
          </Kbd>
        </div>
      </div>
      {filtered.length === 0 ? (
        <p
          role="status"
          className="rounded-lg border border-border bg-surface p-5 text-center text-xs text-muted-foreground"
        >
          没有符合搜索条件的项目。
        </p>
      ) : null}
      <ul ref={list} className="space-y-1.5">
        {filtered.map((project) => (
          <RecentProjectCard
            key={project.rootPath}
            project={project}
            active={activePath === project.rootPath}
            mostRecent={mostRecentPath === project.rootPath}
            disabled={disabled}
            opening={openingPath === project.rootPath}
            homeDirectory={homeDirectory}
            onFocus={() => setSelectedPath(project.rootPath)}
            onOpen={() => onOpen(project.rootPath)}
            onRemove={() => onRemove(project.rootPath)}
            onReveal={() => onReveal(project.rootPath)}
          />
        ))}
      </ul>
    </section>
  );
}
