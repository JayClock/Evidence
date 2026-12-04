import {
  timeAttributeOf,
  type EntityAST,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import type { RightInspectorProps } from '../RightInspector';
import { InspectorCard } from './InspectorCard';
import { ClauseCard } from './ClauseCard';
import { ResponsibleRoleField } from './ResponsibleRoleField';

type EntityProps = Pick<RightInspectorProps, 'graph' | 'quickMutate'>;

function ResponsibilityCard({
  graph,
  entity,
  quickMutate,
}: EntityProps & { entity: EvidenceEntityAST }) {
  const party = (id?: string) => (id ? graph.getEntity(id)?.label : undefined);
  const role = party(entity.responsibleRoleRef);
  const contract =
    entity.kind === 'contract'
      ? entity
      : entity.contextRef
        ? graph.rootContractOf(entity.contextRef)
        : undefined;
  const parties =
    contract && contract.roleRefs?.flatMap((id) => party(id) ?? []);
  const requests =
    entity.kind === 'fulfillment_request'
      ? [entity]
      : entity.kind === 'fulfillment_confirmation'
        ? (graph
            .fulfillmentConfirmations()
            .find((c) => c.entity.id === entity.id)?.incomingRequests ?? [])
        : [];
  const deadline = timeAttributeOf(entity, 'deadline');
  const timeWindow =
    deadline?.meaning || deadline?.label || entity.fulfillmentAction;
  if (entity.kind === 'contract' && !parties?.length && !timeWindow)
    return null;
  return (
    <InspectorCard title="权责与时间窗">
      {entity.kind !== 'contract' && (
        <div className="flex items-center justify-between gap-2">
          <span>签署/经办角色</span>
          {quickMutate ? (
            <ResponsibleRoleField
              graph={graph}
              entity={entity}
              quick={quickMutate}
            />
          ) : (
            <span>
              {role ??
                (entity.responsibleRoleRef
                  ? `关联对象缺失 · ${entity.responsibleRoleRef}`
                  : '未绑定')}
            </span>
          )}
        </div>
      )}
      {parties && parties.length > 0 && <p>合同双方：{parties.join('、')}</p>}
      {requests.map((request) => {
        const holder = party(request.responsibleRoleRef);
        const obligor = party(
          graph.fulfillmentPair(request.id)?.obligorRoleRef,
        );
        return (
          (holder || obligor) && (
            <p key={request.id} className="flex flex-wrap gap-x-2">
              {requests.length > 1 && <span>{request.label}</span>}
              {holder && <span>权利方：{holder}</span>}
              {obligor && <span>义务方：{obligor}</span>}
            </p>
          )
        );
      })}
      {timeWindow && (
        <p>
          {deadline ? '履约时限' : '履约承诺'}：{timeWindow}
        </p>
      )}
    </InspectorCard>
  );
}

export function EntityResponsibilities({
  entity,
  graph,
  quickMutate,
}: EntityProps & { entity: EntityAST }) {
  return (
    <>
      {entity.category === 'evidence' && (
        <ResponsibilityCard
          entity={entity}
          graph={graph}
          quickMutate={quickMutate}
        />
      )}
      {entity.sourceSnippet && <ClauseCard snippet={entity.sourceSnippet} />}
      {entity.notes?.trim() && (
        <InspectorCard title="备注">
          <p className="wrap-anywhere whitespace-pre-wrap">{entity.notes}</p>
        </InspectorCard>
      )}
    </>
  );
}
