// Upstream registry source: https://r.assistant-ui.com/thread.json
'use client';

import { File, getFileHref } from './file';
import { unsupportedContentName } from '../../messageContent';
import { Image } from './image';
import { MarkdownText } from './markdown-text';
import { useCopyToClipboard } from '../hooks/use-copy-to-clipboard';
import {
  Reasoning,
  ReasoningContent,
  ReasoningRoot,
  ReasoningText,
  ReasoningTrigger,
} from './reasoning.aui';
import { ToolCardShell, type ToolCardStatus } from './tool-card';
import {
  ToolGroupContent,
  ToolGroupRoot,
  ToolGroupTrigger,
} from './tool-group.aui';
import { TooltipIconButton } from './tooltip-icon-button';
import { Button, Skeleton, cn } from '@evidence/desktop-ui-kit';
import {
  ActionBarPrimitive,
  AuiIf,
  type AssistantState,
  BranchPickerPrimitive,
  ComposerPrimitive,
  ErrorPrimitive,
  groupPartByType,
  MessagePrimitive,
  ThreadPrimitive,
  type FileMessagePartComponent,
  type ImageMessagePartComponent,
  type ToolCallMessagePart,
  type ToolCallMessagePartComponent,
  type ToolCallMessagePartProps,
  useAui,
  useAuiState,
} from '@assistant-ui/react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  PencilIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
  Loader2Icon,
  SquareIcon,
  PlayIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from 'lucide-react';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type FC,
  type PropsWithChildren,
  type ReactNode,
} from 'react';

export type ThreadGroupPart = MessagePrimitive.GroupedParts.GroupPart;
export type ThreadToolPart = ToolCallMessagePart &
  Pick<ToolCallMessagePartProps, 'status'>;

function defaultToolStatus({
  status,
  isError,
}: ThreadToolPart): ToolCardStatus {
  if (status.type === 'incomplete' && status.reason === 'cancelled')
    return 'cancelled';
  if (isError || status.type === 'incomplete') return 'error';
  if (status.type === 'running') return 'running';
  if (status.type === 'requires-action') return 'warn';
  return 'ok';
}

const defaultToolLabel: Record<ToolCardStatus, string> = {
  running: '处理中…',
  ok: '已处理',
  warn: '待处理',
  error: '处理失败',
  cancelled: '已取消',
};

const DefaultToolCard: ToolCallMessagePartComponent = (part) => {
  const status = defaultToolStatus(part);
  return <ToolCardShell title={defaultToolLabel[status]} status={status} />;
};

const InlineTool: ToolCallMessagePartComponent = (part) => {
  const { ToolCard = DefaultToolCard } = useContext(ThreadComponentsContext);
  return <ToolCard {...part} />;
};

function defaultToolGroupLabel(
  parts: readonly ThreadToolPart[],
  active: boolean,
) {
  if (active) return defaultToolLabel.running;
  if (parts.length === 1) return defaultToolLabel[defaultToolStatus(parts[0])];
  return `${parts.length} 项操作`;
}

const DefaultToolGroup: FC<PropsWithChildren<{ group: ThreadGroupPart }>> = ({
  group,
  children,
}) => {
  const {
    toolResultNeedsAttention,
    compactToolGroup,
    summarizeToolGroup = defaultToolGroupLabel,
  } = useContext(ThreadComponentsContext);
  const messageParts = useAuiState((s) => s.message.parts);
  const parts = group.indices
    .map((index) => messageParts[index])
    .filter((part) => part?.type === 'tool-call');
  const messageId = useAuiState((s) => s.message.id);
  const compactLabel = compactToolGroup?.(messageId, parts.length);
  const hasFinding =
    !compactLabel &&
    parts.some(
      (part) =>
        part.isError ||
        (part.status.type === 'complete' &&
          toolResultNeedsAttention?.(part.toolName, part.result)),
    );
  const active = group.status.type === 'running';
  const attention =
    hasFinding ||
    group.counts.incomplete > 0 ||
    group.counts.requiresAction > 0;
  const [open, setOpen] = useState(!compactLabel && (active || attention));
  const [previous, setPrevious] = useState({ active, attention });
  if (previous.active !== active || previous.attention !== attention) {
    setPrevious({ active, attention });
    if (
      !compactLabel &&
      ((active && !previous.active) || (attention && !previous.attention))
    )
      setOpen(true);
  }

  return (
    <ToolGroupRoot
      variant="ghost"
      open={open || group.counts.requiresAction > 0}
      onOpenChange={setOpen}
    >
      <ToolGroupTrigger
        label={compactLabel ?? summarizeToolGroup(parts, active)}
        active={active}
      />
      <ToolGroupContent>{children}</ToolGroupContent>
    </ToolGroupRoot>
  );
};

