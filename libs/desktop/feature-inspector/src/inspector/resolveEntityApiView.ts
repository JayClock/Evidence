import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import {
  indexApiNetwork,
  type ApiNetwork,
  type ApiNetworkEdge,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api/delivery';
import { compileCelExpression } from '@evidence-poc/evidence-cel';
import {
  resolveCelReference,
  walkCelAst,
} from '@evidence-poc/evidence-cel/ast';
import type { DeliveryField } from '@evidence-poc/evidence-model-core';
import { canonicalStepRef } from '@evidence-poc/evidence-schema';

interface StoryExampleRef {
  readonly storyId: string;
  readonly stepId: string;
}

export interface FlowStepRouteContext extends StoryExampleRef {
  readonly causeRefs: readonly string[];
  readonly precedingSteps: readonly StoryExampleRef[];
  readonly entityRef: string;
  readonly routeId: string | null;
  readonly expectedStatus: number;
  readonly domainSeedEntityRefs: readonly string[];
}

export interface IoFieldChip {
  readonly name: string;
  readonly label: string;
  readonly required: boolean;
  readonly sampleValue: unknown;
}

export interface IoProcessLine {
  readonly field: IoFieldChip;
  readonly kind: 'derived' | 'stamped' | 'generated';
  readonly expression?: string;
}

interface IoPathParamChip {
  readonly name: string;
  readonly entityRef: string;
  readonly entityLabel: string;
  readonly sampleValue: unknown;
}

interface IoTransitionLine {
  readonly ruleId: string;
  readonly requestLabel: string;
  readonly expression: string;
  readonly nextState: 'completed' | 'breached';
}

export interface PreReadItem {
  readonly route: DeliveryCandidateRoute;
  readonly entryPoints: readonly string[];
  readonly consumedOutputs: readonly IoFieldChip[];
  readonly sampleJson: unknown;
}

export type RouteAffordance = ApiNetworkEdge & { readonly href: string };

export interface PostReadItem {
  readonly route: DeliveryCandidateRoute;
  readonly outputSummary: readonly IoFieldChip[];
  readonly affordances: readonly RouteAffordance[];
  readonly sampleJson: unknown;
}

export type EntityApiView =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'static';
      readonly primary: DeliveryCandidateRoute;
      readonly secondaryWrites: readonly DeliveryCandidateRoute[];
      readonly secondaryReads: readonly DeliveryCandidateRoute[];
    }
  | {
      readonly kind: 'flow_chain';
      readonly preReads: readonly PreReadItem[];
      readonly preHandoff: {
        readonly rel: string;
        readonly halText: string;
        readonly halFormsText: string;
        readonly gateRoles: readonly string[];
      } | null;
      readonly write: {
        readonly route: DeliveryCandidateRoute;
        readonly isActiveStep: boolean;
        readonly expectedStatus: number;
        readonly isAsyncAccepted: boolean;
        readonly pathInputs: readonly IoPathParamChip[];
        readonly inputs: readonly IoFieldChip[];
        readonly process: readonly IoProcessLine[];
        readonly transitions: readonly IoTransitionLine[];
        readonly outputs: readonly IoFieldChip[];
        readonly requestExample?: Record<string, unknown>;
        readonly responseExample?: unknown;
        readonly exampleStatus?: number;
      };
      readonly postHandoff: string | null;
      readonly postReads: readonly PostReadItem[];
      readonly extraWrites: readonly DeliveryCandidateRoute[];
      readonly extraReads: readonly DeliveryCandidateRoute[];
    };

const fieldChip = (field: DeliveryField, body: unknown): IoFieldChip => ({
  name: field.name,
  label: field.label,
  required: field.required,
  sampleValue:
    body && typeof body === 'object' && Object.hasOwn(body, field.name)
      ? (body as Record<string, unknown>)[field.name]
      : undefined,
});

