import { isRoleEntity } from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import { formatBusinessQuantity } from '../trace/businessQuantity.js';
import type { FlowStepTrace } from '../trace/types.js';
import { businessDate } from './storyDocument.js';
import type { StepSupportingContext } from './storyNarrationContext.js';
import type { DomainActivity, StoryScene } from './types.js';

const documentTitle = (label: string) => `《${label}》`;
const list = (items: Iterable<string>) => [...new Set(items)].join('、');

/** Keep the business result of an operation, never its internal implementation role. */
function capabilityResults(step: FlowStepTrace, graph?: DomainGraph) {
  return (graph?.attributesOf(step.entityId) ?? []).flatMap((field) => {
    if (
      field.source?.kind !== 'capability-output' ||
      !/\p{Script=Han}/u.test(field.label)
    )
      return [];
    const raw = step.values[field.name];
    const value =
      raw === true
        ? '是'
        : raw === false
          ? '否'
          : (formatBusinessQuantity(field, raw) ??
            (typeof raw === 'string' ? raw : undefined));
    if (
      !value ||
      /^(?:[\da-f]{32}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/iu.test(
        value,
      ) ||
      value.includes('#')
    )
      return [];
    const label = value.endsWith('元')
      ? field.label.replace(/（分）$/u, '')
      : field.label;
    return [`${label}为${businessDate(value) ?? value}`];
  });
}

export function buildBaselineNarration(
  step: FlowStepTrace,
  {
    preceding,
    timing,
    activity,
    supportingContext,
    playedRoleRequests,
    graph,
  }: {
    preceding: readonly FlowStepTrace[];
    timing: StoryScene['timing'];
    activity: DomainActivity;
    supportingContext?: StepSupportingContext;
    playedRoleRequests: ReadonlyMap<string, readonly string[]>;
    graph?: DomainGraph;
  },
): string {
  const priorIds = new Set(preceding.map(({ entityId }) => entityId));
  const precedingTitles = list(
    preceding.map(({ entityLabel }) => documentTitle(entityLabel)),
  );
  const collaborations = supportingContext?.thirdPartyCollaborations ?? [];
  const support = list(
    (supportingContext?.supportingEvidences ?? []).map(
      ({ entity, sources }) => {
        const issuers = list([
          ...sources.map(({ entity }) => entity.label),
          ...collaborations
            .filter(({ evidence }) => evidence.id === entity.id)
            .map(({ entity }) => entity.label),
        ]);
        return `${issuers ? `${issuers}出具的` : ''}${documentTitle(entity.label)}`;
      },
    ),
  );
  const background = [
    precedingTitles && `以${precedingTitles}为依据`,
    support && `以${support}为佐证`,
  ]
    .filter(Boolean)
    .join('，并');

  const roleLabel = (ref?: string) => {
    const role = ref && graph?.getEntity(ref);
    return role && isRoleEntity(role) && role.kind !== 'domain'
      ? role.label
      : undefined;
  };
  const recipient =
    activity.recipient?.instanceName ?? roleLabel(activity.recipient?.roleId);
  const actor =
    activity.actor.instanceName ?? roleLabel(activity.actor.roleId) ?? '经办方';
  const isRequest = activity.workObject.entityKind === 'fulfillment_request';
  const roleBasis = (supportingContext?.referencedEvidenceRoles ?? []).map(
    ({ entity, providers }) => {
      const title = documentTitle(entity.label);
      const channels = list(
        providers
          .filter(({ entity }) => entity.category === 'role')
          .map(({ entity }) => entity.label),
      );
      // A modeled provider is not an observed document unless this step actually depends on it.
      const receipts = list(
        providers
          .filter(
            ({ entity }) =>
              entity.category === 'evidence' && priorIds.has(entity.id),
          )
          .map(({ entity }) => documentTitle(entity.label)),
      );
      if (receipts) return `以${receipts}作为${title}`;
      if (isRequest || !channels)
        return `以${channels ? `${channels}提供的` : ''}${title}为凭`;
      return `通过${channels}取得${title}`;
    },
  );
  const assistance = collaborations.flatMap(
    ({ entity, evidence, operations, callback }) => {
      if (evidence.id !== step.entityId || entity.id === activity.actor.roleId)
        return [];
      const actions = list(operations.map(({ label }) => label));
      if (callback) return [`收到${entity.label}回传的结果后`];
      return [
        actions
          ? `借助${entity.label}提供的${actions}服务`
          : `借助${entity.label}提供的服务`,
      ];
    },
  );
  const leadIn = [...roleBasis, ...assistance]
    .map((clause) => `${clause}，`)
    .join('');
  const callback = collaborations.some(
    ({ entity, evidence, callback }) =>
      callback &&
      entity.id === activity.actor.roleId &&
      evidence.id === step.entityId,
  );
  const results = capabilityResults(step, graph);
  const playedAs = list(
    (supportingContext?.playedEvidenceRoles ?? []).map(({ id, label }) => {
      const requests = list(
        (playedRoleRequests.get(id) ?? []).map(documentTitle),
      );
      return `${requests ? `${requests}的` : ''}${documentTitle(label)}`;
    }),
  );
  const action = `${recipient ? `向${recipient}` : ''}${callback ? '回传结果并' : ''}${activity.actionPhrase}`;
  return [
    background && `这一步${background}。`,
    `${timing.displayDate}，${actor}${leadIn}${action}${results.length ? `，载明${results.join('，')}` : ''}。`,
    playedAs && `这份单据也作为${playedAs}。`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