const shouldShowComposerResume = (s: AssistantState) =>
  !!s.thread.canResume && s.composer.type === 'thread' && s.composer.isEmpty;

const reasoningDuration = (timing: ThreadGroupPart['timing']) =>
  timing?.completedAt === undefined
    ? undefined
    : Math.round((timing.completedAt - timing.startedAt) / 1000);

/**
 * Optional component overrides for the thread. `AssistantMessage` and
 * `Welcome` replace whole sections; the remaining slots override how the
 * assistant message renders tool invocations and part groups. `ToolCard` and
 * `summarizeToolGroup` customize the card and its group heading. When `TaskGroup`
 * is set, tools with a nested conversation render through it.
 * `renderUserMessageHeader` adds context immediately above a user bubble.
 * `renderAssistantActionBarExtra` adds actions beside the copy button.
 * `canReloadMessage` controls regeneration and error recovery for each reply.
 */
export type ThreadComponents = {
  AssistantMessage?: ComponentType | undefined;
  Welcome?: ComponentType | undefined;
  ToolCard?: ToolCallMessagePartComponent | undefined;
  summarizeToolGroup?: (
    parts: readonly ThreadToolPart[],
    active: boolean,
  ) => string;
  toolResultNeedsAttention?: (toolName: string, result: unknown) => boolean;
  /** When a separate progress view is available, leave details closed unless action is required. */
  compactToolGroup?: (messageId: string, count: number) => string | undefined;
  TaskGroup?: ComponentType<{ group: ThreadGroupPart }> | undefined;
  renderUserMessageHeader?: (messageId: string) => ReactNode;
  renderAssistantMessageFooter?: (messageId: string) => ReactNode;
  renderAssistantActionBarExtra?: (messageId: string) => ReactNode;
  canReloadMessage?: (messageId: string) => boolean;
};

const messageGroupBy = groupPartByType({
  reasoning: ['group-chainOfThought', 'group-reasoning'],
  'tool-call': ['group-chainOfThought', 'group-tool'],
  'standalone-tool-call': [],
});

type ThreadGroupKey =
  | 'group-chainOfThought'
  | 'group-reasoning'
  | 'group-tool'
  | 'group-task';

const TASK_GROUP_PATH: readonly ThreadGroupKey[] = [
  'group-chainOfThought',
  'group-task',
];

const taskAwareGroupBy = (
  part: Parameters<typeof messageGroupBy>[0],
  context?: Parameters<typeof messageGroupBy>[1],
): readonly ThreadGroupKey[] => {
  const path = messageGroupBy(part, context);
  return part.type === 'tool-call' &&
    part.messages !== undefined &&
    path.length > 0
    ? TASK_GROUP_PATH
    : path;
};

export type ThreadComposerProps = Pick<
  ComposerPrimitive.Input.Props,
  | 'aria-label'
  | 'aria-keyshortcuts'
  | 'aria-describedby'
  | 'onFocus'
  | 'onChange'
  | 'onCompositionStart'
  | 'onCompositionEnd'
  | 'autoFocus'
  | 'placeholder'
> & {
  ComposerExtra?: ComponentType;
  beforeSend?: ReactNode;
  sendLabel?: string;
  sendDisabled?: boolean;
  formLabel?: string;
  compact?: boolean;
  expanded?: boolean;
  multiline?: boolean;
  disabled?: boolean;
  error?: string | null;
  hint?: string;
  characterLimit?: number;
  rejectedFiles?: { rejected: boolean; onChange: (rejected: boolean) => void };
  'data-canvas-composer'?: string;
};

const EMPTY_COMPONENTS: ThreadComponents = {};

const ThreadComponentsContext =
  createContext<ThreadComponents>(EMPTY_COMPONENTS);

// Startup exposes a loading placeholder thread before history resolves.
const isNewChatView = (s: AssistantState) =>
  s.thread.messages.length === 0 &&
  (!s.thread.isLoading || s.threads.isLoading);

// A switched thread that is still fetching its history: skeleton, not welcome.
const isHistoryLoadingView = (s: AssistantState) =>
  s.thread.messages.length === 0 &&
  s.thread.isLoading &&
  !s.thread.isDisabled &&
  !s.threads.isLoading;

