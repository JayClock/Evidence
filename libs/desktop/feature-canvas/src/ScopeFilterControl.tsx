import { SelectField, SelectItem, Label } from '@evidence-poc/desktop-ui-kit';
import { useId } from 'react';
import type { ContextLayoutGroup } from '@evidence-poc/evidence-canvas-interaction';

export const ScopeFilterControl = ({
  contextGroups,
  selectedScope,
  onScopeChange,
}: {
  contextGroups: readonly ContextLayoutGroup[];
  selectedScope: string | null;
  onScopeChange: (id: string | null) => void;
}) => {
  const id = useId();
  return (
    <div
      data-canvas-control=""
      data-evidence-capture-hide=""
      className="absolute top-14 left-5 z-30 flex max-w-[calc(100%-48px)] items-center gap-2 rounded-md border border-border bg-surface/95 px-2 py-1 text-[11px] shadow-sm"
    >
      <Label htmlFor={id} className="shrink-0 text-muted-foreground">
        聚焦范围
      </Label>
      <SelectField
        placeholder="全部业务边界（全景）"
        size="xs"
        id={id}
        value={selectedScope ?? ''}
        onValueChange={(nextValue) => onScopeChange(nextValue || null)}
        className="max-w-64"
      >
        <SelectItem value="">全部业务边界（全景）</SelectItem>
        {contextGroups.map((group) => (
          <SelectItem key={group.contextId} value={group.contextId}>
            {'　'.repeat(group.depth)}
            {group.entity.label}
          </SelectItem>
        ))}
      </SelectField>
    </div>
  );
};
