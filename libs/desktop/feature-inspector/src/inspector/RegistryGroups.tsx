import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import type { EntityAST } from '@evidence-poc/evidence-schema';
import {
  getInspectorGroups,
  type InspectorPropertyDefinition,
} from './registry';
import { ResponsibleRoleField } from './ResponsibleRoleField';
import { InspectorCard } from './InspectorCard';

export function RegistryGroups({
  graph,
  entity,
  quickMutate,
}: {
  graph: DomainGraph;
  entity: EntityAST;
  quickMutate?: CanvasQuickMutatorActions;
}) {
  return getInspectorGroups(entity.category).map((group) => {
    const properties = group.properties.filter(
      (p) =>
        p.editor !== 'readonly-id' &&
        p.editor !== 'attribute-table' &&
        p.field !== 'label' &&
        p.field !== 'name' &&
        p.field !== 'key',
    );
    if (!properties.length) return null;
    return (
      <InspectorCard key={group.id} title={group.label}>
        <dl className="flex flex-col gap-2">
          {properties.map((property) => (
            <PropertyRow
              key={property.field}
              graph={graph}
              entity={entity}
              property={property}
              quickMutate={quickMutate}
            />
          ))}
        </dl>
      </InspectorCard>
    );
  });
}
const fieldValue = (entity: EntityAST, field: string): unknown =>
  (entity as unknown as Record<string, unknown>)[field];

const ReferenceValue = ({ graph, id }: { graph: DomainGraph; id: string }) => {
  const target = graph.getEntity(id);
  return (
    <span>
      {target ? <>{target.label} · </> : <span>关联对象缺失 · </span>}
      <code>{id}</code>
    </span>
  );
};

const PropertyRow = ({
  graph,
  entity,
  property,
  quickMutate,
}: {
  quickMutate?: CanvasQuickMutatorActions;
  graph: DomainGraph;
  entity: EntityAST;
  property: InspectorPropertyDefinition;
}) => {
  const value = fieldValue(entity, property.field);
  let content: React.ReactNode = '未声明';

  switch (property.editor) {
    case 'text':
      if (typeof value === 'string' && value.trim() !== '') content = value;
      break;
    case 'select':
      if (typeof value === 'string') {
        content =
          property.options?.find((option) => option.value === value)?.label ??
          value;
      }
      break;
    case 'boolean':
      if (typeof value === 'boolean') content = value ? '是' : '否';
      break;
    case 'reference-picker':
      if (typeof value === 'string' && value !== '')
        content = <ReferenceValue graph={graph} id={value} />;
      break;
    case 'reference-list': {
      const ids = Array.isArray(value)
        ? value.filter((id): id is string => typeof id === 'string')
        : [];
      if (ids.length > 0) {
        content = (
          <ul className="list-disc pl-4">
            {ids.map((id) => (
              <li key={id}>
                <ReferenceValue graph={graph} id={id} />
              </li>
            ))}
          </ul>
        );
      }
      break;
    }
    default:
      return null;
  }

  if (
    quickMutate &&
    property.field === 'responsibleRoleRef' &&
    entity.category === 'evidence' &&
    entity.kind !== 'contract'
  ) {
    content = (
      <ResponsibleRoleField graph={graph} entity={entity} quick={quickMutate} />
    );
  }
  return (
    <div>
      <dt className="text-[10px] text-secondary-foreground">
        {property.label}
      </dt>
      <dd className="wrap-anywhere whitespace-pre-wrap text-secondary-foreground">
        {content}
      </dd>
      {property.helper === undefined ? null : (
        <dd className="mt-0.5 text-[9px] leading-snug text-muted-foreground">
          {property.helper}
        </dd>
      )}
    </div>
  );
};
