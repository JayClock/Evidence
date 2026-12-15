import {
  Activity,
  Clapperboard,
  Network,
  Redo2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Undo2,
  Workflow,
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
  journey: '⌥+1',
  ledger: '⌘+1',
  canvasLens: '⇧+D',
  zoomSelection: '⇧+2',
  delivery: '⌘+E',
  sidebar: '⌘+B',
  ai: '⌘+L',
  rerunSensors: '⌘+Shift+R',
  problems: '⌥+X',
} as const;

export interface CommandCapabilities {
  canUndo: boolean;
  canRedo: boolean;
  surface: 'canvas' | 'ledger';
  flowActive: boolean;
  simulating: boolean;
  canOpenStory: boolean;
  /** Whether anything is selected, so "zoom to selection" can be honest. */
  hasSelection: boolean;
}

export interface CommandHandlers {
  flush: () => void;
  undo: () => void;
  redo: () => void;
  returnToGraph: () => void;
  toggleCanvasLens: () => void;
  toggleSidebar: () => void;
  openFlow: () => void;
  clearFlow: () => void;
  /** Frames the selected object. */
  zoomToSelection: () => void;
  openDelivery: () => void;
  rerunSensors: () => void;
  startStorming: () => void;
  openProblems: () => void;
  toggleProblems: () => void;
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
      id: 'view.journey',
      title: '业务旅程',
      subtitle: '按上下文查看权责履约、签约方与跨界角色',
      category: 'view',
      shortcut: CHORDS.journey,
      icon: Workflow,
      keywords: ['journey', 'topology', '旅程', '拓扑', '权责履约'],
      disabled: capabilities.surface !== 'ledger',
      perform: handlers.returnToGraph,
    },
    {
      id: 'story.start',
      title: '打开主流程',
      subtitle: '在剧本中查看主流程的步骤',
      category: 'view',
      icon: Clapperboard,
      keywords: ['story', '剧本', '场景'],
      disabled: !capabilities.canOpenStory || capabilities.surface !== 'canvas',
      perform: handlers.openFlow,
    },
    {
      id: 'story.close',
      title: '返回当前步骤单据',
      category: 'view',
      shortcut: 'Esc',
      icon: Clapperboard,
      disabled: !capabilities.flowActive || capabilities.surface !== 'canvas',
      perform: handlers.clearFlow,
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
      id: 'view.rail-diagnostics',
      title: '打开模型检查面板',
      subtitle: '检查履约配对、时刻角色与规则一致性',
      category: 'diagnostics',
      shortcut: '⌘+2',
      icon: ShieldCheck,
      keywords: ['rail', 'diagnostics', 'lint', '门禁'],
      perform: handlers.openProblems,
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
      title: '打开交付抽屉',
      subtitle: '审核接口契约与验收场景',
      category: 'delivery',
      shortcut: CHORDS.delivery,
      icon: Network,
      keywords: ['delivery', 'openapi', '契约', '交付'],
      perform: handlers.openDelivery,
    },
    {
      id: 'diagnostics.problems',
      title: '展开或收合模型检查结果',
      subtitle: '按等级过滤、定位到问题对象',
      category: 'diagnostics',
      shortcut: CHORDS.problems,
      icon: ShieldCheck,
      keywords: ['problems', 'issues', 'problems panel', '问题'],
      perform: handlers.toggleProblems,
    },
    {
      id: 'diagnostics.rerun',
      title: '重新检查模型',
      subtitle: '检查当前模型并更新结果',
      category: 'diagnostics',
      shortcut: CHORDS.rerunSensors,
      icon: Activity,
      keywords: ['diagnostics', 'sensors', 'lint', '门禁'],
      perform: handlers.rerunSensors,
    },
  ];
};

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
