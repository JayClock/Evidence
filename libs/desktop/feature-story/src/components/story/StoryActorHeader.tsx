import { UserRound } from 'lucide-react';
import { cn } from '@evidence-poc/desktop-ui-kit';
import type {
  DomainStoryLayout,
  StoryRowLayout,
} from '../../model/buildDomainStoryLayout';

export function StoryActorHeader({
  columns,
  contextBands,
  activeRow,
}: Pick<DomainStoryLayout, 'columns' | 'contextBands'> & {
  activeRow?: StoryRowLayout;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-24 border-b border-workbench-border bg-evidence-panel text-center">
      {contextBands.map((band) => (
        <div
          key={band.startCol}
          role="group"
          aria-label={band.label}
          className="absolute inset-y-0 border-x border-workbench-border"
          style={{ left: band.x, width: band.width }}
        >
          <div
            className="h-7 truncate border-b border-workbench-border bg-workbench-subtle px-3 py-1 text-xs font-semibold text-workbench-label"
            title={band.label}
          >
            {band.label}
          </div>
          <ul className="flex h-[67px]">
            {columns.slice(band.startCol, band.endCol + 1).map((column) => {
              const active =
                column.columnIndex === activeRow?.actorCol ||
                column.columnIndex === activeRow?.targetCol;
              return (
                <li
                  key={column.roleId}
                  className={cn(
                    'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-2',
                    active &&
                      'border-b-2 border-evidence-accent bg-evidence-active/50',
                  )}
                >
                  <div className="flex max-w-full items-center gap-2">
                    <span
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-full bg-workbench-subtle text-workbench-muted',
                        active && 'bg-evidence-accent text-white',
                      )}
                    >
                      <UserRound aria-hidden="true" size={17} />
                    </span>
                    <span
                      className="truncate text-sm font-semibold"
                      title={column.roleLabel}
                    >
                      {column.roleLabel}
                    </span>
                    {active && (
                      <span className="sr-only">
                        {column.columnIndex === activeRow?.actorCol
                          ? '当前经办方'
                          : '当前接收方'}
                      </span>
                    )}
                  </div>
                  {column.partyLabel && (
                    <span
                      className="max-w-full truncate text-xs text-workbench-muted"
                      title={column.partyLabel}
                    >
                      {column.partyLabel}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </header>
  );
}
