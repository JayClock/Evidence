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

function fieldGroups(scene: StoryScene, engineering = true) {
  return [
    {
      title: '本次提交',
      fields: engineering
        ? scene.documentCard.submittedFields
        : scene.documentCard.submittedFields.filter(
            ({ internalIdentifier }) => !internalIdentifier,
          ),
      receipt: true,
    },
    {
      title: '系统核定 / 带出',
      fields: engineering
        ? scene.documentCard.systemFields
        : scene.documentCard.systemFields.filter(
            ({ internalIdentifier }) => !internalIdentifier,
          ),
      receipt: true,
    },
    {
      title: '演练记录',
      receipt: false,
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
  glossary: '查词典',
} as const;
type FieldActionId = keyof typeof actionLabels;
type FieldAction = { id: FieldActionId; field: string };

export function StoryFieldReview({
  scene,
  engineering = false,
  selectedField,
  openRequested,
  onRequestHandled,
  onViewSource,
  onTrace,
  onViewConcept,
  hasConceptField,
  glossaryOpen,
  onComment,
  onQuestion,
  onDispute,
}: {
  scene: StoryScene;
  engineering?: boolean;
  selectedField?: string;
  openRequested?: boolean;
  onRequestHandled: () => void;
  onViewSource?: (name: string) => void;
  onTrace?: (name: string) => void;
  onViewConcept?: (name: string) => void;
  hasConceptField?: (name: string) => boolean;
  glossaryOpen?: boolean;
  onComment?: (name: string, immediate?: boolean) => void;
  onQuestion?: (name: string) => void;
  onDispute?: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const glossaryReturn = useRef<{ name: string; scrollTop: number }>(undefined);
  const previousGlossaryOpen = useRef(glossaryOpen);
  const prioritized = useRef<HTMLButtonElement>(null);
  const prompt = useRef<HTMLParagraphElement>(null);
  const previousField = useRef<string>(undefined);
  const fieldAction = useRef<FieldAction>(undefined);
  const handoffFocus = useRef<FieldAction>(undefined);
  const groups = fieldGroups(scene, engineering);
  const hasFields = groups.some(({ fields }) => fields.length);
  const actions = {
    source: onViewSource,
    comment: onComment,
    immediate: onComment && ((name: string) => onComment(name, true)),
    question: onQuestion,
    dispute: onDispute,
    trace: onTrace,
    glossary: onViewConcept,
  } satisfies Record<FieldActionId, ((name: string) => void) | undefined>;
  const available = (Object.keys(actions) as FieldActionId[]).filter(
    (id) => actions[id] && id !== 'glossary',
  );
  const hasActions =
    available.length > 0 ||
    (!!onViewConcept &&
      !!hasConceptField &&
      groups.some(
        ({ receipt, fields }) =>
          receipt && fields.some(({ name }) => hasConceptField(name)),
      ));
  const latest = useRef<{
    scene: StoryScene;
    actions: typeof actions;
    hasConceptField: typeof hasConceptField;
  }>(undefined);
  useLayoutEffect(() => {
    latest.current = { scene, actions, hasConceptField };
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
  useLayoutEffect(() => {
    const returned = previousGlossaryOpen.current && !glossaryOpen;
    previousGlossaryOpen.current = glossaryOpen;
    if (returned && glossaryReturn.current && hasActions) setOpen(true);
  }, [glossaryOpen, hasActions]);
  if ((!hasFields || !hasActions) && !open) return null;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) glossaryReturn.current = undefined;
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          ref={trigger}
          size="xs"
          variant="ghost"
          className="text-primary"
        >
          <FileText aria-hidden="true" className="size-3.5" /> 字段审阅
        </Button>
      </PopoverTrigger>
      <PopoverContent
        ref={body}
        aria-label="字段审阅"
        className="max-h-64 overflow-auto"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          const position = glossaryReturn.current;
          glossaryReturn.current = undefined;
          const container = body.current;
          if (position && container) {
            container.scrollTop = position.scrollTop;
            const field = Array.from(
              container.querySelectorAll<HTMLButtonElement>(
                '[data-field-review-name]',
              ),
            ).find(
              (button) => button.dataset.fieldReviewName === position.name,
            );
            (field ?? prompt.current)?.focus({ preventScroll: true });
            return;
          }
          const selected = prioritized.current;
          (selected ?? prompt.current)?.focus({ preventScroll: true });
          if (selected && container) {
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
          const valid =
            action.id === 'glossary'
              ? context.hasConceptField?.(action.field) &&
                (context.scene.documentCard.submittedFields.some(
                  ({ name }) => name === action.field,
                ) ||
                  context.scene.documentCard.systemFields.some(
                    ({ name }) => name === action.field,
                  ))
              : storyReviewFieldName(context.scene, action.field);
          if (run && valid) {
            event.preventDefault();
            if (action.id === 'glossary')
              trigger.current?.focus({ preventScroll: true });
            run(action.field);
          } else if (Object.values(context.actions).some(Boolean)) {
            event.preventDefault();
            glossaryReturn.current = undefined;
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
          ({ title, fields, receipt }) =>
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
                        data-field-review-name={receipt ? name : undefined}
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
                        if (action.id === 'glossary') {
                          glossaryReturn.current = {
                            name,
                            scrollTop: body.current?.scrollTop ?? 0,
                          };
                        }
                        setOpen(false);
                      }}
                    >
                      {(receipt && onViewConcept && hasConceptField?.(name)
                        ? [...available, 'glossary' as const]
                        : available
                      ).map((id) => (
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