/** Resolve references through the projected rules' CEL bindings and lexical scopes. */
function upstreamFields(route: DeliveryCandidateRoute) {
  const fieldsByEntity = new Map<string, Map<string, string>>();
  const rules = new Map(route.rules.map((rule) => [rule.id, rule]));
  for (const { ruleRef, ruleExpression } of route.derived) {
    const rule = ruleRef === undefined ? undefined : rules.get(ruleRef);
    if (!rule || !ruleExpression) continue;
    try {
      walkCelAst(
        compileCelExpression(ruleExpression).expr.ast,
        (node, scope) => {
          const reference = resolveCelReference(node, scope);
          const member = reference?.members[0];
          if (!reference || !member) return;
          const binding = rule.bindings[reference.root];
          if (
            !binding ||
            !('ref' in binding) ||
            binding.ref === route.entityRef
          )
            return;
          const fields =
            fieldsByEntity.get(binding.ref) ?? new Map<string, string>();
          if (!fields.has(member.name))
            fields.set(member.name, `${reference.root}.${member.name}`);
          fieldsByEntity.set(binding.ref, fields);
        },
      );
    } catch {
      // A draft with invalid CEL can still display its contract and samples.
    }
  }
  return fieldsByEntity;
}

const linkHref = (rel: string) => `_links[${JSON.stringify(rel)}].href`;
// The projection uses the same action key for the relation suffix and template.
const templatePath = (rel: string) =>
  `_templates[${JSON.stringify(rel.replace(/^ev:/, ''))}]`;

const matchesStep = (example: StoryExampleRef, step: StoryExampleRef) =>
  example.storyId === step.storyId && example.stepId === step.stepId;

const matchesCause = (
  { storyId, stepId }: StoryExampleRef,
  step: FlowStepRouteContext,
) => step.causeRefs.includes(canonicalStepRef(storyId, stepId));

const openRequestState = {
  name: 'requestState',
  label: '履约请求状态',
  required: false,
  sampleValue: 'open',
} satisfies IoFieldChip;

const withOpenRequestState = (body: unknown) =>
  body && typeof body === 'object'
    ? { ...body, requestState: openRequestState.sampleValue }
    : body;

function readExample(
  route: DeliveryCandidateRoute,
  step: FlowStepRouteContext,
) {
  const successful = route.examples.filter(
    ({ expectedStatus }) => expectedStatus >= 200 && expectedStatus < 300,
  );
  const exact = successful.find((example) => matchesStep(example, step));
  if (exact) return exact;
  const cause = successful.findLast((example) => matchesCause(example, step));
  if (cause) return cause;
  for (const prior of step.precedingSteps.toReversed()) {
    const example = successful.find((candidate) =>
      matchesStep(candidate, prior),
    );
    if (example) return example;
  }
  return successful.findLast(({ storyId }) => storyId === step.storyId);
}

