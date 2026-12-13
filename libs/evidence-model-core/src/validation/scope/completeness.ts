import {
  createDomainGraph,
  fulfillmentEndpoints,
  type DomainGraph,
} from '../../model/graph.js';
import { breachFlowGaps } from '../breachFlow.js';
import {
  canonicalTimeAttributeName,
  evidenceTimeRolesOf,
  timeAttributeOf,
  type DomainModelDocument,
  type EntityAST,
  entitySignature,
  decisionRequestRef,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
} from '@evidence/schema';

/** Checks that only fail when the model is asked to be complete. */
export const completenessFindings = (
  model: DomainModelDocument,
  discipline?: 'L1_FM_CORE' | 'L2_DELIVERY',
): readonly { entityRef: string; message: string }[] => {
  const issues: { entityRef: string; message: string }[] = [];
  const add = (entityRef: string, detail: string) => {
    issues.push({ entityRef, message: `${entityRef}${detail}` });
  };
  const confirmations = new Set<string>();

  const graph = createDomainGraph(model);

  for (const context of model.entities) {
    if (context.category !== 'context' || context.kind !== 'pre_contract')
      continue;
    const rounds = graph.negotiationRounds(context.id);
    const reachable = new Set<string>();
    for (const { evidence, predecessors } of rounds) {
      if (predecessors.length) {
        if (predecessors.some(({ id }) => reachable.has(id)))
          reachable.add(evidence.id);
        else
          add(
            evidence.id,
            ': negotiation round must be reachable from a channel entry',
          );
      } else if (!context.rootRefs || context.rootRefs.includes(evidence.id)) {
        reachable.add(evidence.id);
        if (
          evidence.subjectMatter !== 'service' &&
          !graph.subjectMattersOf(evidence.id).length
        )
          add(
            evidence.id,
            ': channel entry requires a subject Thing reference or subjectMatter: service',
          );
      }
    }
  }

  for (const entity of model.entities) {
    if (
      entity.category === 'context' &&
      entity.kind !== 'pre_contract' &&
      !entity.rootRefs?.length
    ) {
      add(entity.id, `: ${entity.kind} Context requires a root`);
    }
    if (entity.category === 'evidence') {
      if (entity.contextRef === undefined) {
        add(entity.id, `: ${entity.kind} requires contextRef`);
      }
      if (entity.kind === 'contract') {
        if (entity.roleRefs?.length !== 2) {
          add(entity.id, ': Contract requires two distinct Party Roles');
        }
        const context =
          entity.contextRef === undefined
            ? undefined
            : graph.getEntity(entity.contextRef);
        if (
          context?.category === 'context' &&
          !context.rootRefs?.includes(entity.id)
        ) {
          add(entity.id, ': Contract must be the root of its Context');
        }
      } else if (entity.responsibleRoleRef === undefined) {
        add(entity.id, `: ${entity.kind} requires responsibleRoleRef`);
      }
      for (const role of evidenceTimeRolesOf(entity)) {
        const name = canonicalTimeAttributeName(entity.kind, role);
        if (timeAttributeOf(entity, role)?.name !== name) {
          add(
            entity.id,
            `: ${entity.kind} requires business time role '${role}' on '${name}'`,
          );
        }
      }
    }

    if (discipline === 'L1_FM_CORE') continue;
    for (const attribute of entity.attributes ?? []) {
      if (attribute.valueType === undefined) {
        add(entity.id, `.${attribute.name}: missing valueType`);
      }
      if (attribute.required === undefined) {
        add(entity.id, `.${attribute.name}: missing required`);
      }
    }
  }

  for (const entity of model.entities) {
    if (!isFulfillmentRequest(entity)) {
      continue;
    }

    if (
      entity.kind === 'fulfillment_request' &&
      entity.contextRef !== undefined
    ) {
      const context = graph.getEntity(entity.contextRef);
      const root =
        context?.category === 'context' ? context.rootRefs?.[0] : undefined;
      if (
        root === undefined ||
        !model.relationships.some(
          (edge) =>
            edge.kind === 'references' &&
            edge.sourceRef === entity.id &&
            edge.targetRef === root,
        )
      )
        add(
          entity.id,
          ': Fulfillment Request requires a direct reference to its root Contract',
        );
    }
    const pair = scopedFulfillmentResults(graph, entity.id);

    if (pair.confirmations.length === 0 && pair.roles.length === 0) {
      add(
        entity.id,
        ': must be associated with at least one Fulfillment Confirmation or Evidence Role',
      );
    }

    pair.confirmations.forEach((confirmation) =>
      confirmations.add(confirmation.id),
    );
  }

  for (const entity of model.entities) {
    if (entitySignature(entity) !== 'evidence.fulfillment_confirmation') {
      continue;
    }

    if (!confirmations.has(entity.id)) {
      add(
        entity.id,
        ': must be associated with at least one Fulfillment Request through a references Relationship',
      );
    }
  }

  return issues;
};

