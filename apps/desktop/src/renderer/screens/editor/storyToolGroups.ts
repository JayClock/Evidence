import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Eye,
  FileText,
  GitBranch,
  History,
  ListChecks,
  MessageSquare,
  Package,
  Search,
  Timer,
} from 'lucide-react';
import type { ComponentProps } from 'react';
import type { StoryToolsMenu } from '@evidence/desktop-feature-story';
import { CHORDS } from '../../state/commandRegistry';

const tools = {
  reviewStep: { label: '核对本步', icon: MessageSquare },
  reviewHistory: { label: '审阅记录', icon: History },
  comments: { label: '修改意见', icon: MessageSquare },
  fieldReview: { label: '字段审阅', icon: FileText },
  comparison: { label: '双例同屏对照', icon: ArrowLeftRight },
  lifecycle: { label: '聚合生命周期', icon: Activity },
  whatIf: { label: '假设违约或超时', icon: Timer },
  access: { label: '查阅权限', icon: Eye },
  diagnostics: { label: '交付诊断', icon: ListChecks },
  debug: { label: '链式联调', icon: GitBranch },
  delivery: { label: '交付中心', icon: Package, shortcut: CHORDS.delivery },
  glossary: { label: '概念词典', icon: BookOpen, shortcut: CHORDS.glossary },
  commands: { label: '快速命令', icon: Search, shortcut: CHORDS.palette },
} as const;

type StoryToolId = keyof typeof tools;
type StoryToolGroups = ComponentProps<typeof StoryToolsMenu>['groups'];
type StoryToolAction = StoryToolGroups[number]['actions'][number];

const debugReasons = {
  ready: undefined,
  conflict: '请先处理本地文件冲突。',
  syncing: '交付契约正在同步。',
  error: '交付契约读取失败，请重新检查。',
  unbound: '当前步骤没有可联调的契约。',
} as const;

export function readStoryTools(access: () => void): StoryToolGroups {
  return [
    {
      id: 'understand',
      label: '理解故事',
      actions: [{ id: 'access', ...tools.access, hint: '只读', run: access }],
    },
  ];
}

export function buildStoryToolGroups({
  source,
  hasStep,
  pendingReviewCount,
  commentCount,
  hasReviewableFields,
  activeFieldLabel,
  deliveryProgress,
  chainState,
  actions,
}: {
  source?: 'authored' | 'structural';
  hasStep: boolean;
  pendingReviewCount: number;
  commentCount: number;
  hasReviewableFields: boolean;
  activeFieldLabel?: string;
  deliveryProgress?: string;
  chainState: keyof typeof debugReasons;
  actions: Partial<Record<StoryToolId, () => void>>;
}): StoryToolGroups {
  const tool = (
    id: StoryToolId,
    {
      hint,
      reason,
      unavailable,
    }: {
      hint?: string;
      reason?: string;
      unavailable?: string;
    } = {},
  ): StoryToolAction => {
    const action = actions[id];
    const disabled =
      unavailable ?? (action ? undefined : (reason ?? '当前不可用。'));
    return {
      ...tools[id],
      id,
      hint: disabled ? undefined : hint,
      unavailable: disabled,
      run: () => {
        if (!disabled) action?.();
      },
    };
  };

  return [
    {
      id: 'review',
      label: '核对',
      actions: [
        ...(hasStep && source === 'authored'
          ? [tool('reviewStep', { hint: '当前步骤' })]
          : []),
        tool('reviewHistory', { hint: `${pendingReviewCount} 项待确认` }),
        tool('comments', {
          hint: `${commentCount} 条`,
          reason: '当前故事没有可审阅的意见清单。',
        }),
        tool('fieldReview', {
          hint: hasReviewableFields
            ? (activeFieldLabel ?? '选择字段')
            : undefined,
          unavailable: !hasStep
            ? '请先选择一个步骤。'
            : !hasReviewableFields
              ? '当前步骤没有可审阅的字段。'
              : undefined,
          reason: '当前步骤暂时无法审阅字段。',
        }),
      ],
    },
    {
      id: 'understand',
      label: '理解故事',
      actions: [
        tool('comparison', {
          hint: '按凭证对齐',
          reason:
            source === 'authored'
              ? '当前故事暂时无法对照。'
              : '仅作者故事可对照。',
        }),
        tool('lifecycle', { reason: '当前故事没有可追溯的领域关联。' }),
        tool('whatIf', {
          hint: '推演影响',
          reason: '当前步骤无法推演违约或超时。',
        }),
      ],
    },
    {
      id: 'delivery',
      label: '交付',
      actions: [
        tool('diagnostics', {
          hint: deliveryProgress && '示例 ' + deliveryProgress,
        }),
        tool('debug', {
          hint: '工程视角',
          unavailable: debugReasons[chainState],
        }),
        tool('delivery'),
      ],
    },
    {
      id: 'search',
      label: '查找',
      actions: [tool('glossary'), tool('commands')],
    },
  ];
}
