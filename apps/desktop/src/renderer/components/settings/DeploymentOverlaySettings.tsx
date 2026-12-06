import { useId } from 'react';
import { Plus, Trash2, TriangleAlert } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Button,
  Input,
  Label,
  Textarea,
  SelectField,
  SelectItem,
} from '@evidence-poc/desktop-ui-kit';
import type { WorkspaceSettingsSnapshot } from '@evidence-poc/desktop-contracts/settings';
import { SettingsSection, SettingsToggle } from './SettingsFields';

type Overlay = NonNullable<WorkspaceSettingsSnapshot['deploymentOverlay']>;
interface UnitDraft {
  key: string;
  id: string;
  label: string;
  includeContexts: string;
  includeRoutes: string;
}
export interface OverlayDraft {
  defaultKey: string;
  units: UnitDraft[];
}

const newUnit = (unit?: Overlay['units'][number]): UnitDraft => ({
  key: crypto.randomUUID(),
  id: unit?.id ?? '',
  label: unit?.label ?? '',
  includeContexts: unit?.includeContexts?.join('\n') ?? '',
  includeRoutes: unit?.includeRoutes?.join('\n') ?? '',
});

export function editOverlay(overlay: Overlay | null): OverlayDraft {
  const units = overlay?.units.map(newUnit) ?? [];
  return {
    units,
    defaultKey: units.find(({ id }) => id === overlay?.defaultUnit)?.key ?? '',
  };
}

export function overlayDocument({ units, defaultKey }: OverlayDraft): Overlay {
  const refs = (input: string) =>
    input
      .split(/[\n,]/u)
      .map((part) => part.trim())
      .filter(Boolean);
  const defaultUnit = units.find(({ key }) => key === defaultKey)?.id.trim();
  return {
    schemaVersion: '1.0',
    ...(defaultUnit && { defaultUnit }),
    units: units.map((unit) => {
      const includeContexts = refs(unit.includeContexts);
      const includeRoutes = refs(unit.includeRoutes);
      return {
        id: unit.id.trim(),
        ...(unit.label.trim() && { label: unit.label.trim() }),
        ...(includeContexts.length > 0 && { includeContexts }),
        ...(includeRoutes.length > 0 && { includeRoutes }),
      };
    }),
  };
}

export function DeploymentOverlaySettings({
  enabled,
  draft,
  error,
  onToggle,
  onChange,
}: {
  enabled: boolean;
  draft: OverlayDraft;
  error?: string;
  onToggle: (enabled: boolean) => void;
  onChange: (next: OverlayDraft) => void;
}) {
  const id = useId();
  return (
    <>
      <SettingsSection
        title="部署单元切分"
        description="将已发布的业务上下文或路由映射到实际部署单元，生成各单元的 OpenAPI 契约及跨单元拓扑。"
        file=".evidence/deployment.overlay.json"
      />
      <div className="rounded-lg border border-border">
        <SettingsToggle
          name="deploymentOverlay"
          label="启用部署单元切分"
          checked={enabled}
          onChange={onToggle}
          description={
            <>
              发布视图输出到{' '}
              <code>.evidence/delivery/release/deployments/</code>。
            </>
          }
        />
      </div>
      {error && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>
            现有部署映射无效，重新填写部署单元后可保存修复。{error}
          </AlertDescription>
        </Alert>
      )}
      {enabled && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex min-w-40 flex-1 flex-col gap-1.5">
              <Label htmlFor={`${id}-default`}>默认归属单元</Label>
              <SelectField
                id={`${id}-default`}
                name="defaultUnit"
                value={draft.defaultKey || 'unassigned'}
                onValueChange={(key) =>
                  onChange({
                    ...draft,
                    defaultKey: key === 'unassigned' ? '' : key,
                  })
                }
              >
                <SelectItem value="unassigned">无默认单元</SelectItem>
                {draft.units.map(({ id, key, label }) => (
                  <SelectItem key={key} value={key}>
                    {label ? `${id} · ${label}` : id || '未命名单元'}
                  </SelectItem>
                ))}
              </SelectField>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                onChange({ ...draft, units: [...draft.units, newUnit()] })
              }
            >
              <Plus aria-hidden="true" /> 新增部署单元
            </Button>
          </div>
          <p id={`${id}-refs`} className="text-xs text-muted-foreground">
            使用上下文 ID 或路由 ID，每行一项。路由映射优先于上下文映射。
          </p>
          {draft.units.map((unit, index) => {
            const fieldId = `${id}-${unit.key}`;
            const field = (
              name: Exclude<keyof UnitDraft, 'key'>,
              value: string,
            ) =>
              onChange({
                ...draft,
                units: draft.units.map((entry) =>
                  entry.key === unit.key ? { ...entry, [name]: value } : entry,
                ),
              });
            return (
              <fieldset
                key={unit.key}
                className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2"
              >
                <legend className="px-1 text-xs font-semibold">
                  {unit.id || `部署单元 ${index + 1}`}
                </legend>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-id`}>单元 ID</Label>
                  <Input
                    id={`${fieldId}-id`}
                    name="unitId"
                    required
                    maxLength={255}
                    value={unit.id}
                    spellCheck={false}
                    onChange={(event) => field('id', event.target.value)}
                    placeholder="core-service"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-label`}>名称（可选）</Label>
                  <Input
                    id={`${fieldId}-label`}
                    name="unitLabel"
                    value={unit.label}
                    onChange={(event) => field('label', event.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-contexts`}>包含的上下文</Label>
                  <Textarea
                    id={`${fieldId}-contexts`}
                    name="includeContexts"
                    rows={2}
                    spellCheck={false}
                    aria-describedby={`${id}-refs`}
                    value={unit.includeContexts}
                    onChange={(event) =>
                      field('includeContexts', event.target.value)
                    }
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${fieldId}-routes`}>包含的路由</Label>
                  <Textarea
                    id={`${fieldId}-routes`}
                    name="includeRoutes"
                    rows={2}
                    spellCheck={false}
                    aria-describedby={`${id}-refs`}
                    value={unit.includeRoutes}
                    onChange={(event) =>
                      field('includeRoutes', event.target.value)
                    }
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="justify-self-start"
                  aria-label={`移除部署单元 ${unit.id || index + 1}`}
                  onClick={() =>
                    onChange({
                      defaultKey:
                        draft.defaultKey === unit.key ? '' : draft.defaultKey,
                      units: draft.units.filter(({ key }) => key !== unit.key),
                    })
                  }
                >
                  <Trash2 aria-hidden="true" /> 移除单元
                </Button>
              </fieldset>
            );
          })}
        </>
      )}
    </>
  );
}
