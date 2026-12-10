export function NodeHeader({
  label,
  kindLabel,
  categoryLabel,
  standard,
  diagramType,
}: {
  label: string;
  kindLabel: string;
  categoryLabel: string;
  standard: boolean;
  diagramType: string;
}) {
  return (
    <header
      className={`flex h-7 min-w-0 shrink-0 items-center gap-2 border-b px-2 text-foreground ${standard ? 'justify-between border-border' : 'justify-center border-transparent'}`}
    >
      <span
        className={`truncate leading-tight font-semibold ${standard ? 'text-xs' : 'text-[13px]'}`}
        title={label}
      >
        {label}
      </span>
      {standard && (
        <span
          className="max-w-[48%] shrink-0 truncate rounded bg-muted/70 px-1.5 py-0.5 font-mono text-[9px] leading-tight text-secondary-foreground"
          title={`${categoryLabel} · ${kindLabel}`}
        >
          &lt;{diagramType}&gt;
        </span>
      )}
    </header>
  );
}
