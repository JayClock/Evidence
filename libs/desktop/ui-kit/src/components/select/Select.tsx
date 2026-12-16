import * as Primitive from '@radix-ui/react-select';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '../../utils';

export const Select = Primitive.Root;
export const SelectGroup = Primitive.Group;
export const SelectValue = Primitive.Value;

export function SelectTrigger({
  size = 'sm',
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Trigger> & { size?: 'xs' | 'sm' }) {
  return (
    <Primitive.Trigger
      data-slot="select-trigger"
      className={cn(
        'inline-flex min-w-0 items-center justify-between gap-control-gap border border-input bg-surface text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive [&>span:first-child]:truncate',
        size === 'xs'
          ? 'h-control-xs rounded px-1.5 text-control-xs'
          : 'h-control rounded-control px-2 text-control',
        className,
      )}
      {...props}
    >
      {children}
      <Primitive.Icon asChild>
        <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
      </Primitive.Icon>
    </Primitive.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = 'popper',
  sideOffset = 4,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        position={position}
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-overlay',
          className,
        )}
        {...props}
      >
        <Primitive.ScrollUpButton className="flex justify-center">
          <ChevronUp className="size-3" />
        </Primitive.ScrollUpButton>
        <Primitive.Viewport className="p-1">{children}</Primitive.Viewport>
        <Primitive.ScrollDownButton className="flex justify-center">
          <ChevronDown className="size-3" />
        </Primitive.ScrollDownButton>
      </Primitive.Content>
    </Primitive.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      className={cn(
        'relative flex min-h-6 cursor-default items-center rounded py-1 pr-6 pl-2 text-xs outline-none select-none data-[highlighted]:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <Primitive.ItemText>{children}</Primitive.ItemText>
      <Primitive.ItemIndicator className="absolute right-1.5">
        <Check className="size-3" />
      </Primitive.ItemIndicator>
    </Primitive.Item>
  );
}

/** A labeled trigger and a single group of options, used by compact workbench forms. */
export function SelectField({
  id,
  title,
  'aria-label': label,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  className,
  size,
  placeholder,
  children,
  ...props
}: ComponentProps<typeof Select> &
  Pick<
    ComponentProps<typeof SelectTrigger>,
    | 'id'
    | 'title'
    | 'aria-label'
    | 'aria-describedby'
    | 'aria-invalid'
    | 'className'
    | 'size'
  > & { placeholder?: string }) {
  return (
    <Select {...props}>
      <SelectTrigger
        id={id}
        title={title}
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid}
        className={className}
        size={size}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>{children}</SelectGroup>
      </SelectContent>
    </Select>
  );
}
