import { useMemo, type ReactNode } from 'react';

import { Search } from 'lucide-react';

import type { DomainGraph } from '@evidence/model-core';
import type { ModelSelection } from '@evidence/model-session';
import {
  Button,
  CATEGORY_TOKENS,
  ToggleGroup,
  ToggleGroupItem,
  KbdChord,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@evidence/desktop-ui-kit';

import type { WorkspaceSurface } from '../state/useWorkspaceViewMode';
import { CHORDS } from '../state/commandRegistry';
import { AiModelStatusPill } from './settings/AiModelStatusPill';
import { SettingsButton } from './settings/SettingsButton';
import { McpStatusPill } from './McpStatusPill';

interface TopHeaderProps {
  projectName: string;
  activeView: WorkspaceSurface;
  onViewChange: (view: WorkspaceSurface) => void;
  onOpenDelivery: () => void;
  graph: DomainGraph;
  selection: ModelSelection;
  onOpenCommandPalette: () => void;
  ledgerExport?: { enabled: boolean; onExport: () => void } | undefined;
  healthControl?: ReactNode;
  draftAction?: ReactNode;
  storyFrontier?: ReactNode;
}

export const TopHeader = ({
  projectName,
  activeView,
  onViewChange,
  onOpenDelivery,
  graph,
  selection,
  onOpenCommandPalette,
  ledgerExport,
  healthControl,
  draftAction,
  storyFrontier,
}: TopHeaderProps) => {
  const ledgerActive = activeView === 'ledger';
  const breadcrumb = useMemo(() => {
    if (ledgerActive) {
      return { name: '业务总台账' };
    }
    if (selection.kind === 'none') return null;
    if (selection.kind === 'relationship')
      return {
        name:
          graph.getRelationship(selection.edgeId)?.label ?? selection.edgeId,
      };
    if (selection.nodeIds.length > 1)
      return { name: `已选 ${selection.nodeIds.length} 个对象` };
    const nodeId = selection.primaryId;

    const entity = graph.getEntity(nodeId);

    if (entity === undefined) {
      return null;
    }

    const contextRef = 'contextRef' in entity ? entity.contextRef : undefined;
    const context = contextRef && graph.getEntity(contextRef);

    return {
      contextLabel:
        context && context.category === 'context' ? context.label : undefined,
      name: `${entity.label} (${CATEGORY_TOKENS[entity.category].label})`,
    };
  }, [graph, ledgerActive, selection]);

  return (
    <header
      data-workbench-chrome=""
      aria-label="工作台顶栏"
      className="evidence-drag-region flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface pr-4 pl-[var(--evidence-traffic-light-space)]"
    >
      <div className="evidence-no-drag flex min-w-0 items-center gap-1 text-xs">
        <span
          className="truncate font-semibold text-foreground"
          title={projectName}
        >
          {projectName}
        </span>
        {breadcrumb !== null ? (
          <span
            className="flex min-w-0 items-center gap-1 text-muted-foreground"
            title={[breadcrumb.contextLabel, breadcrumb.name]
              .filter(Boolean)
              .join(' / ')}
          >
            <span aria-hidden="true" className="text-border-strong">
              /
            </span>
            {breadcrumb.contextLabel && (
              <>
                <span className="truncate">{breadcrumb.contextLabel}</span>
                <span aria-hidden="true" className="text-border-strong">
                  /
                </span>
              </>
            )}
            <span className="truncate">{breadcrumb.name}</span>
          </span>
        ) : null}
        <ToggleGroup
          type="single"
          aria-label="主视图"
          value={activeView}
          onValueChange={(value) => {
            if (value === 'canvas' || value === 'ledger') onViewChange(value);
          }}
          className="ml-2"
        >
          <ToggleGroupItem value="canvas">画布</ToggleGroupItem>
          <ToggleGroupItem value="ledger" aria-label="总台账">
            总台账 <KbdChord chord="⌘+1" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="evidence-no-drag flex shrink-0 items-center gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                onClick={onOpenCommandPalette}
                aria-label="打开快速命令"
                className="rounded-md border-border bg-background pr-1.5 text-muted-foreground"
              >
                <Search aria-hidden="true" className="size-3.5" />
                <span>快速命令</span>
                <KbdChord chord={CHORDS.palette} />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">搜索命令与业务对象</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {storyFrontier}
        {draftAction}
        {healthControl}
        <AiModelStatusPill />
        <SettingsButton />
        <div className="flex items-center gap-2">
          <McpStatusPill />

          {ledgerExport ? (
            <Button
              type="button"
              disabled={!ledgerExport.enabled}
              onClick={ledgerExport.onExport}
            >
              导出 CSV
            </Button>
          ) : null}
          <Button type="button" variant="default" onClick={onOpenDelivery}>
            打开交付中心
          </Button>
        </div>
      </div>
    </header>
  );
};
