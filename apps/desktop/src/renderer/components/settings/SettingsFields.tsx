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

export function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="@container min-w-0 rounded-lg border border-border">
      <legend className="ms-3 px-1 text-sm font-semibold">{title}</legend>
      <div className="divide-y divide-border">{children}</div>
    </fieldset>
  );
}

export function SettingsFieldPair({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 @md:grid-cols-2 @md:divide-x @md:divide-border">
      {children}
    </div>
  );
}

interface FieldText {
  label: string;
  name: string;
  description: ReactNode;
  error?: string;
}

function FieldHelp({
  id,
  description,
  error,
}: Pick<FieldText, 'description' | 'error'> & { id: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 text-xs leading-relaxed">
      <p
        id={`${id}-description`}
        className="wrap-break-word text-muted-foreground"
      >
        {description}
      </p>
      {error && (
        <p id={`${id}-error`} className="font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, error?: string) =>
  `${id}-description${error ? ` ${id}-error` : ''}`;

export function SettingsToggle({
  name,
  label,
  description,
  error,
  checked,
  disabled,
  onChange,
}: FieldText & {
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <div
      data-settings-field={name}
      className="relative flex items-center gap-4 px-4 py-3"
    >
      <input
        id={id}
        name={name}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy(id, error)}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label
          id={`${id}-label`}
          htmlFor={id}
          className="cursor-pointer text-sm font-medium peer-disabled:cursor-default"
        >
          {label}
        </label>
        <FieldHelp id={id} description={description} error={error} />
      </div>
      <label
        htmlFor={id}
        aria-hidden="true"
        className="grid h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-border-strong bg-muted px-1 transition-colors before:size-4 before:rounded-full before:translate-x-0 before:bg-muted-foreground motion-safe:before:transition-[translate] peer-checked:border-primary peer-checked:bg-primary peer-checked:before:translate-x-4 peer-checked:before:bg-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:opacity-50"
      />
    </div>
  );
}

const stackedField = 'flex min-w-0 flex-col gap-2 px-4 py-3';
const shortField =
  'grid min-w-0 gap-x-4 gap-y-2 px-4 py-3 @md:grid-cols-[minmax(0,1fr)_11rem] @md:items-start';

export function SettingsSelect<T extends string | number>({
  label,
  name,
  description,
  error,
  value,
  choices,
  onChange,
}: FieldText & {
  value: T;
  choices: readonly (readonly [T, string, disabled?: boolean])[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div data-settings-field={name} className={shortField}>
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        <FieldHelp id={id} description={description} error={error} />
      </div>
      <SelectField
        id={id}
        name={name}
        value={String(value)}
        aria-describedby={describedBy(id, error)}
        aria-invalid={error ? true : undefined}
        onValueChange={(selected) => {
          const choice = choices.find(([key]) => String(key) === selected);
          if (choice) onChange(choice[0]);
        }}
      >
        {choices.map(([key, text, disabled]) => (
          <SelectItem key={key} value={String(key)} disabled={disabled}>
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
  description,
  error,
  value,
  onChange,
  range,
  compact = false,
}: FieldText & {
  value: string;
  onChange: (value: string) => void;
  range?: { min: number; max: number };
  compact?: boolean;
}) {
  const id = useId();
  const help = (
    <FieldHelp
      id={id}
      error={error}
      description={
        <>
          {description}
          {range && (
            <>
              {' '}
              整数范围：{range.min}–{range.max}。
            </>
          )}
        </>
      }
    />
  );
  const input = (
    <Input
      id={id}
      name={name}
      value={value}
      type={range ? 'number' : 'text'}
      min={range?.min}
      max={range?.max}
      step={range ? 1 : undefined}
      aria-describedby={describedBy(id, error)}
      aria-invalid={error ? true : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  );
  return compact ? (
    <div data-settings-field={name} className={shortField}>
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        {help}
      </div>
      {input}
    </div>
  ) : (
    <div data-settings-field={name} className={stackedField}>
      <Label htmlFor={id}>{label}</Label>
      {input}
      {help}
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
