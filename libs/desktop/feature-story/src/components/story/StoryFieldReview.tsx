import { useLayoutEffect, useRef, useState } from 'react';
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

function fieldGroups(scene: StoryScene) {
  return [
    { title: '本次提交', fields: scene.documentCard.submittedFields },
    { title: '系统核定 / 带出', fields: scene.documentCard.systemFields },
    {
      title: '演练记录',
      fields: scene.timing.rawIso ? [{ name: 'asOf', label: '演练时点' }] : [],
    },
  ];
}

export function storyReviewFieldName(scene: StoryScene, field?: string) {
  return fieldGroups(scene).some(({ fields }) =>
    fields.some(({ name }) => name === field),
  )
    ? field
    : undefined;
}

const actionLabels = {
  source: '查看字段来源',
  comment: '提修改意见',
  immediate: '直接让 AI 修改此字段',
  question: '询问此字段',
  dispute: '发起争议质询',
  trace: '追溯字段',
} as const;
type FieldActionId = keyof typeof actionLabels;
type FieldAction = { id: FieldActionId; field: string };

export function StoryFieldReview({
  scene,
  selectedField,
  openRequested,
  onRequestHandled,
  onViewSource,
  onTrace,
  onComment,
  onQuestion,
  onDispute,
}: {
  scene: StoryScene;
  selectedField?: string;
  openRequested?: boolean;
  onRequestHandled: () => void;
  onViewSource?: (name: string) => void;
  onTrace?: (name: string) => void;
  onComment?: (name: string, immediate?: boolean) => void;
  onQuestion?: (name: string) => void;
  onDispute?: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const prioritized = useRef<HTMLButtonElement>(null);
  const prompt = useRef<HTMLParagraphElement>(null);
  const previousField = useRef<string>(undefined);
  const fieldAction = useRef<FieldAction>(undefined);
  const handoffFocus = useRef<FieldAction>(undefined);
  const groups = fieldGroups(scene);
  const hasFields = groups.some(({ fields }) => fields.length);
  const actions = {
    source: onViewSource,
    comment: onComment,
    immediate: onComment && ((name: string) => onComment(name, true)),
    question: onQuestion,
    dispute: onDispute,
    trace: onTrace,
  } satisfies Record<FieldActionId, ((name: string) => void) | undefined>;
  const available = (Object.keys(actions) as FieldActionId[]).filter(
    (id) => actions[id],
  );
  const hasActions = available.length > 0;
  const latest = useRef<{ scene: StoryScene; actions: typeof actions }>(
    undefined,
  );
  useLayoutEffect(() => {
    latest.current = { scene, actions };
    return () => {
      latest.current = undefined;
    };
  });
  useLayoutEffect(() => {
    const previous = previousField.current;
    previousField.current = selectedField;
    if (open && previous && !storyReviewFieldName(scene, previous))
      prompt.current?.focus({ preventScroll: true });
  }, [open, scene, selectedField]);
  useLayoutEffect(() => {
    if (!openRequested) return;
    if (hasActions) setOpen(true);
    onRequestHandled();
  }, [hasActions, onRequestHandled, openRequested]);
  if ((!hasFields || !hasActions) && !open) return null;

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
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const selected = prioritized.current;
          (selected ?? prompt.current)?.focus({ preventScroll: true });
          const container = event.target;
          if (selected && container instanceof HTMLElement) {
            const bounds = selected.getBoundingClientRect();
            const viewport = container.getBoundingClientRect();
            if (bounds.bottom > viewport.bottom)
              container.scrollTop += bounds.bottom - viewport.bottom;
          }
        }}
        onCloseAutoFocus={(event) => {
          const action = handoffFocus.current;
          handoffFocus.current = undefined;
          const context = latest.current;
          if (!action || !context) return;
          const run = context.actions[action.id];
          if (run && storyReviewFieldName(context.scene, action.field)) {
            event.preventDefault();
            run(action.field);
          } else if (Object.values(context.actions).some(Boolean)) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <p
          ref={prompt}
          tabIndex={-1}
          className="px-1 py-1 text-xs text-muted-foreground"
        >
          {hasFields ? '请选择要审阅的字段。' : '当前步骤没有可审阅的字段。'}
        </p>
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
                        ref={selectedField === name ? prioritized : undefined}
                        size="xs"
                        variant="ghost"
                        aria-label={`审阅字段 ${label}`}
                        aria-current={selectedField === name || undefined}
                        className="h-auto min-h-control-xs justify-start text-start whitespace-normal aria-current:bg-accent"
                      >
                        {label}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      onCloseAutoFocus={(event) => {
                        const action = fieldAction.current;
                        fieldAction.current = undefined;
                        const context = latest.current;
                        if (!context) return;
                        if (!storyReviewFieldName(context.scene, name)) {
                          event.preventDefault();
                          prompt.current?.focus({ preventScroll: true });
                          return;
                        }
                        if (!action) return;
                        event.preventDefault();
                        if (!context.actions[action.id]) {
                          prompt.current?.focus({ preventScroll: true });
                          return;
                        }
                        handoffFocus.current = action;
                        setOpen(false);
                      }}
                    >
                      {available.map((id) => (
                        <DropdownMenuItem
                          key={id}
                          onSelect={() => {
                            fieldAction.current = { id, field: name };
                          }}
                        >
                          {actionLabels[id]}
                        </DropdownMenuItem>
                      ))}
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
