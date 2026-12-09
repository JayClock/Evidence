export function NodeHeader({
  label,
  kindLabel,
  categoryLabel,
  standard,
  diagramType,
  inspectHint,
}: {
  label: string;
  kindLabel: string;
  categoryLabel: string;
  standard: boolean;
  diagramType: string;
  inspectHint?: string;
}) {
  return (
    <header
      className={
        standard
          ? 'flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-border px-2 pt-2 pb-1 text-foreground'
          : 'w-full text-foreground'
      }
    >
      <span
        className={
          standard
            ? 'truncate text-[12px] leading-tight font-semibold'
            : 'line-clamp-2 text-sm leading-tight font-semibold'
        }
        title={inspectHint ? `${label} · ${inspectHint}` : label}
      >
        {label}
      </span>
      {standard && (
        <span
          className="max-w-[48%] shrink-0 truncate rounded bg-muted/70 px-1.5 py-0.5 text-[9px] leading-tight font-medium text-secondary-foreground"
          title={`${categoryLabel} · ${kindLabel}`}
        >
          <span className="block font-mono text-muted-foreground">
            &lt;{diagramType}&gt;
          </span>
          <span>{kindLabel}</span>
        </span>
      )}
    </header>
  );
}
