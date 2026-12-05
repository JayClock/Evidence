import type {
  DeliveryCandidateRoute,
  DeliveryHypermediaEdge,
} from '@evidence-poc/desktop-contracts/delivery';
import type { HypermediaFormat } from '@evidence-poc/evidence-api/delivery';
import { compileCelExpression } from '@evidence-poc/evidence-cel';
import {
  resolveCelReference,
  walkCelAst,
} from '@evidence-poc/evidence-cel/ast';
import type { DeliveryField } from '@evidence-poc/evidence-model-core';

export interface FlowStepRouteContext {
  readonly storyId: string;
  readonly stepSequence: number;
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
  readonly kind: 'derived' | 'stamped';
  readonly expression?: string;
}

export interface PreReadItem {
  readonly route: DeliveryCandidateRoute;
  readonly entryPoints: readonly string[];
  readonly consumedOutputs: readonly IoFieldChip[];
  readonly sampleJson: unknown;
}

export type RouteAffordance = Pick<
  DeliveryHypermediaEdge,
  'rel' | 'href' | 'method' | 'toRouteId' | 'breachBranch'
>;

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
        readonly inputs: readonly IoFieldChip[];
        readonly process: readonly IoProcessLine[];
        readonly outputs: readonly IoFieldChip[];
        readonly requestExample?: Record<string, unknown>;
        readonly responseExample?: unknown;
        readonly exampleStatus?: number;
      };
      readonly postHandoff: string | null;
      readonly postReads: readonly PostReadItem[];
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

export function resolveEntityApiView({
  entityRef,
  routes,
  hypermedia,
  hypermediaFormat,
  flowStepRoute,
}: {
  entityRef: string;
  routes: readonly DeliveryCandidateRoute[];
  hypermedia: readonly DeliveryHypermediaEdge[];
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
      secondaryReads: reads.filter((route) => route !== primary),
    };

  const byId = new Map(routes.map((route) => [route.id, route]));
  const readById = (id: string) => {
    const route = byId.get(id);
    return route?.method === 'GET' ? route : undefined;
  };
  const detailOf = (route: DeliveryCandidateRoute) => {
    for (const edge of hypermedia) {
      if (edge.fromRouteId !== route.id || edge.rel !== 'self') continue;
      const target = readById(edge.toRouteId);
      if (target) return target;
    }
    return routes.find(
      (read) =>
        read.entityRef === route.entityRef &&
        read.method === 'GET' &&
        read.responseShape === 'item',
    );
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
  for (const edge of hypermedia) {
    if (edge.toRouteId !== writeRoute.id || edge.fromRouteId === writeRoute.id)
      continue;
    const route = readById(edge.fromRouteId);
    if (route) {
      addRead(route, edge.rel);
      entryRel ??= edge.rel;
    }
  }
  for (const seedRef of flowStepRoute.domainSeedEntityRefs) {
    const route = routes.find(
      (candidate) =>
        candidate.entityRef === seedRef &&
        candidate.method === 'GET' &&
        candidate.path === candidate.itemPath,
    );
    if (route && seedRef !== entityRef) addRead(route);
  }

  const fieldsByEntity = upstreamFields(writeRoute);
  const preReads = [...upstream.values()].map(({ route, relations }) => {
    const sampleJson = route.examples[0]?.responseBody;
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

  const example = writeRoute.examples[0];
  const requestExample = example?.requestBody;
  const responseExample = example?.responseBody;
  const { expectedStatus } = flowStepRoute;
  const isAsyncAccepted = expectedStatus === 202;
  const successful = expectedStatus >= 200 && expectedStatus < 300;
  const canonical = successful ? detailOf(writeRoute) : undefined;
  const postReads = canonical
    ? [
        {
          route: canonical,
          outputSummary: canonical.outputFields.map((field) =>
            fieldChip(field, canonical.examples[0]?.responseBody),
          ),
          affordances: hypermedia.filter(
            (edge) => edge.fromRouteId === canonical.id && edge.rel !== 'self',
          ),
          sampleJson: canonical.examples[0]?.responseBody,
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
      inputs: writeRoute.fields.map((field) =>
        fieldChip(field, requestExample),
      ),
      process: [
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
      outputs: successful
        ? writeRoute.outputFields.map((field) =>
            fieldChip(field, responseExample),
          )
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
    extraReads: reads.filter((route) => route.id !== canonical?.id),
  };
}