const ThreadHistorySkeleton: FC = () => (
  <div
    data-slot="aui_thread-history-skeleton"
    role="status"
    className="flex flex-col gap-y-6"
  >
    <span className="sr-only">正在加载会话</span>
    <Skeleton className="ml-auto h-9 w-2/5 rounded-xl" />
    <div className="flex flex-col gap-y-2">
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-3/5" />
    </div>
    <Skeleton className="ml-auto h-9 w-1/3 rounded-xl" />
    <div className="flex flex-col gap-y-2">
      <Skeleton className="h-4 w-10/12" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  </div>
);

export const Thread: FC<{ components?: ThreadComponents }> = ({
  components = EMPTY_COMPONENTS,
}) => {
  const { Welcome = ThreadWelcome } = components;
  return (
    <ThreadComponentsContext.Provider value={components}>
      <ThreadPrimitive.Root className="aui-root aui-thread-root @container flex min-h-0 flex-1 flex-col bg-surface [--composer-radius:1rem]">
        <ThreadPrimitive.Viewport
          turnAnchor="bottom"
          scrollToBottomOnRunStart={false}
          data-slot="aui_thread-viewport"
          className="relative flex min-h-0 flex-1 flex-col overflow-auto overscroll-contain"
        >
          <div className="mx-auto flex w-full max-w-[44rem] flex-1 flex-col px-4 pt-3">
            <AuiIf condition={isNewChatView}>
              <div className="flex flex-1 flex-col justify-center">
                <Welcome />
              </div>
            </AuiIf>
            <AuiIf condition={isHistoryLoadingView}>
              <ThreadHistorySkeleton />
            </AuiIf>
            <ThreadLoadEarlier />
            <div
              data-slot="aui_message-group"
              className="mb-3 flex flex-col gap-y-3 empty:hidden"
            >
              <ThreadPrimitive.Messages>
                {() => <ThreadMessage />}
              </ThreadPrimitive.Messages>
            </div>
            <ThreadPrimitive.ViewportFooter className="aui-thread-viewport-footer sticky bottom-0 mt-auto flex flex-col overflow-visible">
              <ThreadScrollToBottom />
            </ThreadPrimitive.ViewportFooter>
          </div>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </ThreadComponentsContext.Provider>
  );
};

const ThreadMessage: FC = () => {
  const { AssistantMessage: AssistantMessageComponent = AssistantMessage } =
    useContext(ThreadComponentsContext);
  const role = useAuiState((s) => s.message.role);
  const isEditing = useAuiState((s) => s.message.composer.isEditing);

  if (isEditing) return <EditComposer />;
  if (role === 'user') return <UserMessage />;
  return <AssistantMessageComponent />;
};

const FOCUSABLE_SELECTOR =
  "a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1']):not([disabled])";

const nextFocusable = (start: Element) => {
  for (
    let element = start.nextElementSibling;
    element;
    element = element.nextElementSibling
  ) {
    const target = element.matches(FOCUSABLE_SELECTOR)
      ? element
      : element.querySelector(FOCUSABLE_SELECTOR);
    if (target instanceof HTMLElement) return target;
  }
  return null;
};

const ThreadLoadEarlier: FC = () => {
  const visible = useAuiState(
    (s) => s.thread.hasEarlier || s.thread.isLoadingEarlier,
  );
  const loading = useAuiState((s) => s.thread.isLoadingEarlier);
  const slotRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef<Element | null>(null);

  // The last page removes the button; a keyboard user on it continues from the
  // next control in tab order rather than from the document body.
  useLayoutEffect(() => {
    const focused = focusedRef.current;
    const slot = slotRef.current;
    if (visible || !focused || focused.isConnected || !slot) return;
    focusedRef.current = null;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    nextFocusable(slot)?.focus();
  }, [visible]);

  return (
    <div
      ref={slotRef}
      className="contents"
      onFocus={(event) => {
        focusedRef.current = event.target;
      }}
    >
      <span role="status" className="sr-only">
        {loading ? '正在加载更早消息' : ''}
      </span>
      {visible && (
        <ThreadPrimitive.LoadEarlier asChild>
          <Button
            variant="ghost"
            size="sm"
            data-slot="aui_thread-load-earlier"
            className="aui-thread-load-earlier text-muted-foreground mb-6 self-center rounded-full"
          >
            <span className={cn(loading && 'text-muted-foreground')}>
              {loading ? '正在加载更早消息' : '加载更早消息'}
            </span>
          </Button>
        </ThreadPrimitive.LoadEarlier>
      )}
    </div>
  );
};

