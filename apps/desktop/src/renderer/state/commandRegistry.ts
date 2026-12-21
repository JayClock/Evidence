import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Eye,
  FileText,
  GitBranch,
  History,
  Inbox,
  ListChecks,
  ListFilter,
  MessageSquare,
  Network,
  Redo2,
  RefreshCw,
  Search,
  Sparkles,
  Timer,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { commandKeys, type CommandKey } from '@evidence/desktop-ui-kit';

export type CommandCategory =
  | 'model'
  | 'view'
  | 'delivery'
  | 'diagnostics'
  | 'agent';

interface CommandDefinition {
  title: string;
  subtitle?: string;
  category?: CommandCategory;
  icon?: LucideIcon;
  keywords?: readonly string[];
  keys?: readonly CommandKey[];
  scope?: 'editing' | 'canvas' | 'story' | 'history' | 'dismiss';
  layers?: readonly ('glossary' | 'delivery')[];
  handoff?: boolean;
  help?: string;
  menuLabel?: string;
}

export interface CommandItem extends CommandDefinition {
  id: string;
  disabled?: boolean;
  perform: () => void | Promise<void>;
}

type CommandAction = CommandItem['perform'];
export type CommandActions = Partial<Record<CommandId, CommandAction>>;

export const COMMAND_GROUPS: readonly { id: CommandCategory; label: string }[] =
  [
    { id: 'model', label: '核心操作' },
    { id: 'view', label: '视图' },
    { id: 'delivery', label: '交付契约' },
    { id: 'diagnostics', label: '模型检查' },
    { id: 'agent', label: '智能协同' },
  ];

