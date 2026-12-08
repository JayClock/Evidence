import { useId, type ReactNode } from 'react';
import {
  Badge,
  Input,
  Label,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';

export function SettingsSection({
  title,
  description,
  file,
}: {
  title: string;
  description: ReactNode;
  file?: string;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-4">
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {file && (
        <Badge variant="outline" className="font-mono font-normal">
          {file}
        </Badge>
      )}
    </header>
  );
}

export function SettingsToggle({
  name,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  description: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="relative flex items-center gap-4 border-b border-border px-4 py-3 last:border-b-0">
      <input
        id={id}
        name={name}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className="flex min-w-0 flex-1 cursor-pointer flex-col gap-1 peer-disabled:cursor-default"
      >
        <span id={`${id}-label`} className="text-sm font-medium">
          {label}
        </span>
        <span
          id={`${id}-description`}
          className="text-xs leading-relaxed text-muted-foreground"
        >
          {description}
        </span>
      </label>
      <label
        htmlFor={id}
        aria-hidden="true"
        className="grid h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-border-strong bg-muted px-1 transition-colors before:size-4 before:rounded-full before:translate-x-0 before:bg-muted-foreground motion-safe:before:transition-[translate] peer-checked:border-primary peer-checked:bg-primary peer-checked:before:translate-x-4 peer-checked:before:bg-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:opacity-50"
      />
    </div>
  );
}

export function SettingsSelect<T extends string | number>({
  label,
  name,
  value,
  choices,
  onChange,
}: {
  label: string;
  name: string;
  value: T;
  choices: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <SelectField
        id={id}
        name={name}
        value={String(value)}
        onValueChange={(selected) => {
          const choice = choices.find(([key]) => String(key) === selected);
          if (choice) onChange(choice[0]);
        }}
      >
        {choices.map(([key, text]) => (
          <SelectItem key={key} value={String(key)}>
            {text}
          </SelectItem>
        ))}
      </SelectField>
    </div>
  );
}

export function SettingsInput({
  label,
  name,
  value,
  onChange,
  range,
}: {
  label: string;
  name: string;
  value: string | number;
  onChange: (value: string) => void;
  range?: { min: number; max: number };
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        value={value}
        type={range ? 'number' : 'text'}
        min={range?.min}
        max={range?.max}
        step={range ? 1 : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function SettingsChoices<T extends string>({
  title,
  choices,
  value,
  onChange,
}: {
  title: string;
  choices: readonly {
    value: T;
    label: string;
    description: string;
    detail?: string;
  }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {choices.map((choice) => (
          <div key={choice.value} className="relative">
            <input
              type="radio"
              id={`${id}-${choice.value}`}
              name={id}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              aria-labelledby={`${id}-${choice.value}-label`}
              aria-describedby={`${id}-${choice.value}-desc`}
              className="peer sr-only"
            />
            <label
              htmlFor={`${id}-${choice.value}`}
              className="flex h-full min-w-0 cursor-pointer flex-col gap-1.5 rounded-md border border-border p-3 hover:bg-muted peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
            >
              <span
                className="flex items-center justify-between gap-2 text-sm font-semibold"
                id={`${id}-${choice.value}-label`}
              >
                {choice.label}
                <span
                  aria-hidden="true"
                  className={
                    value === choice.value
                      ? 'size-3.5 shrink-0 rounded-full border-4 border-primary'
                      : 'size-3.5 shrink-0 rounded-full border border-border-strong'
                  }
                />
              </span>
              <span
                id={`${id}-${choice.value}-desc`}
                className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground"
              >
                {choice.detail && (
                  <code className="break-all text-primary">
                    {choice.detail}
                  </code>
                )}
                {choice.description}
              </span>
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