const ThreadScrollToBottom: FC = () => {
  return (
    <ThreadPrimitive.ScrollToBottom asChild>
      <Button
        type="button"
        size="xs"
        variant="outline"
        className="aui-thread-scroll-to-bottom absolute inset-e-0 bottom-2 self-end bg-surface disabled:invisible"
      >
        <ArrowDownIcon aria-hidden />
        回到最新
      </Button>
    </ThreadPrimitive.ScrollToBottom>
  );
};

const ThreadWelcome: FC = () => {
  return (
    <div className="aui-thread-welcome-root mb-6 flex flex-col px-2">
      <p className="aui-thread-welcome-message-inner motion-safe:animate-message-enter text-2xl font-medium tracking-tight">
        有什么想讨论的？
      </p>
    </div>
  );
};

export const ThreadComposer: FC<ThreadComposerProps> = ({
  ComposerExtra,
  beforeSend,
  sendLabel,
  sendDisabled: blocked = false,
  formLabel,
  compact = false,
  expanded = false,
  placeholder = '输入消息',
  multiline = false,
  disabled = false,
  error,
  hint,
  characterLimit,
  rejectedFiles,
  'aria-label': label = '消息内容',
  'aria-describedby': describedBy,
  ...inputProps
}) => {
  const hintId = useId();
  const text = useAuiState((s) => s.composer.text);
  const overLimit =
    characterLimit !== undefined && text.trim().length > characterLimit;
  const [localRejection, setLocalRejection] = useState(false);
  const { rejected: materialRejected, onChange: setMaterialRejected } =
    rejectedFiles ?? { rejected: localRejection, onChange: setLocalRejection };
  const feedback = materialRejected
    ? '当前对话无法发送附件。可以通过文档导入使用支持的材料。'
    : error || hint;
  const sendDisabled = disabled || blocked || overLimit || materialRejected;
  return (
    <ComposerPrimitive.Root
      aria-label={formLabel}
      className="aui-composer-root relative flex w-full min-w-0 flex-col gap-1"
      onSubmit={(event) => {
        if (sendDisabled) event.preventDefault();
      }}
    >
      <div
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('Files'))
            event.preventDefault();
        }}
        onDrop={(event) => {
          if (
            !event.dataTransfer.files.length &&
            !event.dataTransfer.types.includes('Files')
          )
            return;
          event.preventDefault();
          setMaterialRejected(true);
        }}
        data-slot="aui_composer-shell"
        className={cn(
          'flex w-full cursor-text',
          compact
            ? 'min-w-0 items-center gap-1'
            : 'flex-col gap-1 rounded-xl border border-border bg-background p-2 transition-[border-color,background-color,box-shadow] focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-ring motion-reduce:transition-none forced-colors:focus-within:outline-2',
        )}
      >
        <ComposerPrimitive.Input
          {...inputProps}
          placeholder={placeholder}
          className={cn(
            'aui-composer-input caret-primary placeholder:text-muted-foreground w-full min-w-0 resize-none bg-transparent py-1 outline-none',
            compact ? 'px-0.5 text-[13px]' : 'max-h-28 px-2 text-sm',
            compact &&
              (expanded
                ? 'max-h-[min(6.75rem,16dvh)] overscroll-contain'
                : 'max-h-7'),
            compact && !multiline && 'placeholder-shown:overflow-hidden',
          )}
          minRows={multiline ? 3 : 1}
          // Size for the draft, not a wrapping placeholder on a narrow canvas.
          maxRows={compact && !multiline && !text ? 1 : undefined}
          rows={multiline ? 3 : 1}
          readOnly={disabled}
          disabled={disabled}
          enterKeyHint="send"
          cancelOnEscape={false}
          addAttachmentOnPaste={false}
          onPaste={(event) => {
            if (
              !event.clipboardData.files.length &&
              !Array.from(event.clipboardData.items).some(
                ({ kind }) => kind === 'file',
              )
            )
              return;
            event.preventDefault();
            setMaterialRejected(true);
          }}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              (event.repeat || sendDisabled) &&
              !event.nativeEvent.isComposing &&
              event.nativeEvent.keyCode !== 229
            ) {
              event.preventDefault();
            }
            if (
              !compact &&
              event.key === 'Escape' &&
              event.currentTarget.value &&
              !event.nativeEvent.isComposing &&
              event.nativeEvent.keyCode !== 229
            ) {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          aria-label={label}
          aria-describedby={
            feedback
              ? [describedBy, hintId].filter(Boolean).join(' ')
              : describedBy
          }
        />
        <ComposerAction
          ComposerExtra={ComposerExtra}
          beforeSend={beforeSend}
          sendLabel={sendLabel}
          disabled={sendDisabled}
        />
      </div>
      {feedback && (
        <p
          id={hintId}
          role={materialRejected || error ? 'alert' : 'status'}
          className={cn(
            'text-xs',
            materialRejected || error
              ? 'text-destructive'
              : 'text-muted-foreground',
          )}
        >
          {feedback}
        </p>
      )}
      {materialRejected && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="self-start"
          onClick={() => setMaterialRejected(false)}
        >
          忽略附件
        </Button>
      )}
    </ComposerPrimitive.Root>
  );
};

