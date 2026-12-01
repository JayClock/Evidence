import { Input } from '@evidence-poc/desktop-ui-kit';

/** Remount when the document value changes (including undo and agent patches). */
export function InlineName({
  label,
  value,
  commit,
}: {
  label: string;
  value: string;
  commit: (value: string) => boolean;
}) {
  return (
    <Input
      key={value}
      aria-label={label}
      defaultValue={value}
      className="h-7"
      onBlur={(event) => {
        const field = event.currentTarget;
        const next = field.value.trim();
        field.value = next !== value && commit(next) ? next : value;
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
          return;
        if (event.key === 'Escape') {
          event.preventDefault();
          event.currentTarget.value = value;
          event.currentTarget.blur();
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
}