export const completenessIssues = (
  model: DomainModelDocument,
): readonly string[] =>
  completenessFindings(model).map(({ message }) => message);

/**
 * Confirmations and proof Roles that close one request.
 *
 * A result counts as associated through a `references` relationship or through
 * the request's explicitly triggered completion and breach rules, which is how the
 * checker decides whether a request can ever be completed.
 */
export const fulfillmentResults = (
  model: DomainModelDocument,
  requestId: string,
): { confirmations: readonly EntityAST[]; roles: readonly EntityAST[] } =>
  scopedFulfillmentResults(createDomainGraph(model), requestId);

const scopedFulfillmentResults = (graph: DomainGraph, requestId: string) => {
  const request = graph.getEntity(requestId);
  if (!isFulfillmentRequest(request)) return { confirmations: [], roles: [] };
  // A directly cited branch receipt also satisfies scope completeness. Only primary
  // references extend its confirmation chain or close a request through a socket.
  const branchReceipts = graph
    .incoming(requestId)
    .filter(
      (edge) =>
        edge.kind === 'references' &&
        (edge.flowKind ?? 'primary') !== 'primary' &&
        isFulfillmentConfirmation(graph.getEntity(edge.sourceRef)),
    )
    .map((edge) => edge.sourceRef);
  const triggerRefs = graph
    .rules()
    .flatMap((rule) =>
      decisionRequestRef(rule) === requestId &&
      rule.trigger?.event === 'on_emit'
        ? [rule.trigger.subjectRef]
        : [],
    );
  const { confirmations, confirmationRoles } = fulfillmentEndpoints(
    graph,
    request,
    [...branchReceipts, ...triggerRefs],
  );
  const byId = (a: EntityAST, b: EntityAST) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  return {
    confirmations: confirmations.sort(byId),
    roles: confirmationRoles.sort(byId),
  };
};

/**
 * What still keeps a scope from being complete once it is consistent.
 *
 * Gaps are reported, not thrown: a single identified obligation direction can be
 * saved and reviewed while the other is still unclear.
 */
export const completenessGaps = (
  model: DomainModelDocument,
  consistentErrors: readonly string[],
  discipline?: 'L1_FM_CORE' | 'L2_DELIVERY',
): string[] => {
  const consistent = new Set(consistentErrors);
  const gaps = completenessFindings(model, discipline)
    .map(({ message }) => message)
    .filter((issue) => !consistent.has(issue));
  const requestContexts = new Set(
    model.entities
      .filter(isFulfillmentRequest)
      .map((request) => request.contextRef),
  );

  for (const entity of model.entities) {
    if (
      entitySignature(entity) === 'context.contract' &&
      !requestContexts.has(entity.id)
    ) {
      gaps.push(
        `${entity.id}: Contract Context requires its primary Fulfillment Request before scope completion`,
      );
    }
  }

  if (discipline !== 'L1_FM_CORE') gaps.push(...breachFlowGaps(model));

  return gaps;
};