const ComposerAction: FC<
  Pick<
    ThreadComposerProps,
    'ComposerExtra' | 'beforeSend' | 'disabled' | 'sendLabel'
  >
> = ({ ComposerExtra, beforeSend, disabled, sendLabel }) => {
  // The stop control only cancels the send while no run it could stop is going.
  const isSending = useAuiState(
    (s) =>
      s.composer.submission !== undefined &&
      !(s.thread.isRunning && s.thread.capabilities.cancel),
  );

  return (
    <div className="aui-composer-action-wrapper relative flex items-center gap-1.5">
      {ComposerExtra && <ComposerExtra />}
      {beforeSend}
      <div className="ms-auto flex items-center gap-1.5">
        <AuiIf
          condition={(s) =>
            !s.composer.canCancel && !shouldShowComposerResume(s)
          }
        >
          <ComposerPrimitive.Send disabled={disabled} asChild>
            {sendLabel ? (
              <Button
                type="button"
                size="xs"
                className="aui-composer-send shrink-0 rounded-full whitespace-nowrap"
              >
                {sendLabel}
                <ArrowUpIcon aria-hidden />
              </Button>
            ) : (
              <TooltipIconButton
                tooltip="发送"
                side="bottom"
                type="button"
                variant="default"
                size="icon"
                className="aui-composer-send size-7 rounded-full"
                aria-label="发送"
              >
                <ArrowUpIcon className="aui-composer-send-icon size-4" />
              </TooltipIconButton>
            )}
          </ComposerPrimitive.Send>
        </AuiIf>
        <AuiIf condition={shouldShowComposerResume}>
          <ComposerPrimitive.Resume asChild>
            <TooltipIconButton
              tooltip="继续生成"
              side="bottom"
              type="button"
              variant="default"
              size="icon"
              className="aui-composer-resume size-7 rounded-full"
              aria-label="继续生成"
            >
              <PlayIcon className="aui-composer-resume-icon size-4" />
            </TooltipIconButton>
          </ComposerPrimitive.Resume>
        </AuiIf>
        <AuiIf condition={(s) => s.composer.canCancel}>
          <ComposerPrimitive.Cancel asChild>
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="aui-composer-cancel size-7 rounded-full"
              aria-label={isSending ? '取消发送' : '停止'}
            >
              <SquareIcon className="aui-composer-cancel-icon size-3.5 fill-current" />
            </Button>
          </ComposerPrimitive.Cancel>
        </AuiIf>
      </div>
    </div>
  );
};

const MessageError: FC<{ canReload: boolean }> = ({ canReload }) => {
  return (
    <MessagePrimitive.Error>
      <ErrorPrimitive.Root className="aui-message-error-root group/error border-destructive-border bg-destructive-subtle text-destructive data-[run-state=in-progress]:border-border data-[run-state=in-progress]:bg-muted/40 data-[run-state=in-progress]:text-muted-foreground mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border p-3 text-sm data-[run-state=stale]:border-warning-border data-[run-state=stale]:bg-warning-subtle data-[run-state=stale]:text-warning">
        <TriangleAlertIcon className="hidden size-4 shrink-0 group-data-[run-state=stale]/error:block" />
        <Loader2Icon className="hidden size-4 shrink-0 motion-safe:animate-spin group-data-[run-state=in-progress]/error:block" />
        <ErrorPrimitive.Message className="aui-message-error-message line-clamp-2 min-w-0 flex-1" />
        {canReload && (
          <>
            <ActionBarPrimitive.Resume asChild>
              <Button
                variant="outline"
                size="sm"
                className="border-warning-border bg-transparent hover:bg-warning-border/60 disabled:hidden"
              >
                <PlayIcon className="size-3.5" />
                继续
              </Button>
            </ActionBarPrimitive.Resume>
            <ActionBarPrimitive.RefreshRun asChild>
              <Button variant="ghost" size="sm" className="disabled:hidden">
                <RefreshCwIcon className="size-3.5" />
                重试
              </Button>
            </ActionBarPrimitive.RefreshRun>
          </>
        )}
      </ErrorPrimitive.Root>
    </MessagePrimitive.Error>
  );
};

