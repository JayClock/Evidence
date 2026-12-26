import { fixedProblem } from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import { errorDiagnostic } from '../diagnostics.js';
import { bindReadStories } from './readStoryBinding.js';
import { bindStoryFlowsToRoutes } from './storyBinding.js';
import type { DeliveryRoute } from './routes.js';

/** Addresses are allocated first. Only a bound story step can publish one. */
export function resolveEffectiveRoutes(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
) {
  const byId = new Map(routes.map((r) => [r.id, r]));
  const provenanceByRouteId = new Map<string, string[]>();
  const active = new Set<string>();
  const readers = new Map<string, Set<string>>();
  const activate = (id: string, storyId: string, actor?: string) => {
    const route = byId.get(id);
    if (!route) return;
    active.add(route.entityRef);
    const ids = provenanceByRouteId.get(id) ?? [];
    if (!ids.includes(storyId)) ids.push(storyId);
    provenanceByRouteId.set(id, ids);
    if (actor) {
      const roles = readers.get(id) ?? new Set<string>();
      roles.add(actor);
      readers.set(id, roles);
    }
  };
  for (const flow of bindStoryFlowsToRoutes(model, routes)) {
    for (const fixture of flow.fixtures) active.add(fixture.workObjectRef);
    for (const step of flow.steps) {
      active.add(step.workObjectRef);
      if (step.route) activate(step.route.id, step.storyId);
    }
  }
  for (const story of model.domainStories ?? [])
    for (const step of story.steps) {
      activate(`route.${step.operation}.${step.entityRef}`, story.id);
      // Aggregate representations and strong validators are part of this lifecycle.
      activate(`route.read.${step.entityRef}`, story.id);
    }
  const { bindings, diagnostics, results } = bindReadStories(model, routes);
  const denied = new Map<string, Set<string>>();
  for (const story of model.readStories)
    for (const step of story.steps) {
      const route = bindings.get(`${story.id}#${step.id}`);
      if (!route) continue;
      activate(route.id, story.id, step.actorRef);
      if (step.deniedActorRefs?.length)
        denied.set(
          route.id,
          new Set([...(denied.get(route.id) ?? []), ...step.deniedActorRefs]),
        );
      for (const result of results.get(route.id) ?? []) {
        const actor = result.allowedPartyRoleRefs.includes(step.actorRef)
          ? step.actorRef
          : result.allowedPartyRoleRefs[0];
        activate(result.id, story.id, actor);
      }
    }
  const effectiveRoutes: DeliveryRoute[] = [];
  const uncoveredCapabilities: DeliveryRoute[] = [];
  for (const route of routes) {
    const sources = provenanceByRouteId.get(route.id);
    if (!sources) {
      if (active.has(route.entityRef)) uncoveredCapabilities.push(route);
      continue;
    }
    sources.sort();
    const roles = readers.get(route.id);
    if (roles)
      for (const story of model.domainStories ?? []) {
        if (!sources.includes(story.id)) continue;
        for (const step of story.steps) {
          const parent =
            'parentStepRef' in step &&
            story.steps.find((s) => s.id === step.parentStepRef);
          if (
            step.entityRef === route.entityRef ||
            (parent && parent.entityRef === route.entityRef)
          )
            roles.add(step.actingRoleRef);
        }
      }
    if (roles && [...roles].some((id) => denied.get(route.id)?.has(id)))
      diagnostics.push(
        errorDiagnostic(
          'API_READ_ROLE_CONFLICT',
          `查阅角色授权冲突 ${route.path}`,
          route.id,
        ),
      );
    effectiveRoutes.push({
      ...route,
      activatedByStories: sources,
      // An explicit denial needs an identified caller even in a public context.
      ...(denied.has(route.id) && { requiresAuth: true }),
      ...(roles && {
        allowedPartyRoleRefs: [...roles].sort(),
        responses: route.responses.some(
          (r) => r.status === fixedProblem('role.forbidden').status,
        )
          ? route.responses
          : [
              ...route.responses,
              {
                status: fixedProblem('role.forbidden').status,
                description: '无权查阅',
              },
            ],
      }),
    });
  }
  return {
    effectiveRoutes,
    provenanceByRouteId,
    uncoveredCapabilities,
    diagnostics,
  };
}
