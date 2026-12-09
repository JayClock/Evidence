import { Badge } from '@evidence/desktop-ui-kit';
import type {
  AppPreferences,
  AppPreferencesSnapshot,
} from '@evidence/desktop-contracts/settings';
import {
  SettingsChoices,
  SettingsSection,
  SettingsToggle,
} from './SettingsFields';

const lenses = [
  {
    value: 'business',
    label: '业务视角（默认）',
    description: '聚焦业务对象、权责履约和故事流。',
  },
  {
    value: 'engineering',
    label: '工程视角',
    description: '保留属性与约束，在画布直接运行 HATEOAS 请求和负向用例。',
  },
] as const;

export function GeneralSettings({
  value,
  updateOverride,
  onChange,
}: {
  value: AppPreferences;
  updateOverride: AppPreferencesSnapshot['autoUpdateDisabledByEnvironment'];
  onChange: (value: AppPreferences) => void;
}) {
  return (
    <>
      <SettingsSection
        title="工作台与通用"
        description="设置画布默认视角和桌面端更新行为。"
        file="preferences.json"
      />
      <SettingsChoices
        title="画布默认视角"
        choices={lenses}
        value={value.canvasLens}
        onChange={(canvasLens) => onChange({ ...value, canvasLens })}
      />
      <div className="divide-y divide-border rounded-lg border border-border">
        <SettingsToggle
          name="autoUpdate"
          label="自动检查并下载桌面端更新"
          checked={value.autoUpdate}
          onChange={(autoUpdate) => onChange({ ...value, autoUpdate })}
          description={
            updateOverride ? (
              <>
                已通过 <code>EVIDENCE_DISABLE_AUTO_UPDATE</code> 强制关闭更新。
              </>
            ) : (
              '重启桌面端后生效。'
            )
          }
        />
        <div className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
          <span className="font-medium">外观主题</span>
          <Badge variant="secondary">浅色</Badge>
        </div>
      </div>
    </>
  );
}
