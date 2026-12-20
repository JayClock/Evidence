import { KbdChord, WorkbenchDialog } from '@evidence/desktop-ui-kit';
import { CHORDS } from '../../state/commandRegistry';

const shortcuts = [
  [CHORDS.palette, '搜索命令和业务对象'],
  [CHORDS.canvasLens, '切换业务与工程视角'],
  [CHORDS.sidebar, '切换流程导航'],
  [CHORDS.companion, '切换伴随四色图（也可用 Mod + \\）'],
  [CHORDS.glossary, '打开或关闭概念词典'],
  [CHORDS.delivery, '打开或关闭交付中心'],
  [CHORDS.settings, '打开设置'],
  [CHORDS.flush, '保存模型'],
  [CHORDS.rerunSensors, '重新检查模型'],
  [CHORDS.undo, '撤销模型修改'],
  [CHORDS.redo, '重做模型修改'],
  [CHORDS.ai, '聚焦 AI 输入（也可用 / 或 Mod + Shift + K）'],
  ['← / →', '在故事阅读区前后步进'],
  ['⌘+Enter', '在正向联调抽屉运行至当前步骤'],
  ['Esc', '清空搜索或退出当前区域'],
] as const;

export function WorkbenchShortcutHelp({ onClose }: { onClose: () => void }) {
  return (
    <WorkbenchDialog
      title="工作台快捷键"
      description="Mod 对应 macOS 的 Command 键，或 Windows 与 Linux 的 Ctrl 键。"
      size="md"
      busy={false}
      onClose={onClose}
    >
      <dl className="min-h-0 overflow-y-auto">
        {shortcuts.map(([chord, action]) => (
          <div
            key={chord}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-1.5"
          >
            <dt className="text-xs">{action}</dt>
            <dd>
              <KbdChord chord={chord} />
            </dd>
          </div>
        ))}
      </dl>
    </WorkbenchDialog>
  );
}
