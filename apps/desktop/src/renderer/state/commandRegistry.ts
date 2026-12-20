import {
  Activity,
  BookOpen,
  GitBranch,
  Inbox,
  ListFilter,
  MessageSquare,
  Network,
  Redo2,
  RefreshCw,
  Search,
  Sparkles,
  Undo2,
  type LucideIcon,
} from 'lucide-react';

/**
 * One keyboard-first action.
 *
 * The palette is an index over behaviour that already exists, not a second
 * implementation of it: `perform` closes over the same session, sensors and
 * export controllers the header buttons use, so a command can never drift from
 * the control it replaced.
 */
export type CommandCategory =
  | 'model'
  | 'view'
  | 'delivery'
  | 'diagnostics'
  | 'agent';

export interface CommandItem {
  /** Stable identity; also the `value` cmdk filters on. */
  id: string;
  title: string;
  /** The second line a row shows when the title alone is ambiguous. */
  subtitle?: string;
  category: CommandCategory;
  /** Printed as key caps on the row, so the palette teaches the chord. */
  shortcut?: string;
  icon?: LucideIcon;
  /** Extra search terms: English names, synonyms, the old button labels. */
  keywords?: readonly string[];
  disabled?: boolean;
  perform: () => void | Promise<void>;
}

/** Group captions in the order a modelling session needs them. */
export const COMMAND_GROUPS: readonly {
  id: CommandCategory;
  label: string;
}[] = [
  { id: 'model', label: '核心操作' },
  { id: 'view', label: '视图' },
  { id: 'delivery', label: '交付契约' },
  { id: 'diagnostics', label: '模型检查' },
  { id: 'agent', label: '智能协同' },
];

/** KbdChord translates these shortcut labels for the current desktop. */
export const CHORDS = {
  flush: '⌘+S',
  undo: '⌘+Z',
  redo: '⌘+Shift+Z',
  palette: '⌘+K',
  glossary: '⌘+1',
  canvasLens: '⇧+D',
  zoomSelection: '⇧+2',
  delivery: '⌘+E',
  sidebar: '⌘+B',
  ai: '⌘+L',
  companion: '⌘+I',
  settings: '⌘+,',
  rerunSensors: '⌘+Shift+R',
} as const;

export interface CommandCapabilities {
  canUndo: boolean;
  canRedo: boolean;
  checking?: boolean;
  canFlush?: boolean;
  /** Whether anything is selected, so "zoom to selection" can be honest. */
  hasSelection: boolean;
}

export interface CommandHandlers {
  flush: () => void;
  undo: () => void;
  redo: () => void;
  openGlossary: () => void;
  openChainDebug?: () => void;
  openTriageInbox?: () => void;
  openComments?: () => void;
  openWhatIf?: () => void;
  openStoryTools?: () => void;
  openNextTriage?: () => void;
  toggleCanvasLens: () => void;
  toggleSidebar: () => void;
  /** Frames the selected object. */
  zoomToSelection: () => void;
  openDelivery: () => void;
  rerunSensors: () => void;
  startStorming: () => void;
  toggleCompanionGraph?: () => void;
  searchFlows?: () => void;
  showShortcuts?: () => void;
  openSettings?: () => void;
  openComparison?: () => void;
  openLifecycle?: () => void;
}

/**
 * Builds the palette contents.
 *
 * Disabled rows stay visible so unavailable history and view actions explain
 * the current editor state instead of appearing to be missing features.
 */