const AssistantMessage: FC = () => {
  const {
    TaskGroup: TaskGroupComponent,
    renderAssistantMessageFooter,
    canReloadMessage,
  } = useContext(ThreadComponentsContext);
  const messageId = useAuiState((s) => s.message.id);
  const groupBy = TaskGroupComponent ? taskAwareGroupBy : messageGroupBy;

  return (
    <MessagePrimitive.Root
      data-slot="aui_assistant-message-root"
      data-role="assistant"
      className="motion-safe:animate-message-enter relative -mb-6 pb-6 [contain-intrinsic-size:auto_200px] [content-visibility:auto]"
    >
      <div
        data-slot="aui_assistant-message-content"
        className="text-foreground px-2 leading-relaxed wrap-break-word"
      >
        <MessagePrimitive.GroupedParts groupBy={groupBy}>
          {({ part, children }) => {
            switch (part.type) {
              case 'group-chainOfThought':
                return <div data-slot="aui_chain-of-thought">{children}</div>;
              case 'group-task':
                return TaskGroupComponent ? (
                  <TaskGroupComponent group={part} />
                ) : null;
              case 'group-tool':
                return (
                  <DefaultToolGroup group={part}>{children}</DefaultToolGroup>
                );
              case 'group-reasoning': {
                const running = part.status.type === 'running';
                return (
                  <ReasoningRoot variant="ghost" streaming={running}>
                    <ReasoningTrigger
                      active={running}
                      duration={reasoningDuration(part.timing)}
                    />
                    <ReasoningContent aria-busy={running}>
                      <ReasoningText>{children}</ReasoningText>
                    </ReasoningContent>
                  </ReasoningRoot>
                );
              }
              case 'text':
                return (
                  <div data-slot="answer-text">
                    <MarkdownText />
                  </div>
                );
              case 'reasoning':
                return <Reasoning {...part} />;
              case 'tool-call':
                return <InlineTool {...part} />;
              case 'data':
                return part.name === unsupportedContentName ? (
                  <UnsupportedHistoryContent />
                ) : (
                  part.dataRendererUI
                );
              case 'source':
                return (
                  <p className="text-muted-foreground text-xs">
                    {part.title ||
                      (part.sourceType === 'url' ? part.url : undefined)}
                  </p>
                );
              case 'file':
                return (
                  <div data-slot="aui_assistant-message-file" className="py-1">
                    <MessageFile {...part} />
                  </div>
                );
              case 'image':
                return (
                  <div data-slot="aui_assistant-message-image" className="py-1">
                    <Image {...part} />
                  </div>
                );
              case 'indicator':
                return (
                  <span
                    data-slot="aui_assistant-message-indicator"
                    className="text-primary font-sans"
                    aria-label="助手正在处理"
                  >
                    {'●'}
                  </span>
                );
              default:
                return null;
            }
          }}
        </MessagePrimitive.GroupedParts>
        {renderAssistantMessageFooter?.(messageId)}
        <MessageError canReload={canReloadMessage?.(messageId) ?? true} />
      </div>

      <div
        data-slot="aui_assistant-message-footer"
        className="ms-2 flex min-h-6 items-center pt-1.5"
      >
        <BranchPicker />
        <AssistantActionBar />
      </div>
    </MessagePrimitive.Root>
  );
};

const CopyAnswer: FC = () => {
  const aui = useAui();
  const { copyToClipboard, isCopied } = useCopyToClipboard();
  const [manual, setManual] = useState('');
  const available = useAuiState((s) =>
    s.message.parts.some(
      (part) => part.type === 'text' && part.text.length > 0,
    ),
  );
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        disabled={!available}
        onClick={(event) => {
          const root = event.currentTarget.closest('[data-role="assistant"]');
          setManual('');
          void copyToClipboard(aui.message.getCopyText(), () => {
            const parts = root?.querySelectorAll('[data-slot="answer-text"]');
            const selection = window.getSelection();
            if (!selection || !parts?.length) {
              setManual('复制失败，请手动选择回复。');
              return;
            }
            const range = document.createRange();
            range.setStartBefore(parts[0]!);
            range.setEndAfter(parts[parts.length - 1]!);
            selection.removeAllRanges();
            selection.addRange(range);
            setManual('已选中回复，请手动复制。');
          });
        }}
      >
        {isCopied ? (
          <CheckIcon aria-hidden className="size-3.5" />
        ) : (
          <CopyIcon aria-hidden className="size-3.5" />
        )}
        {isCopied ? '已复制' : '复制'}
      </Button>
      {manual && (
        <span role="status" className="self-center text-xs">
          {manual}
        </span>
      )}
    </>
  );
};

