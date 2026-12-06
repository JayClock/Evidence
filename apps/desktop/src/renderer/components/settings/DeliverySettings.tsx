import { TriangleAlert } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@evidence-poc/desktop-ui-kit';
import type { WorkspaceSettingsConfig } from '@evidence-poc/desktop-contracts/settings';
import {
  SettingsChoices,
  SettingsSection,
  SettingsToggle,
} from './SettingsFields';

type Delivery = WorkspaceSettingsConfig['delivery'];
const formats = [
  {
    value: 'hal',
    label: 'HAL（默认）',
    detail: 'application/hal+json',
    description: '通过 _links 描述资源跳转与下一步操作。',
  },
  {
    value: 'hal-forms',
    label: 'HAL-FORMS',
    detail: 'application/prs.hal-forms+json',
    description: '通过 _templates 描述命令表单与字段元数据。',
  },
] as const;

export function DeliverySettings({
  value,
  savedFormat,
  onChange,
}: {
  value: Delivery;
  savedFormat: Delivery['hypermediaFormat'];
  onChange: (next: Delivery) => void;
}) {
  const command = `evidence export --verify --hypermedia ${value.hypermediaFormat}${value.bruno ? '' : ' --no-bruno'}${value.githubWorkflows ? '' : ' --no-github'}`;
  return (
    <>
      <SettingsSection
        title="交付产物与协议"
        description="为 OpenAPI 契约、验收断言和接口预览选择超媒体格式。"
        file=".evidence/config.json"
      />
      <SettingsChoices
        title="超媒体格式"
        value={value.hypermediaFormat}
        choices={formats}
        onChange={(hypermediaFormat) =>
          onChange({ ...value, hypermediaFormat })
        }
      />
      {value.hypermediaFormat !== savedFormat && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>破坏性媒体类型变更（Breaking Change）</AlertTitle>
          <AlertDescription>
            保存后会按所选格式重新同步发布契约、验收套件和已启用的工作流。
          </AlertDescription>
        </Alert>
      )}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          自动同步的交付产物
        </legend>
        <div className="rounded-lg border border-border">
          <SettingsToggle
            name="bruno"
            label="生成 Bruno 接口调试集合"
            checked={value.bruno}
            onChange={(bruno) => onChange({ ...value, bruno })}
            description={
              <>
                输出 <code>.evidence/acceptance/bruno.json</code> 与{' '}
                <code>*.bru</code>。关闭后保留现有文件，可手动移除。
              </>
            }
          />
          <SettingsToggle
            name="githubWorkflows"
            label="托管 GitHub Actions 工作流"
            checked={value.githubWorkflows}
            onChange={(githubWorkflows) =>
              onChange({ ...value, githubWorkflows })
            }
            description={
              <>
                输出 <code>.github/workflows/evidence-*.yml</code>
                。关闭后已提交的工作流仍会在 GitHub 运行，可手动移除。
              </>
            }
          />
        </div>
      </fieldset>
      <div className="flex flex-col gap-2">
        <h4 className="text-xs font-semibold">等效 CLI 校验命令</h4>
        <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
          <code>{command}</code>
        </pre>
      </div>
    </>
  );
}
