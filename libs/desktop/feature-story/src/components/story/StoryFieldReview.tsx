import { useRef, useState } from 'react';
import { FileText } from 'lucide-react';
import type { StoryScene } from '@evidence/model-core';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@evidence/desktop-ui-kit';

export function StoryFieldReview({
  scene,
  selectedField,
  onComment,
  onQuestion,
  onDispute,
}: {
  scene: StoryScene;
  selectedField?: string;
  onComment?: (name: string, immediate?: boolean) => void;
  onQuestion?: (name: string) => void;
  onDispute?: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const handoffFocus = useRef<() => void>(undefined);
  const { submittedFields, systemFields } = scene.documentCard;
  const groups = [
    { title: '本次提交', fields: submittedFields },
    { title: '系统核定 / 带出', fields: systemFields },
    {
      title: '演练记录',
      fields: scene.timing.rawIso ? [{ name: 'asOf', label: '演练时点' }] : [],
    },
  ];
  if (
    (!onComment && !onQuestion && !onDispute) ||
    !groups.some(({ fields }) => fields.length)
  )
    return null;
  const review = (action: () => void) => {
    handoffFocus.current = action;
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="xs" variant="ghost" className="text-primary">
          <FileText aria-hidden="true" className="size-3.5" /> 字段审阅
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="字段审阅"
        className="max-h-64 overflow-auto"
        onCloseAutoFocus={(event) => {
          const action = handoffFocus.current;
          handoffFocus.current = undefined;
          if (action) {
            event.preventDefault();
            action();
          }
        }}
      >
        {groups.map(
          ({ title, fields }) =>
            fields.length > 0 && (
              <section
                key={title}
                aria-label={title}
                className="grid gap-1 px-1 py-1"
              >
                <h4 className="text-xs text-muted-foreground">{title}</h4>
                {fields.map(({ name, label }) => (
                  <DropdownMenu key={name}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="xs"
                        variant="ghost"
                        aria-label={`审阅字段 ${label}`}
                        aria-current={selectedField === name || undefined}
                        className="h-auto min-h-control-xs justify-start text-start whitespace-normal aria-current:bg-accent"
                      >
                        {label}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {onComment && (
                        <>
                          <DropdownMenuItem
                            onSelect={() => review(() => onComment(name))}
                          >
                            提修改意见
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => review(() => onComment(name, true))}
                          >
                            直接让 AI 修改此字段
                          </DropdownMenuItem>
                        </>
                      )}
                      {onQuestion && (
                        <DropdownMenuItem
                          onSelect={() => review(() => onQuestion(name))}
                        >
                          询问此字段
                        </DropdownMenuItem>
                      )}
                      {onDispute && (
                        <DropdownMenuItem
                          onSelect={() => review(() => onDispute(name))}
                        >
                          发起争议质询
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ))}
              </section>
            ),
        )}
      </PopoverContent>
    </Popover>
  );
}