export const buildCommands = (
  capabilities: CommandCapabilities,
  handlers: CommandHandlers,
): readonly CommandItem[] => {
  return [
    {
      id: 'model.flush',
      title: '立即保存模型',
      subtitle: '保存当前画布修改',
      category: 'model',
      shortcut: CHORDS.flush,
      icon: RefreshCw,
      keywords: ['sync', 'write', 'disk'],
      disabled: capabilities.canFlush === false,
      perform: handlers.flush,
    },
    {
      id: 'model.undo',
      title: '撤销',
      category: 'model',
      shortcut: CHORDS.undo,
      icon: Undo2,
      keywords: ['undo'],
      disabled: !capabilities.canUndo,
      perform: handlers.undo,
    },
    {
      id: 'model.redo',
      title: '重做',
      category: 'model',
      shortcut: CHORDS.redo,
      icon: Redo2,
      keywords: ['redo'],
      disabled: !capabilities.canRedo,
      perform: handlers.redo,
    },
    {
      id: 'view.canvas-lens',
      title: '切换业务 / 工程视角',
      category: 'view',
      shortcut: CHORDS.canvasLens,
      perform: handlers.toggleCanvasLens,
    },
    {
      id: 'view.sidebar',
      title: '展开或收起流程导航',
      category: 'view',
      shortcut: CHORDS.sidebar,
      perform: handlers.toggleSidebar,
    },
    {
      id: 'view.concept-glossary',
      title: '打开概念词典',
      category: 'view',
      shortcut: CHORDS.glossary,
      icon: BookOpen,
      keywords: ['业务概念词典', 'glossary', 'ledger', '实体', '台账'],
      perform: handlers.openGlossary,
    },
    {
      id: 'chain.debug',
      title: '打开链式联调',
      category: 'view',
      icon: GitBranch,
      keywords: ['chain', 'debug', 'Bruno'],
      disabled: !handlers.openChainDebug,
      perform: () => handlers.openChainDebug?.(),
    },
    {
      id: 'triage.inbox',
      title: '待确认收件箱 · 口径与争议',
      category: 'view',
      icon: Inbox,
      keywords: ['review inbox', '待确认清单', '审阅收件箱', '假设'],
      disabled: !handlers.openTriageInbox,
      perform: () => handlers.openTriageInbox?.(),
    },
    {
      id: 'story.comments',
      title: '修改意见',
      category: 'view',
      icon: MessageSquare,
      keywords: ['comments', 'feedback', '意见清单', '审阅意见'],
      disabled: !handlers.openComments,
      perform: () => handlers.openComments?.(),
    },
    {
      id: 'story.what-if',
      title: '假设违约或超时',
      category: 'view',
      icon: GitBranch,
      keywords: ['what if', '如果违约或超时', '异常推演'],
      disabled: !handlers.openWhatIf,
      perform: () => handlers.openWhatIf?.(),
    },
    {
      id: 'story.tools',
      title: '故事工具',
      category: 'view',
      icon: ListFilter,
      keywords: ['story tools'],
      disabled: !handlers.openStoryTools,
      perform: () => handlers.openStoryTools?.(),
    },
    {
      id: 'view.compare',
      title: '对比故事变化点',
      category: 'view',
      keywords: ['compare', '双例同屏对照', '双例对照', '对比变化点'],
      disabled: !handlers.openComparison,
      perform: () => handlers.openComparison?.(),
    },
    {
      id: 'view.lifecycle',
      title: '查看当前领域生命周期',
      category: 'view',
      keywords: ['lifecycle', '聚合生命周期', '领域边界'],
      disabled: !handlers.openLifecycle,
      perform: () => handlers.openLifecycle?.(),
    },
    {
      id: 'triage.next',
      title: '处理下一项待确认（假设 / 争议）',
      category: 'view',
      icon: Inbox,
      keywords: ['triage', '收件箱', '口径'],
      disabled: !handlers.openNextTriage,
      perform: () => handlers.openNextTriage?.(),
    },
    {
      id: 'view.zoom-selection',
      title: '缩放到当前对象',
      subtitle: '在画布中放大选中的对象',
      category: 'view',
      shortcut: CHORDS.zoomSelection,
      icon: Search,
      keywords: ['zoom', 'selection', 'focus', '放大'],
      disabled: !capabilities.hasSelection,
      perform: handlers.zoomToSelection,
    },
    {
      id: 'model.storming',
      title: '聚焦画布 AI 输入',
      shortcut: CHORDS.ai,
      subtitle: '从业务场景铺设凭证或修改模型',
      category: 'model',
      icon: Sparkles,
      keywords: ['evidence', 'storming', '铺设业务凭证', '头脑风暴'],
      perform: handlers.startStorming,
    },
    {
      id: 'delivery.contract',
      title: '打开交付中心',
      subtitle: '审核接口契约与验收场景',
      category: 'delivery',
      shortcut: CHORDS.delivery,
      icon: Network,
      keywords: ['delivery', 'openapi', '契约', '交付'],
      perform: handlers.openDelivery,
    },
    {
      id: 'diagnostics.rerun',
      title: '重新检查模型',
      subtitle: '检查当前模型并更新结果',
      category: 'diagnostics',
      shortcut: CHORDS.rerunSensors,
      icon: Activity,
      keywords: ['diagnostics', 'sensors', 'lint', '门禁'],
      disabled: capabilities.checking,
      perform: handlers.rerunSensors,
    },
    ...(
      [
        [
          'view.companion',
          '切换伴随四色图',
          CHORDS.companion,
          handlers.toggleCompanionGraph,
          'view',
        ],
        [
          'view.search-flows',
          '搜索流程、步骤或字段',
          undefined,
          handlers.searchFlows,
          'view',
        ],
        [
          'view.shortcuts',
          '查看工作台快捷键',
          undefined,
          handlers.showShortcuts,
          'view',
          ['键盘快捷键'],
        ],
        [
          'view.settings',
          '打开工作台设置',
          CHORDS.settings,
          handlers.openSettings,
          'agent',
        ],
      ] as const
    ).flatMap(([id, title, shortcut, perform, category, keywords]) =>
      perform ? [{ id, title, shortcut, perform, category, keywords }] : [],
    ),
  ];
};

export const FREQUENT_COMMAND_IDS: readonly string[] = [
  'view.canvas-lens',
  'triage.next',
  'view.concept-glossary',
  'delivery.contract',
  'diagnostics.rerun',
];

/** Buckets commands by category in `COMMAND_GROUPS` order, skipping empties. */
export const groupCommands = (
  commands: readonly CommandItem[],
): readonly {
  group: (typeof COMMAND_GROUPS)[number];
  items: CommandItem[];
}[] =>
  COMMAND_GROUPS.map((group) => ({
    group,
    items: commands.filter((command) => command.category === group.id),
  })).filter((bucket) => bucket.items.length > 0);