export function resolveEntityApiView({
  entityRef,
  routes,
  network,
  hypermediaFormat,
  flowStepRoute,
}: {
  entityRef: string;
  routes: readonly DeliveryCandidateRoute[];
  network: ApiNetwork;
  hypermediaFormat: HypermediaFormat;
  flowStepRoute: FlowStepRouteContext | null;
}): EntityApiView {
  const entityRoutes = routes.filter((route) => route.entityRef === entityRef);
  const writes = entityRoutes.filter((route) => route.method === 'POST');
  const reads = entityRoutes.filter((route) => route.method === 'GET');
  const primary = writes[0] ?? reads[0];
  if (!primary) return { kind: 'none' };
  const writeRoute =
    writes.find(({ id }) => id === flowStepRoute?.routeId) ?? writes[0];
  if (flowStepRoute?.entityRef !== entityRef || !writeRoute)
    return {
      kind: 'static',
      primary,
      secondaryWrites: writes.filter((route) => route !== primary),
      secondaryReads: reads.filter((route) => route !== primary),
    };

  const { incoming, outgoing, nodes } = indexApiNetwork(network);
  const byId = new Map(routes.map((route) => [route.id, route]));
  const details = new Map(
    routes
      .filter(
        ({ method, path, itemPath, responseShape }) =>
          method === 'GET' && path === itemPath && responseShape === 'item',
      )
      .map((route) => [route.entityRef, route]),
  );
  const labelOf = (ref: string) =>
    details.get(ref)?.entityLabel ??
    routes.find(({ entityRef }) => entityRef === ref)?.entityLabel ??
    ref;
  const readById = (id: string) => {
    const route = byId.get(id);
    return route?.method === 'GET' ? route : undefined;
  };
  const detailOf = (route: DeliveryCandidateRoute) => {
    for (const edge of outgoing.get(route.id) ?? []) {
      if (edge.rel !== 'self') continue;
      const target = readById(edge.targetId);
      if (target) return target;
    }
    return details.get(route.entityRef);
  };

  const upstream = new Map<
    string,
    { route: DeliveryCandidateRoute; relations: Set<string> }
  >();
  const addRead = (route: DeliveryCandidateRoute, rel?: string) => {
    const item = upstream.get(route.id) ?? {
      route,
      relations: new Set<string>(),
    };
    if (rel !== undefined) item.relations.add(rel);
    upstream.set(route.id, item);
  };
  let entryRel: string | undefined;
  for (const edge of incoming.get(writeRoute.id) ?? []) {
    if (!edge.affordance) continue;
    const route = readById(edge.sourceId);
    if (route?.responseShape === 'item') {
      addRead(route, edge.rel);
      entryRel ??= edge.rel;
    }
  }
  const fieldsByEntity = upstreamFields(writeRoute);
  const pathEntityRefs = new Set(Object.values(writeRoute.parameterEntityRefs));
  // Seed facts carry their canonical story refs in the projected GET examples.
  for (const seedRef of flowStepRoute.domainSeedEntityRefs) {
    const route = details.get(seedRef);
    if (
      route &&
      seedRef !== entityRef &&
      (pathEntityRefs.has(seedRef) ||
        fieldsByEntity.has(seedRef) ||
        route.examples.some((example) => matchesCause(example, flowStepRoute)))
    )
      addRead(route);
  }
  const preReads = [...upstream.values()].map(({ route, relations }) => {
    const sampleJson = (readExample(route, flowStepRoute) ?? route.examples[0])
      ?.responseBody;
    const fields = fieldsByEntity.get(route.entityRef);
    return {
      route,
      entryPoints: [...relations].map(
        hypermediaFormat === 'hal' ? linkHref : templatePath,
      ),
      consumedOutputs: route.outputFields.flatMap((field) => {
        const name = fields?.get(field.name);
        return name === undefined
          ? []
          : [{ ...fieldChip(field, sampleJson), name }];
      }),
      sampleJson,
    };
  });
  const preHandoff =
    entryRel === undefined
      ? null
      : {
          rel: entryRel,
          halText: `↳ ${linkHref(entryRel)}`,
          halFormsText: `↳ ${templatePath(entryRel)}（含 target + ${writeRoute.fields.filter((field) => field.required).length} 项必填声明）`,
          gateRoles: writeRoute.allowedRoleLabels,
        };

  const { expectedStatus } = flowStepRoute;
  const example =
    writeRoute.examples.find((candidate) =>
      matchesStep(candidate, flowStepRoute),
    ) ??
    writeRoute.examples.find(
      (candidate) => candidate.storyId === flowStepRoute.storyId,
    ) ??
    writeRoute.examples[0];
  const requestExample = example?.requestBody;
  const isAsyncAccepted = expectedStatus === 202;
  const successful = expectedStatus >= 200 && expectedStatus < 300;
  const opensRequest =
    successful &&
    (writeRoute.purpose === 'request' || writeRoute.purpose === 'compensate');
  const responseExample =
    opensRequest &&
    example &&
    example.expectedStatus >= 200 &&
    example.expectedStatus < 300
      ? withOpenRequestState(example.responseBody)
      : example?.responseBody;
  const outputChips = (fields: readonly DeliveryField[], body: unknown) => [
    ...fields.map((field) => fieldChip(field, body)),
    ...(opensRequest ? [openRequestState] : []),
  ];
  const pathInputs = [...writeRoute.path.matchAll(/\{([^{}]+)\}/gu)].flatMap(
    ([, name]) => {
      if (name === undefined) return [];
      const ref = writeRoute.parameterEntityRefs[name];
      if (ref === undefined) return [];
      const detail = details.get(ref);
      return [
        {
          name,
          entityRef: ref,
          entityLabel: labelOf(ref),
          sampleValue: detail
            ? readExample(detail, flowStepRoute)?.value.id
            : undefined,
        },
      ];
    },
  );
  const requestRefs =
    writeRoute.requestRefs ??
    (writeRoute.requestRef ? [writeRoute.requestRef] : []);
  const transitions =
    successful && writeRoute.purpose === 'confirm'
      ? writeRoute.rules.flatMap<IoTransitionLine>(
          ({ id, kind, trigger, expression }) =>
            (kind === 'completion' || kind === 'breach') &&
            trigger?.event === 'on_emit' &&
            trigger.subjectRef === writeRoute.entityRef &&
            trigger.requestRef !== undefined &&
            requestRefs.includes(trigger.requestRef)
              ? [
                  {
                    ruleId: id,
                    requestLabel: labelOf(trigger.requestRef),
                    expression,
                    nextState: kind === 'breach' ? 'breached' : 'completed',
                  },
                ]
              : [],
        )
      : [];
  const canonical = successful ? detailOf(writeRoute) : undefined;
  const detailBody =
    canonical &&
    (readExample(canonical, flowStepRoute) ?? canonical.examples[0])
      ?.responseBody;
  const detailSample = opensRequest
    ? withOpenRequestState(detailBody)
    : detailBody;
  const postReads = canonical
    ? [
        {
          route: canonical,
          outputSummary: outputChips(canonical.outputFields, detailSample),
          affordances: (outgoing.get(canonical.id) ?? []).flatMap((edge) => {
            const href = nodes.get(edge.targetId)?.path;
            return edge.rel !== 'self' && href ? [{ ...edge, href }] : [];
          }),
          sampleJson: detailSample,
        },
      ]
    : [];

  return {
    kind: 'flow_chain',
    preReads,
    preHandoff,
    write: {
      route: writeRoute,
      isActiveStep: writeRoute.id === flowStepRoute.routeId,
      expectedStatus,
      isAsyncAccepted,
      pathInputs,
      inputs: writeRoute.fields.map((field) =>
        fieldChip(field, requestExample),
      ),
      process: [
        ...writeRoute.serviceIds.map((field) => ({
          kind: 'generated' as const,
          field: fieldChip(field, example?.value),
        })),
        ...writeRoute.derived.map((field) => ({
          kind: 'derived' as const,
          field: fieldChip(field, example?.value),
          expression: field.ruleExpression,
        })),
        ...writeRoute.stamped.map((field) => ({
          kind: 'stamped' as const,
          field: fieldChip(field, example?.value),
        })),
      ],
      transitions,
      outputs: successful
        ? outputChips(writeRoute.outputFields, responseExample)
        : [],
      requestExample,
      responseExample,
      exampleStatus: example?.expectedStatus,
    },
    postHandoff: canonical
      ? isAsyncAccepted
        ? '202 响应头 Location + _links.self 指向状态轮询端点'
        : expectedStatus === 201
          ? '响应头 Location + _links.self 指向规范详情端点'
          : '_links.self 指向规范详情端点'
      : null,
    postReads,
    extraWrites: writes.filter((route) => route.id !== writeRoute.id),
    extraReads: reads.filter((route) => route.id !== canonical?.id),
  };
}
