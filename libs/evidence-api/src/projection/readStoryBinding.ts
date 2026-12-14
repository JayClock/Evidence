import type { DomainModelDocument, ReadStoryStep } from '@evidence/schema';
import type { DeliveryRoute } from './routes.js';
import { isCanonicalDetailRoute } from './routeHelpers.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';
import { errorDiagnostic, type Diagnostic } from '../diagnostics.js';

export function readKindOf(route: DeliveryRoute): ReadStoryStep['readKind'] {
  if (isCanonicalDetailRoute(route)) return 'canonical_detail';
  return route.path.includes('{')
    ? 'contextual_collection'
    : 'top_level_collection';
}
export function bindReadStories(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
) {
  const diagnostics: Diagnostic[] = [];
  const bindings = new Map<string, DeliveryRoute>();
  const results = new Map<string, DeliveryRoute[]>();
  const entities = new Map(model.entities.map((e) => [e.id, e]));
  const providers = new Map(
    [...model.stories, ...(model.domainStories ?? []), ...model.journeys].map(
      (s) => [s.id, s],
    ),
  );
  const graph = model.readStories.some((s) =>
    s.steps.some((t) => t.halRel || t.readKind === 'async_poll_result'),
  )
    ? weaveHypermedia(model, routes, routes)
    : undefined;
  for (const story of model.readStories) {
    const sources = new Map<string, string>();
    for (const p of story.prerequisites ?? []) {
      const provider = providers.get(p.storyId);
      if (
        !provider ||
        ('status' in provider && provider.status === 'NEEDS_REBIND')
      ) {
        diagnostics.push(
          errorDiagnostic(
            'API_READ_PREREQUISITE_INVALID',
            `缺少前置故事 ${p.storyId}`,
            story.id,
          ),
        );
        continue;
      }
      if ('steps' in provider)
        for (const step of [
          ...(provider.type === 'story' ? (provider.fixtures ?? []) : []),
          ...provider.steps,
        ]) {
          const entity =
            'workObjectRef' in step ? step.workObjectRef : step.entityRef;
          sources.set(`${p.alias ?? p.storyId}#${step.id}`, entity);
          if (story.prerequisites?.length === 1) sources.set(step.id, entity);
          if (step.id === p.stepId) break;
        }
    }
    for (const step of story.steps) {
      const key = `${story.id}#${step.id}`;
      const source = step.sourceStepRef
        ? sources.get(step.sourceStepRef)
        : undefined;
      const async = step.readKind === 'async_poll_result';
      const matches = routes.filter((route) => {
        if (
          route.method !== 'GET' ||
          route.entityRef !== step.targetEntityRef ||
          route.contextRef !== story.primaryContextRef ||
          readKindOf(route) !== (async ? 'canonical_detail' : step.readKind)
        )
          return false;
        if (
          step.halRel &&
          !graph?.links.some(
            (link) =>
              link.targetRouteId === route.id &&
              link.rel === step.halRel &&
              (!source ||
                routes.some(
                  (r) => r.id === link.sourceRouteId && r.entityRef === source,
                )),
          )
        )
          return false;
        if (
          async &&
          !routes.some(
            (r) =>
              r.entityRef === route.entityRef &&
              r.responses.some((response) => response.status === 202),
          )
        )
          return false;
        if (
          source &&
          step.readKind === 'contextual_collection' &&
          source !== route.entityRef &&
          !Object.values(route.parameterEntityRefs).includes(source) &&
          !route.id.includes(source) &&
          !step.halRel
        )
          return false;
        return true;
      });
      const route = matches[0];
      const actor = entities.get(step.actorRef);
      if (
        !route ||
        matches.length !== 1 ||
        actor?.category !== 'role' ||
        actor.kind !== 'party' ||
        (route.allowedPartyRoleRefs.length &&
          !route.allowedPartyRoleRefs.includes(step.actorRef))
      ) {
        diagnostics.push(
          errorDiagnostic(
            'API_READ_STORY_INVALID',
            `查阅步骤 ${key} 未匹配唯一且授权的 GET`,
            story.id,
            key,
          ),
        );
        continue;
      }
      if (async && graph) {
        const linked = new Set(
          graph.links
            .filter(
              (l) => l.sourceRouteId === route.id && l.rel === 'ev:result',
            )
            .map((l) => l.targetRouteId),
        );
        results.set(
          route.id,
          routes.filter((r) => r.method === 'GET' && linked.has(r.id)),
        );
      }
      sources.set(step.id, route.entityRef);
      bindings.set(key, route);
    }
  }
  return { bindings, diagnostics, results };
}
