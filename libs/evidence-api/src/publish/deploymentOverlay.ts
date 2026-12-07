import { readFileSync } from 'node:fs';
import {
  checkWorkspacePath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import {
  createDomainGraph,
  buildRouteAddresses,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isAttributeSourceReference,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { DEPLOYMENT_OVERLAY_SCHEMA_TEXT } from '../schemas/deploymentOverlaySchema.js';
import { compileSchema, type CompiledSchema } from '../schemas/jsonSchema.js';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import type { EvidenceApiSnapshot } from '../types.js';
import { contractSliceOf } from '../projection/modelDelivery.js';
import type { DeliveryLink } from '../projection/topology.js';
import type { DeliveryRoute } from '../projection/routes.js';
import type { DeliveryFile } from './releaseFiles.js';

export interface DeploymentOverlay {
  schemaVersion: '1.0';
  defaultUnit?: string;
  units: readonly {
    id: string;
    label?: string;
    includeContexts?: readonly string[];
    includeRoutes?: readonly string[];
  }[];
}

let validator: CompiledSchema | undefined;
export function parseDeploymentOverlay(data: unknown): DeploymentOverlay {
  validator ??= compileSchema(JSON.parse(DEPLOYMENT_OVERLAY_SCHEMA_TEXT));
  if (!validator.validate(data))
    throw new Error(
      `DEPLOYMENT_OVERLAY_INVALID: ${JSON.stringify(validator.errors())}`,
    );
  return data as DeploymentOverlay;
}

export function readDeploymentOverlay(
  root: string,
  explicitFile?: string,
): DeploymentOverlay | undefined {
  const file = explicitFile ?? workspacePaths(root).deploymentOverlay;
  if (!explicitFile) checkWorkspacePath(root, file, 'file');
  try {
    return parseDeploymentOverlay(JSON.parse(readFileSync(file, 'utf8')));
  } catch (error) {
    if (!explicitFile && (error as NodeJS.ErrnoException).code === 'ENOENT')
      return undefined;
    throw error;
  }
}

/** Omitted settings preserve the legacy optional-file behavior. */
export function readWorkspaceDeploymentOverlay(
  root: string,
  enabled: boolean | undefined,
  explicitFile?: string,
): DeploymentOverlay | undefined {
  if (!explicitFile && enabled === false) return undefined;
  const overlay = readDeploymentOverlay(root, explicitFile);
  if (enabled && !overlay)
    throw new Error(
      'DEPLOYMENT_OVERLAY_MISSING: expected .evidence/deployment.overlay.json',
    );
  return overlay;
}

function partition(
  snapshot: EvidenceApiSnapshot,
  model: DomainModelDocument,
  overlay: DeploymentOverlay,
) {
  const contexts = new Set(
    model.entities.filter((e) => e.category === 'context').map((e) => e.id),
  );
  const routeIds = new Set(buildRouteAddresses(model).map((route) => route.id));
  const units = new Set<string>();
  const routeClaims = new Map<string, string[]>();
  const contextClaims = new Map<string, string[]>();
  function claim(
    ref: string,
    unit: string,
    targets: Set<string>,
    claims: Map<string, string[]>,
  ) {
    if (!targets.has(ref))
      throw new Error(`DEPLOYMENT_TARGET_NOT_FOUND: ${ref} in ${unit}`);
    claims.set(ref, [...(claims.get(ref) ?? []), unit]);
  }
  for (const unit of overlay.units) {
    if (units.has(unit.id) || contexts.has(unit.id))
      throw new Error(
        `DEPLOYMENT_OVERLAY_INVALID: ambiguous unit ID ${unit.id}`,
      );
    units.add(unit.id);
    for (const id of unit.includeContexts ?? [])
      claim(id, unit.id, contexts, contextClaims);
    for (const id of unit.includeRoutes ?? [])
      claim(id, unit.id, routeIds, routeClaims);
  }
  if (overlay.defaultUnit && !units.has(overlay.defaultUnit))
    throw new Error(
      `DEPLOYMENT_TARGET_NOT_FOUND: defaultUnit ${overlay.defaultUnit}`,
    );
  const owners = new Map<string, string>();
  for (const route of snapshot.routes) {
    const claimed =
      routeClaims.get(route.id) ?? contextClaims.get(route.contextRef) ?? [];
    if (claimed.length > 1)
      throw new Error(
        `DEPLOYMENT_ROUTE_CONFLICT: ${route.id} in ${claimed.join(', ')}`,
      );
    const owner = claimed[0] ?? overlay.defaultUnit;
    if (!owner) throw new Error(`DEPLOYMENT_ROUTE_UNASSIGNED: ${route.id}`);
    owners.set(route.id, owner);
  }
  return owners;
}

/** Resolve the model objects behind a context edge before mapping their operations to units. */
type RoutePair = readonly [
  sources: readonly DeliveryRoute[],
  targets: readonly DeliveryRoute[],
];
function endpoints(
  graph: DomainGraph,
  link: DeliveryLink,
  routes: readonly DeliveryRoute[],
): RoutePair[] {
  const from = routes.filter((route) => route.contextRef === link.from);
  const to = routes.filter((route) => route.contextRef === link.to);
  const incoming = graph.incoming(link.viaRef);
  const referencedBy = (route: DeliveryRoute) =>
    route.rules.some((rule) =>
      Object.values(rule.bindings).some(
        (binding) => 'ref' in binding && binding.ref === link.viaRef,
      ),
    );
  const sourceRefs = new Set(
    incoming
      .filter((edge) => edge.kind === 'references')
      .map((edge) => edge.sourceRef),
  );
  if (link.kind === 'signs') {
    const proposals = new Set(
      graph
        .outgoing(link.viaRef)
        .filter((edge) => {
          const entity = graph.getEntity(edge.targetRef);
          return (
            edge.kind === 'references' &&
            entity?.kind === 'proposal' &&
            entity.contextRef === link.from
          );
        })
        .map((edge) => edge.targetRef),
    );
    return [...proposals].flatMap((ref) => {
      const sign = to.find(
        (route) => route.id === `route.sign-from-${ref}.${link.viaRef}`,
      );
      if (!sign) return [];
      const sources = from.filter((route) => route.entityRef === ref);
      return [[sources.length ? sources : from, [sign]] as const];
    });
  }
  if (link.kind === 'capability') {
    const suppliers = new Set(
      incoming
        .filter((edge) => edge.kind === 'plays_role')
        .map((edge) => edge.sourceRef),
    );
    const producing = from.filter((route) => suppliers.has(route.entityRef));
    const writes = producing.filter((route) => route.purpose === 'confirm');
    const consuming = to.filter(
      (route) => sourceRefs.has(route.entityRef) || referencedBy(route),
    );
    return [
      [writes.length ? writes : producing, consuming.length ? consuming : to],
    ];
  }
  for (const entity of graph.entitiesInContext(link.from)) {
    if (
      ('anchorRef' in entity && entity.anchorRef === link.viaRef) ||
      entity.attributes?.some(
        ({ source }) =>
          isAttributeSourceReference(source) &&
          source.entityRef === link.viaRef,
      )
    )
      sourceRefs.add(entity.id);
  }
  const consumers = from.filter(
    (route) => sourceRefs.has(route.entityRef) || referencedBy(route),
  );
  const resource = to.filter((route) => route.entityRef === link.viaRef);
  const detail = resource.filter(
    (route) => route.id === `route.read.${link.viaRef}`,
  );
  return [
    [consumers.length ? consumers : from, detail.length ? detail : resource],
  ];
}

/** Resolve route ownership once for both release views and acceptance hand-offs. */
export function projectDeployment(
  snapshot: EvidenceApiSnapshot,
  model: DomainModelDocument,
  overlay: DeploymentOverlay,
) {
  const owners = partition(snapshot, model, parseDeploymentOverlay(overlay));
  const graph = createDomainGraph(model);
  const units = overlay.units.map(({ id, label }) => ({
    id,
    ...(label && { label }),
    routes: snapshot.routes
      .filter((route) => owners.get(route.id) === id)
      .map((route) => route.id),
  }));
  const links = snapshot.links.flatMap((link) => {
    const unitsOf = (routes: readonly DeliveryRoute[]) =>
      new Set(routes.map((route) => owners.get(route.id)!));
    const crossings = new Map<string, Set<string>>();
    for (const [sources, targets] of endpoints(graph, link, snapshot.routes)) {
      for (const from of unitsOf(sources)) {
        const destinations = crossings.get(from) ?? new Set<string>();
        for (const to of unitsOf(targets))
          if (from !== to) destinations.add(to);
        crossings.set(from, destinations);
      }
    }
    return [...crossings].flatMap(([from, destinations]) =>
      [...destinations].map((to) => ({
        contextLinkId: link.id,
        from,
        to,
        kind: link.kind,
        mode: link.mode,
        viaRef: link.viaRef,
      })),
    );
  });
  return {
    schemaVersion: '1.0' as const,
    modelId: snapshot.modelId,
    units,
    links,
  };
}

export type DeploymentProjection = ReturnType<typeof projectDeployment>;

export function deploymentFilesOf(
  snapshot: EvidenceApiSnapshot,
  deployment: DeploymentProjection,
): DeliveryFile[] {
  const byId = new Map(snapshot.routes.map((route) => [route.id, route]));
  return [
    {
      path: 'deployments/deployment-topology.json',
      content: canonicalJson(deployment),
    },
    ...deployment.units.map((unit) => ({
      path: `deployments/${unit.id}/openapi.json`,
      content: canonicalJson(
        contractSliceOf(
          snapshot,
          unit.routes.map((id) => byId.get(id)!),
          unit.label ?? unit.id,
        ),
      ),
    })),
  ];
}
