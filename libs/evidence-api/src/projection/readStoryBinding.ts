import { createReadStoryResolver } from '@evidence/model-core';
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
  const resolveReadStory = createReadStoryResolver(model);
  const graph = model.readStories.some((s) =>
    s.steps.some((t) => t.halRel || t.readKind === 'async_poll_result'),
  )
    ? weaveHypermedia(model, routes, routes)
    : undefined;
  for (const story of model.readStories) {
    const { steps, prerequisiteIssues } = resolveReadStory(story);
    for (const { storyId, prefix, reason } of prerequisiteIssues)
      diagnostics.push(
        errorDiagnostic(
          'API_READ_PREREQUISITE_INVALID',
          reason === 'invalid'
            ? `无效前置故事引用 ${prefix}`
            : `缺少前置故事 ${storyId}`,
          story.id,
        ),
      );
    const boundEntities = new Map<number, string>();
    for (const { step, index, source } of steps) {
      const key = `${story.id}#${step.id}`;
      const sourceEntityRef =
        source?.kind === 'prerequisite'
          ? source.entityRef
          : source && boundEntities.get(source.index);
      if (step.sourceStepRef !== undefined && sourceEntityRef === undefined) {
        diagnostics.push(
          errorDiagnostic(
            'API_READ_STORY_INVALID',
            `查阅步骤 ${key} 的来源 ${step.sourceStepRef} 未能绑定`,
            story.id,
            key,
          ),
        );
        continue;
      }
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
              (sourceEntityRef === undefined ||
                routes.some(
                  (r) =>
                    r.id === link.sourceRouteId &&
                    r.entityRef === sourceEntityRef,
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
          sourceEntityRef !== undefined &&
          step.readKind === 'contextual_collection' &&
          sourceEntityRef !== route.entityRef &&
          !Object.values(route.parameterEntityRefs).includes(sourceEntityRef) &&
          !route.id.includes(sourceEntityRef) &&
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
      boundEntities.set(index, route.entityRef);
      bindings.set(key, route);
    }
  }
  return { bindings, diagnostics, results };
}
