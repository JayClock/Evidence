import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import {
  Button,
  ToggleGroup,
  ToggleGroupItem,
  KbdChord,
} from '@evidence/desktop-ui-kit';
import type { WorkbenchMode } from '../state/useWorkbenchMode';
import { CHORDS } from '../state/commandRegistry';
import { SettingsButton } from './settings/SettingsButton';

export const TopHeader = ({
  projectName,
  mode,
  onModeChange,
  onOpenCommandPalette,
  draftAction,
  storyFrontier,
}: {
  projectName: string;
  mode: WorkbenchMode;
  onModeChange: (mode: WorkbenchMode) => void;
  onOpenCommandPalette: () => void;
  draftAction?: ReactNode;
  storyFrontier?: ReactNode;
}) => (
  <header
    data-workbench-chrome=""
    aria-label="工作台顶栏"
    className="evidence-drag-region grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-border bg-surface pr-3 pl-[var(--evidence-traffic-light-space)]"
  >
    <div className="evidence-no-drag flex min-w-0 items-center gap-2 justify-self-start">
      <SettingsButton />
      <span className="truncate text-xs font-semibold" title={projectName}>
        {projectName}
      </span>
      {draftAction}
    </div>
    <ToggleGroup
      type="single"
      aria-label="工作台模式"
      value={mode}
      onValueChange={(value) => {
        if (
          value === 'review' ||
          value === 'engineering' ||
          value === 'delivery'
        )
          onModeChange(value);
      }}
      className="evidence-no-drag"
    >
      <ToggleGroupItem value="review">业务审阅</ToggleGroupItem>
      <ToggleGroupItem value="engineering" aria-keyshortcuts="Shift+D">
        工程视角
      </ToggleGroupItem>
      <ToggleGroupItem value="delivery" aria-keyshortcuts="Alt+D">
        交付视图
      </ToggleGroupItem>
    </ToggleGroup>
    <div className="evidence-no-drag flex min-w-0 items-center justify-end gap-2">
      {storyFrontier}
      <Button
        type="button"
        variant="ghost"
        onClick={onOpenCommandPalette}
        aria-label="打开快速命令"
        title="搜索命令与业务对象"
      >
        <Search aria-hidden="true" className="size-3.5" />
        <KbdChord chord={CHORDS.palette} />
      </Button>
    </div>
  </header>
);