const AssistantActionBar: FC = () => {
  const { renderAssistantActionBarExtra, canReloadMessage } = useContext(
    ThreadComponentsContext,
  );
  const messageId = useAuiState((s) => s.message.id);
  const extra = renderAssistantActionBarExtra?.(messageId);
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide={extra ? 'never' : 'not-last'}
      className="aui-assistant-action-bar-root text-muted-foreground col-start-3 row-start-2 -ms-1 flex flex-wrap gap-1"
    >
      <CopyAnswer />
      <AuiIf condition={(s) => s.thread.capabilities.feedback}>
        <ActionBarPrimitive.FeedbackPositive asChild>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="data-[submitted=true]:bg-accent data-[submitted=true]:text-accent-foreground"
          >
            <ThumbsUpIcon aria-hidden className="size-3.5" />
            有帮助
          </Button>
        </ActionBarPrimitive.FeedbackPositive>
        <ActionBarPrimitive.FeedbackNegative asChild>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="data-[submitted=true]:bg-accent data-[submitted=true]:text-accent-foreground"
          >
            <ThumbsDownIcon aria-hidden className="size-3.5" />
            无帮助
          </Button>
        </ActionBarPrimitive.FeedbackNegative>
      </AuiIf>
      <AuiIf
        condition={(s) =>
          s.thread.capabilities.reload &&
          (canReloadMessage?.(messageId) ?? true)
        }
      >
        <ActionBarPrimitive.Reload asChild>
          <Button type="button" variant="ghost" size="xs">
            <RefreshCwIcon aria-hidden className="size-3.5" />
            重新生成
          </Button>
        </ActionBarPrimitive.Reload>
      </AuiIf>
      <ActionBarPrimitive.ExportMarkdown asChild>
        <Button type="button" variant="ghost" size="xs">
          <DownloadIcon aria-hidden className="size-3.5" />
          导出 Markdown
        </Button>
      </ActionBarPrimitive.ExportMarkdown>
      {extra}
    </ActionBarPrimitive.Root>
  );
};

const MessageFile: FileMessagePartComponent = (part) => {
  const image =
    typeof part.mimeType === 'string' &&
    typeof part.data === 'string' &&
    part.mimeType.toLowerCase().startsWith('image/')
      ? getFileHref(part.data, part.mimeType, part.sourceType)
      : null;
  if (!image) return <File {...part} />;
  return (
    <Image
      type="image"
      image={image}
      status={part.status}
      {...(typeof part.filename === 'string' && { filename: part.filename })}
    />
  );
};

const UnsupportedHistoryContent: FC = () => (
  <p className="text-muted-foreground text-xs">
    此历史消息包含无法显示的内容。
  </p>
);

const HistoryFileImage: FC<{ file: File; name: string }> = ({ file, name }) => {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const href = URL.createObjectURL(file);
    setSrc(href);
    return () => URL.revokeObjectURL(href);
  }, [file]);
  return src ? (
    <Image
      type="image"
      image={src}
      filename={name}
      status={{ type: 'complete' }}
    />
  ) : null;
};

const HistoryAttachment: FC = () => {
  const { name, content, file, type } = useAuiState((s) => s.attachment);
  const localImage =
    type === 'image' && file?.type.startsWith('image/') ? file : undefined;
  return (
    <details className="max-w-full rounded-md border border-border px-2 py-1 text-xs">
      <summary className="cursor-pointer break-all">
        {name || '历史附件'}
      </summary>
      {localImage && <HistoryFileImage file={localImage} name={name} />}
      {!localImage && !content?.length && <UnsupportedHistoryContent />}
      {content?.map((part, index) => {
        const status = { type: 'complete' } as const;
        switch (part.type) {
          case 'image':
            if (localImage) return null;
            return (
              <Image
                key={index}
                {...part}
                filename={part.filename || name}
                status={status}
              />
            );
          case 'file':
            if (localImage && part.mimeType.toLowerCase().startsWith('image/'))
              return null;
            return (
              <MessageFile
                key={index}
                {...part}
                filename={part.filename || name}
                status={status}
              />
            );
          case 'text':
            return (
              <p key={index} className="whitespace-pre-wrap wrap-break-word">
                {part.text}
              </p>
            );
          default:
            return <UnsupportedHistoryContent key={index} />;
        }
      })}
    </details>
  );
};

