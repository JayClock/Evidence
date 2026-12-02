import { useId, useState } from 'react';
import {
  Button,
  Input,
  Label,
  SelectField,
  SelectItem,
} from '@evidence-poc/desktop-ui-kit';
import {
  AI_ENDPOINT_APIS,
  type CustomProviderEndpoint,
} from '@evidence-poc/desktop-contracts/aiConfig';

export const CustomEndpointFields = ({
  draft,
  disabled,
  onChange,
  onSave,
  onTest,
  onCancel,
  apiKey,
  onKeyChange,
}: {
  draft: CustomProviderEndpoint;
  disabled: boolean;
  apiKey: string;
  onKeyChange: (key: string) => void;
  onChange: (draft: CustomProviderEndpoint) => void;
  onSave: () => void;
  onTest: () => void;
  onCancel: () => void;
}) => {
  const id = useId();
  const [lockedId] = useState(draft.id);
  const [modelIds, setModelIds] = useState(draft.modelIds.join(', '));
  const canSubmit =
    draft.id.trim() &&
    draft.name.trim() &&
    draft.baseURL.trim() &&
    draft.modelIds.length > 0;
  return (
    <fieldset
      disabled={disabled}
      className="flex flex-col gap-3 rounded-md border border-border p-3"
    >
      <legend className="px-1 text-sm font-medium">自定义端点</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-id`}>提供商 ID</Label>
          <Input
            id={`${id}-id`}
            readOnly={Boolean(lockedId)}
            value={draft.id}
            placeholder="local-ollama"
            onChange={(event) => onChange({ ...draft, id: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-name`}>显示名称</Label>
          <Input
            id={`${id}-name`}
            value={draft.name}
            placeholder="Ollama"
            onChange={(event) =>
              onChange({ ...draft, name: event.target.value })
            }
          />
        </div>
      </div>
      <Label htmlFor={`${id}-url`}>API 端点 URL</Label>
      <Input
        id={`${id}-url`}
        type="url"
        value={draft.baseURL}
        placeholder="http://127.0.0.1:11434/v1"
        onChange={(event) =>
          onChange({ ...draft, baseURL: event.target.value })
        }
      />
      <Label htmlFor={`${id}-format`}>API 格式</Label>
      <SelectField
        id={`${id}-format`}
        disabled={disabled}
        value={draft.api}
        onValueChange={(value) => {
          const api = AI_ENDPOINT_APIS.find((api) => api === value);
          if (api) onChange({ ...draft, api });
        }}
      >
        {AI_ENDPOINT_APIS.map((api) => (
          <SelectItem key={api} value={api}>
            {api}
          </SelectItem>
        ))}
      </SelectField>
      <Label htmlFor={`${id}-ids`}>模型 ID（逗号分隔）</Label>
      <Input
        id={`${id}-ids`}
        value={modelIds}
        onChange={(event) => {
          setModelIds(event.target.value);
          onChange({
            ...draft,
            modelIds: event.target.value
              .split(/[,，]/)
              .map((id) => id.trim())
              .filter(Boolean),
          });
        }}
      />
      <Label htmlFor={`${id}-key`}>端点 API Key（可选）</Label>
      <Input
        id={`${id}-key`}
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={apiKey}
        placeholder="留空保留已保存的密钥"
        onChange={(event) => onKeyChange(event.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          取消编辑
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canSubmit}
          onClick={onTest}
        >
          测试第一个模型
        </Button>
        <Button type="button" size="sm" disabled={!canSubmit} onClick={onSave}>
          保存端点
        </Button>
      </div>
    </fieldset>
  );
};
