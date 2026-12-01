import {
  Badge,
  Card,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@evidence-poc/desktop-ui-kit';
import { ChevronDown } from 'lucide-react';
import {
  entityKindLabel,
  timeAttributeOf,
  TERMINAL_REMEDY_LABELS,
  type EntityAST,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import {
  whatIfRulesForStep,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import type { RightInspectorProps } from '../RightInspector';
import { InlineName } from './InlineName';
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
            <span>{role ?? '未绑定'}</span>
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

function FulfillmentFlowCard({
  graph,
  id,
}: {
  graph: DomainGraph;
  id: string;
}) {
  const pair = graph.fulfillmentPair(id);
  const confirmations = pair
    ? [...pair.confirmations, ...pair.confirmationRoles]
        .map((e) => `「${e.label}」`)
        .join('、')
    : '';
  const rules = whatIfRulesForStep(graph, id).filter(
    (rule) => rule.kind === 'breach',
  );
  const outcomes = graph
    .breachOutcomesOf(id)
    .map((branch) =>
      branch.kind === 'compensation_pair'
        ? branch.compensation.request.label
        : `${TERMINAL_REMEDY_LABELS[branch.remedyKind]}（${branch.handoff.label}）`,
    );
  return (
    <Collapsible defaultOpen asChild>
      <Card className="bg-background p-2.5">
        <h3>
          <CollapsibleTrigger className="group flex w-full items-center gap-1 text-left font-semibold">
            <ChevronDown
              aria-hidden="true"
              className="size-3 group-data-[state=closed]:-rotate-90"
            />
            履约流向
          </CollapsibleTrigger>
        </h3>
        <CollapsibleContent className="mt-2 flex flex-col gap-1.5 wrap-anywhere">
          <p className="rounded border border-success-border bg-success-subtle px-2 py-1.5 text-success">
            ✓ 正常完成 →{' '}
            {confirmations ? `收到${confirmations}` : '完成凭证待明确'}
          </p>
          <p className="rounded border border-warning-border bg-warning-subtle px-2 py-1.5 text-warning">
            ⚠ 逾期/违约 →{' '}
            {[...rules.map((rule) => rule.label), ...outcomes].join(' · ') ||
              '处置约定待明确'}
          </p>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

export function BusinessEntityPane({
  entity,
  graph,
  quickMutate,
}: EntityProps & { entity: EntityAST }) {
  const contextRef =
    entity.category === 'context' ? entity.parentContextRef : entity.contextRef;
  const context =
    contextRef &&
    graph
      .contextPath(contextRef)
      .map((c) => c.label)
      .join(' / ');
  return (
    <>
      <Card asChild className="flex flex-col gap-2 bg-background p-2.5">
        <section aria-label="对象摘要">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={entity.category === 'context' ? 'info' : entity.category}
            >
              {entityKindLabel(entity)}
            </Badge>
            <span className="text-muted-foreground">{context}</span>
          </div>
          {quickMutate ? (
            <InlineName
              label="业务名称"
              value={entity.label}
              commit={(text) =>
                quickMutate.renameEntity(entity.id, 'label', text)
              }
            />
          ) : (
            <h3 className="font-semibold">{entity.label}</h3>
          )}
        </section>
      </Card>
      {entity.category === 'evidence' && (
        <ResponsibilityCard
          entity={entity}
          graph={graph}
          quickMutate={quickMutate}
        />
      )}
      {entity.sourceSnippet && <ClauseCard snippet={entity.sourceSnippet} />}
      {entity.kind === 'fulfillment_request' && (
        <FulfillmentFlowCard graph={graph} id={entity.id} />
      )}
      {!!entity.attributes?.length && (
        <InspectorCard title="关键业务要素">
          <dl className="flex flex-col gap-1">
            {entity.attributes.map((field) => (
              <div
                key={field.name}
                className="flex items-baseline justify-between gap-2 rounded bg-background px-2 py-1.5"
              >
                <dt className="font-medium">{field.label}</dt>
                <dd className="text-right text-secondary-foreground">
                  {field.meaning ||
                    (field.derivedByRuleRef ? '按约定自动计算' : '办理时填写')}
                </dd>
              </div>
            ))}
          </dl>
        </InspectorCard>
      )}
    </>
  );
}
