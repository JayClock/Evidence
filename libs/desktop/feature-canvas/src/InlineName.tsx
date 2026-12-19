import { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import {
  Button,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@evidence/desktop-ui-kit';

export function InlineName({
  label,
  value,
  commit,
}: {
  label: string;
  value: string;
  commit: (value: string) => boolean | Promise<boolean>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="xs"
          aria-label={`重命名${label}`}
        >
          <Pencil aria-hidden="true" data-icon="inline-start" /> 改名
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={`重命名${label}`} data-canvas-control="">
        <form
          className="flex flex-col gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const draft = new FormData(event.currentTarget).get('label');
            const next = typeof draft === 'string' ? draft.trim() : '';
            if (next && (next === value || (await commit(next))))
              setOpen(false);
          }}
        >
          <Label htmlFor={id}>{label}</Label>
          <Input
            key={value}
            name="label"
            id={id}
            defaultValue={value}
            required
          />
          <Button type="submit" size="xs" className="self-end">
            保存
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
