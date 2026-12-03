import { useEffect, useId, useRef } from 'react';
import { Input, Label } from '@evidence-poc/desktop-ui-kit';

export function InlineName({
  label,
  value,
  commit,
}: {
  label: string;
  value: string;
  commit: (value: string) => boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const previous = useRef(value);
  useEffect(() => {
    const field = input.current;
    if (
      field &&
      (field !== document.activeElement || field.value === previous.current)
    )
      field.value = value;
    previous.current = value;
  }, [value]);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        ref={input}
        defaultValue={value}
        className="h-7"
        onBlur={(event) => {
          const field = event.currentTarget;
          const next = field.value.trim();
          field.value = next !== value && commit(next) ? next : value;
        }}
        onKeyDown={(event) => {
          if (
            event.nativeEvent.isComposing ||
            event.nativeEvent.keyCode === 229
          )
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
    </div>
  );
}
