import {
  digestBytes,
  slugifyIdentifier,
  type DomainModelDocument,
  type ReadStoryAST,
} from '@evidence/schema';
import { bindStoryFlowsToRoutes } from './storyBinding.js';
import { buildDeliveryRoutes, type DeliveryRoute } from './routes.js';
import { bindReadStories, readKindOf } from './readStoryBinding.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';

/** Materialize companion sources during authoring only. Projection never calls this. */
export function synthesizeReadStories(
  model: DomainModelDocument,
  options: {
    additionalRouteIds?: readonly string[];
    exposeTopLevelCollections?: boolean;
  } = {},
) {
  const routes = buildDeliveryRoutes(model);
  const bound = bindStoryFlowsToRoutes(model, routes);
  const flows = bound
    .filter((f) => !f.template)
    .sort(
      (a, b) =>
        a.steps.length - b.steps.length || a.storyId.localeCompare(b.storyId),
    );
  const authored = model.readStories.filter((s) => s.origin === 'authored');
  const covered = new Set(
    [
      ...bindReadStories(
        { ...model, readStories: authored },
        routes,
      ).bindings.values(),
    ].map((r) => r.id),
  );
  const extra = new Set(options.additionalRouteIds);
  const links = weaveHypermedia(model, routes, routes).links;
  const requested = new Set<string>();
  const commands = new Set<string>();
  const polls = new Set<string>();
  for (const flow of bound) {
    for (const f of flow.fixtures)
      requested.add(`route.read.${f.workObjectRef}`);
    for (const { route } of flow.steps)
      if (route) {
        commands.add(route.path);
        requested.add(`route.read.${route.entityRef}`);
        if (route.responses.some((r) => r.status === 202))
          polls.add(`route.read.${route.entityRef}`);
      }
  }
  for (const story of model.domainStories ?? [])
    for (const step of story.steps) {
      const route = routes.find(
        (r) => r.id === `route.${step.operation}.${step.entityRef}`,
      );
      if (route?.method === 'POST') commands.add(route.path);
    }
  for (const route of routes)
    if (
      route.method === 'GET' &&
      commands.has(route.path) &&
      (route.path.includes('{') ||
        (options.exposeTopLevelCollections !== false &&
          route.responseShape === 'collection'))
    )
      requested.add(route.id);
  const groups = new Map<string, ReadStoryAST>();
  const parties = model.entities.filter(
    (e) => e.category === 'role' && e.kind === 'party',
  );
  const generated = model.readStories.filter(
    (s) => s.origin === 'ai_derived' && s.id.startsWith('read.extra-'),
  );
  for (const route of bindReadStories(
    { ...model, readStories: generated },
    routes,
  ).bindings.values())
    extra.add(route.id);
  for (const id of extra)
    if (!routes.some((r) => r.id === id && r.method === 'GET'))
      throw new Error(`无法迁移未绑定的接口 ${id}`);
  const providerFor = (route: DeliveryRoute) =>
    flows.find((f) => {
      const refs = new Set(
        [...f.fixtures, ...f.steps].map((s) => s.workObjectRef),
      );
      return (
        refs.has(route.entityRef) &&
        Object.values(route.parameterEntityRefs).every((id) => refs.has(id)) &&
        (readKindOf(route) !== 'contextual_collection' ||
          f.steps.some((s) => s.route?.path === route.path) ||
          f.fixtures.some((s) => s.workObjectRef === route.entityRef))
      );
    });
  for (const route of routes) {
    if (
      route.method !== 'GET' ||
      covered.has(route.id) ||
      !(requested.has(route.id) || extra.has(route.id))
    )
      continue;
    const kind = polls.has(route.id) ? 'async_poll_result' : readKindOf(route);
    const domain = model.domainStories?.find((s) =>
      s.steps.some((t) => t.entityRef === route.entityRef),
    );
    const flow = providerFor(route);
    const owner = flow?.storyId ?? domain?.id;
    const context = model.entities.find((e) => e.id === route.contextRef)!;
    const label = model.entities.find((e) => e.id === route.entityRef)!.label;
    const target =
      flow?.steps.find((s) => s.route?.path === route.path) ??
      flow?.steps.find((s) => s.workObjectRef === route.entityRef);
    const readers = route.allowedPartyRoleRefs.length
      ? route.allowedPartyRoleRefs
      : [
          domain?.steps[0]?.actingRoleRef ??
            flow?.steps[0]?.actorRef ??
            parties.find(
              (e) => 'contextRef' in e && e.contextRef === context.id,
            )?.id ??
            parties[0]?.id,
        ];
    const additional = extra.has(route.id) && !requested.has(route.id);
    const id = `read.${additional ? 'extra-' : ''}${slugifyIdentifier(context.key)}-${digestBytes(owner ?? route.entityRef).slice(0, 12)}`;
    if (authored.some((s) => s.id === id))
      throw new Error(`查阅故事 ID 冲突 ${id}`);
    const story: ReadStoryAST = groups.get(id) ?? {
      type: 'read_story',
      id,
      title: `查阅${flow?.title ?? domain?.title ?? label} · ${context.label}`,
      origin: 'ai_derived',
      primaryContextRef: route.contextRef,
      ...(owner && { prerequisites: [{ storyId: owner }] }),
      steps: [],
    };
    const ambiguous =
      routes.filter(
        (r) =>
          r.method === 'GET' &&
          r.contextRef === route.contextRef &&
          r.entityRef === route.entityRef &&
          readKindOf(r) === kind,
      ).length > 1;
    const link = ambiguous
      ? links.find(
          (l) =>
            l.targetRouteId === route.id &&
            l.rel.startsWith('ev:') &&
            links.every(
              (other) =>
                other.rel !== l.rel ||
                other.targetRouteId === l.targetRouteId ||
                !routes.some(
                  (r) =>
                    r.id === other.targetRouteId &&
                    r.entityRef === route.entityRef,
                ),
            ),
        )
      : undefined;
    for (const actorRef of readers) {
      if (!actorRef) throw new Error(`缺少查阅角色 ${route.path}`);
      const sequence = story.steps.length + 1;
      const source =
        target?.storyId === owner && !flow?.journey && !link
          ? target?.ref
          : undefined;
      story.steps.push({
        id: `get-${sequence}`,
        sequence,
        actorRef,
        targetEntityRef: route.entityRef,
        readKind: kind,
        ...(source && { sourceStepRef: source }),
        ...(link && { halRel: link.rel }),
      });
    }
    groups.set(id, story);
  }
  return [...authored, ...groups.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
}