export const commandDefinitions = {
  'model.flush': {
    title: '立即保存模型',
    subtitle: '保存当前画布修改',
    category: 'model',
    keys: commandKeys.flush,
    scope: 'editing',
    icon: RefreshCw,
    keywords: ['sync', 'write', 'disk'],
  },
  'model.undo': {
    title: '撤销',
    category: 'model',
    keys: commandKeys.undo,
    icon: Undo2,
    keywords: ['undo'],
  },
  'model.redo': {
    title: '重做',
    category: 'model',
    keys: commandKeys.redo,
    icon: Redo2,
    keywords: ['redo'],
  },
  'view.canvas-lens': {
    title: '切换业务 / 工程视角',
    category: 'view',
    keys: commandKeys.canvasLens,
  },
  'view.sidebar': {
    title: '展开或收起流程导航',
    category: 'view',
    keys: commandKeys.sidebar,
  },
  'view.concept-glossary': {
    title: '打开概念词典',
    menuLabel: '概念词典',
    help: '打开或关闭概念词典',
    category: 'view',
    keys: commandKeys.glossary,
    layers: ['glossary'],
    icon: BookOpen,
    keywords: ['业务概念词典', 'glossary', 'ledger', '实体', '台账'],
  },
  'chain.debug': {
    title: '打开链式联调',
    menuLabel: '链式联调',
    category: 'view',
    icon: GitBranch,
    keywords: ['chain', 'debug', 'Bruno'],
  },
  'triage.inbox': {
    title: '待确认收件箱 · 口径与争议',
    category: 'view',
    icon: Inbox,
    keywords: ['review inbox', '待确认清单', '审阅收件箱', '假设'],
  },
  'story.comments': {
    title: '修改意见',
    category: 'view',
    icon: MessageSquare,
    keywords: ['comments', 'feedback', '意见清单', '审阅意见'],
  },
  'story.what-if': {
    title: '假设违约或超时',
    category: 'view',
    icon: Timer,
    keywords: ['what if', '如果违约或超时', '异常推演'],
  },
  'story.tools': {
    title: '故事工具',
    category: 'view',
    icon: ListFilter,
    keywords: ['story tools'],
  },
  'view.compare': {
    title: '对比故事变化点',
    menuLabel: '双例同屏对照',
    category: 'view',
    icon: ArrowLeftRight,
    keywords: ['compare', '双例同屏对照', '双例对照', '对比变化点'],
  },
  'view.lifecycle': {
    title: '查看当前领域生命周期',
    menuLabel: '聚合生命周期',
    category: 'view',
    icon: Activity,
    keywords: ['lifecycle', '聚合生命周期', '领域边界'],
  },
  'triage.next': {
    title: '处理下一项待确认（假设 / 争议）',
    category: 'view',
    icon: Inbox,
    keywords: ['triage', '收件箱', '口径'],
  },
  'view.zoom-selection': {
    title: '缩放到当前对象',
    subtitle: '在画布中放大选中的对象',
    category: 'view',
    keys: commandKeys.zoomSelection,
    scope: 'canvas',
    icon: Search,
    keywords: ['zoom', 'selection', 'focus', '放大'],
  },
  'model.storming': {
    title: '聚焦画布 AI 输入',
    subtitle: '从业务场景铺设凭证或修改模型',
    category: 'model',
    keys: commandKeys.composer,
    scope: 'editing',
    layers: ['glossary', 'delivery'],
    handoff: true,
    icon: Sparkles,
    keywords: ['evidence', 'storming', '铺设业务凭证', '头脑风暴'],
  },
  'delivery.contract': {
    title: '打开交付中心',
    menuLabel: '交付中心',
    help: '打开或关闭交付中心',
    subtitle: '审核接口契约与验收场景',
    category: 'delivery',
    keys: commandKeys.delivery,
    scope: 'editing',
    layers: ['delivery'],
    icon: Network,
    keywords: ['delivery', 'openapi', '契约', '交付'],
  },
  'diagnostics.rerun': {
    title: '重新检查模型',
    subtitle: '检查当前模型并更新结果',
    category: 'diagnostics',
    keys: commandKeys.rerun,
    scope: 'editing',
    icon: Activity,
    keywords: ['diagnostics', 'sensors', 'lint', '门禁'],
  },
  'view.companion': {
    title: '切换伴随四色图',
    category: 'view',
    keys: commandKeys.companion,
  },
  'view.search-flows': { title: '搜索流程、步骤或字段', category: 'view' },
  'view.shortcuts': {
    title: '查看工作台快捷键',
    category: 'view',
    keywords: ['键盘快捷键'],
  },
  'view.settings': {
    title: '打开工作台设置',
    category: 'agent',
    keys: commandKeys.settings,
    scope: 'editing',
  },
  'ai-settings': {
    title: '配置大模型 / AI Settings',
    category: 'agent',
    keywords: ['Pi', '模型', 'provider'],
  },
  'delivery.openapi': { title: 'OpenAPI 3.1 契约', category: 'delivery' },
  'delivery.diff': { title: '会话变更 (Diff)', category: 'delivery' },
  'delivery.bruno': { title: 'Bruno 黑盒验收', category: 'delivery' },
  'view.palette': {
    title: '快速命令',
    help: '搜索命令和业务对象',
    keys: commandKeys.palette,
    scope: 'editing',
    layers: ['glossary'],
    handoff: true,
    icon: Search,
  },
  'view.dismiss': {
    title: '清空搜索或退出当前区域',
    keys: commandKeys.dismiss,
    scope: 'dismiss',
  },
  'view.zoom-in': {
    title: '放大画布',
    keys: commandKeys.zoomIn,
    scope: 'canvas',
  },
  'view.zoom-out': {
    title: '缩小画布',
    keys: commandKeys.zoomOut,
    scope: 'canvas',
  },
  'view.zoom-fit': {
    title: '适应画布',
    keys: commandKeys.zoomFit,
    scope: 'canvas',
  },
  'view.zoom-reset': {
    title: '重置画布缩放',
    keys: commandKeys.zoomReset,
    scope: 'canvas',
  },
  'story.previous-step': {
    title: '在故事阅读区后退一步',
    keys: commandKeys.previousStep,
    scope: 'story',
  },
  'story.next-step': {
    title: '在故事阅读区前进一步',
    keys: commandKeys.nextStep,
    scope: 'story',
  },
  'story.back': {
    title: '后退至走查历史',
    keys: commandKeys.back,
    scope: 'history',
  },
  'story.forward': {
    title: '前进至走查历史',
    keys: commandKeys.forward,
    scope: 'history',
  },
  'chain.run-step': {
    title: '在正向联调抽屉运行至当前步骤',
    keys: commandKeys.runChainStep,
  },
  'story.review-step': { title: '核对本步', icon: MessageSquare },
  'story.review-history': { title: '审阅记录', icon: History },
  'story.review-fields': { title: '字段审阅', icon: FileText },
  'story.access': { title: '查阅权限', icon: Eye },
  'story.diagnostics': { title: '交付诊断', icon: ListChecks },
  'dashboard.open': {
    title: '打开项目',
    keys: commandKeys.openProject,
    scope: 'editing',
  },
  'dashboard.create': {
    title: '新建项目',
    keys: commandKeys.createProject,
    scope: 'editing',
  },
  'dashboard.recent-search': {
    title: '搜索最近项目',
    keys: commandKeys.focusRecent,
    scope: 'editing',
  },
  'dashboard.composer': {
    title: '聚焦首页 AI 输入',
    keys: commandKeys.focusDashboardComposer,
    scope: 'editing',
  },
  'dashboard.recent-previous': {
    title: '选择上一个最近项目',
    keys: commandKeys.recentPrevious,
  },
  'dashboard.recent-next': {
    title: '选择下一个最近项目',
    keys: commandKeys.recentNext,
  },
  'dashboard.recent-open': {
    title: '打开选中的最近项目',
    keys: commandKeys.recentOpen,
  },
} as const satisfies Record<string, CommandDefinition>;

export type CommandId = keyof typeof commandDefinitions;
const commandIds = Object.keys(commandDefinitions) as CommandId[];

export function buildCommands(actions: CommandActions): readonly CommandItem[] {
  return commandIds.map((id) => {
    const action = actions[id];
    return {
      ...commandDefinitions[id],
      id,
      disabled: !action,
      perform: () => action?.(),
    };
  });
}

export const FREQUENT_COMMAND_IDS: readonly CommandId[] = [
  'view.canvas-lens',
  'triage.next',
  'view.concept-glossary',
  'delivery.contract',
  'diagnostics.rerun',
];

export const groupCommands = (commands: readonly CommandItem[]) =>
  COMMAND_GROUPS.map((group) => ({
    group,
    items: commands.filter((command) => command.category === group.id),
  })).filter((bucket) => bucket.items.length > 0);