const UserFilePart: FileMessagePartComponent = (part) => (
  <div data-slot="aui_user-message-file" className="py-1">
    <MessageFile {...part} />
  </div>
);

const UserImagePart: ImageMessagePartComponent = (part) => (
  <div data-slot="aui_user-message-image" className="py-1">
    <Image {...part} />
  </div>
);

const UserMessage: FC = () => {
  const { renderUserMessageHeader } = useContext(ThreadComponentsContext);
  const messageId = useAuiState((s) => s.message.id);
  const header = renderUserMessageHeader?.(messageId);
  return (
    <MessagePrimitive.Root
      data-slot="aui_user-message-root"
      className="motion-safe:animate-message-enter grid auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 [contain-intrinsic-size:auto_200px] [content-visibility:auto] [&:where(>*)]:col-start-2"
      data-role="user"
      data-message-id={messageId}
    >
      <div className="flex flex-wrap justify-end gap-2 empty:hidden">
        <MessagePrimitive.Attachments>
          {() => <HistoryAttachment />}
        </MessagePrimitive.Attachments>
      </div>

      <div className="aui-user-message-content-wrapper relative col-start-2 min-w-0">
        {header && (
          <div
            data-slot="aui_user-message-header"
            className="mb-1 flex justify-end"
          >
            {header}
          </div>
        )}
        <div className="aui-user-message-content peer bg-muted text-foreground rounded-(--composer-radius) px-4 py-2 wrap-break-word empty:hidden">
          <MessagePrimitive.Parts
            components={{
              File: UserFilePart,
              Image: UserImagePart,
              data: { Fallback: UnsupportedHistoryContent },
            }}
          />
        </div>
        <AuiIf condition={(s) => s.thread.capabilities.edit}>
          <div className="aui-user-action-bar-wrapper absolute start-0 top-1/2 -translate-x-full -translate-y-1/2 pe-2 peer-empty:hidden rtl:translate-x-full">
            <UserActionBar />
          </div>
        </AuiIf>
      </div>

      <BranchPicker
        data-slot="aui_user-branch-picker"
        className="col-span-full col-start-1 -me-1 justify-end"
      />
    </MessagePrimitive.Root>
  );
};

const UserActionBar: FC = () => {
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide="not-last"
      className="aui-user-action-bar-root flex flex-col items-end"
    >
      <ActionBarPrimitive.Edit asChild>
        <TooltipIconButton tooltip="编辑" className="aui-user-action-edit">
          <PencilIcon />
        </TooltipIconButton>
      </ActionBarPrimitive.Edit>
    </ActionBarPrimitive.Root>
  );
};

const EditComposer: FC = () => {
  return (
    <MessagePrimitive.Root
      data-slot="aui_edit-composer-wrapper"
      className="flex flex-col px-2 [contain-intrinsic-size:auto_200px] [content-visibility:auto]"
    >
      <ComposerPrimitive.Root className="aui-edit-composer-root border-foreground/10 focus-within:border-foreground/25 ms-auto flex w-full max-w-[85%] cursor-text flex-col rounded-(--composer-radius) border bg-(--composer-bg) transition-[border-color]">
        <ComposerPrimitive.Input
          className="aui-edit-composer-input text-foreground min-h-14 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-base outline-none"
          autoFocus
        />
        <div className="aui-edit-composer-footer mx-2.5 mb-2.5 flex items-center gap-1.5 self-end">
          <ComposerPrimitive.Cancel asChild>
            <Button variant="ghost" size="sm" className="h-8 px-3">
              取消
            </Button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <Button size="sm" className="h-8 px-3">
              更新
            </Button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
};

const BranchPicker: FC<BranchPickerPrimitive.Root.Props> = ({
  className,
  ...rest
}) => {
  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      className={cn(
        'aui-branch-picker-root text-muted-foreground -ms-2 me-2 inline-flex items-center text-xs',
        className,
      )}
      {...rest}
    >
      <BranchPickerPrimitive.Previous asChild>
        <TooltipIconButton tooltip="上一条">
          <ChevronLeftIcon />
        </TooltipIconButton>
      </BranchPickerPrimitive.Previous>
      <span className="aui-branch-picker-state font-medium">
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </span>
      <BranchPickerPrimitive.Next asChild>
        <TooltipIconButton tooltip="下一条">
          <ChevronRightIcon />
        </TooltipIconButton>
      </BranchPickerPrimitive.Next>
    </BranchPickerPrimitive.Root>
  );
};
