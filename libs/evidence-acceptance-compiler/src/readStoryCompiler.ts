import { bindReadStories, type DeliveryRoute } from '@evidence/api/delivery';
import {
  problemAssertions,
  type DomainModelDocument,
  type ReadStoryAST,
} from '@evidence/schema';
import { copyAcceptancePrefix } from './acceptancePrefix.js';
import { derivedNegativeContract } from './negativeContracts.js';
import { compilerFail } from './storyCompiler.js';
import type { AcceptanceFlow, AcceptanceStep } from './types.js';

function prefixOf(
  story: ReadStoryAST,
  providers: ReadonlyMap<string, AcceptanceFlow>,
) {
  const steps: AcceptanceStep[] = [];
  const seeds = new Map<string, AcceptanceFlow['domainSeeds'][number]>();
  const originals = new Map<string, AcceptanceStep>();
  for (const p of story.prerequisites ?? []) {
    const flow = providers.get(p.storyId);
    if (!flow)
      return compilerFail(
        story.id,
        `Missing executable prerequisite ${p.storyId}`,
      );
    const length = p.stepId
      ? flow.steps.findIndex((s) => s.ref === `${p.storyId}#${p.stepId}`) + 1
      : flow.steps.length;
    if (!length)
      return compilerFail(story.id, `Missing prerequisite step ${p.stepId}`);
    const prefix = copyAcceptancePrefix(flow.steps, length);
    const rename = (ref: string) =>
      p.alias ? `${p.alias}#${ref.replaceAll('#', '.')}` : ref;
    const capture = (name: string) => `${p.alias ?? p.storyId}_${name}`;
    const variables = new Map<string, string>();
    for (const item of [...structuredClone(flow.domainSeeds), ...prefix]) {
      const ref = rename(item.ref);
      const prior = originals.get(ref);
      for (const [name, path] of Object.entries(item.captures)) {
        const variable =
          (prior &&
            Object.entries(prior.captures).find(([, v]) => v === path)?.[0]) ||
          capture(name);
        variables.set(name, variable);
        delete item.captures[name];
        item.captures[variable] = path;
      }
      if ('dependsOn' in item) {
        seeds.set(ref, { ...item, ref, dependsOn: item.dependsOn.map(rename) });
        continue;
      }
      if (prior) continue;
      item.ref = ref;
      item.dependencies = item.dependencies.map(rename);
      if (item.navigation.kind !== 'entry')
        item.navigation.fromStepRef = rename(item.navigation.fromStepRef);
      if (item.ifMatchFrom) item.ifMatchFrom = rename(item.ifMatchFrom);
      if (item.asyncPoll)
        item.asyncPoll = {
          ...item.asyncPoll,
          results: item.asyncPoll.results.map((result) => ({
            ...result,
            afterStepRef: rename(result.afterStepRef),
          })),
        };
      originals.set(ref, item);
      steps.push(item);
    }
    for (const item of prefix) {
      for (const params of [
        item.parameters,
        ...(item.asyncPoll?.results.map((r) => r.parameters) ?? []),
      ])
        for (const [name, value] of Object.entries(params))
          params[name] = variables.get(value) ?? value;
    }
  }
  return { steps, domainSeeds: [...seeds.values()] };
}
export function compileReadStories(
  model: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  providers: readonly AcceptanceFlow[],
  schemaOf: (key: string) => string | undefined,
  negative: boolean,
  storyId?: string,
) {
  const { bindings, diagnostics } = bindReadStories(model, routes);
  if (diagnostics.length)
    return compilerFail(diagnostics[0]!.targetRef!, diagnostics[0]!.message);
  const byId = new Map(providers.map((flow) => [flow.id, flow]));
  const output: AcceptanceFlow[] = [];
  for (const story of model.readStories) {
    if (storyId && storyId !== story.id) continue;
    const flow: AcceptanceFlow = {
      id: story.id,
      storyKind: 'primary',
      tier: 'happy',
      origin: 'authored',
      primaryContextRef: story.primaryContextRef,
      ...prefixOf(story, byId),
    };
    const { steps } = flow;
    const findSource = (ref: string) =>
      steps.find(
        (s) =>
          s.ref === ref ||
          s.ref === `${story.id}#${ref}` ||
          s.ref.endsWith(`#${ref}`) ||
          (s.ref.startsWith(`${ref.split('#')[0]}#`) &&
            s.ref.endsWith(`.${ref.split('#')[1]}`)),
      );
    for (const step of [...story.steps].sort(
      (a, b) => a.sequence - b.sequence,
    )) {
      const ref = `${story.id}#${step.id}`;
      const route = bindings.get(ref) ?? compilerFail(ref, 'Unbound GET');
      const source = step.sourceStepRef
        ? findSource(step.sourceStepRef)
        : undefined;
      if (step.sourceStepRef && !source)
        return compilerFail(
          ref,
          `Missing executable source ${step.sourceStepRef}`,
        );
      const parameters: Record<string, string> = {};
      const dependencies = new Set<string>(source ? [source.ref] : []);
      for (const [key, entityRef] of Object.entries(
        route.parameterEntityRefs,
      )) {
        if (!route.path.includes(`{${key}}`)) continue;
        const matching = (item: AcceptanceStep) =>
          item.route.entityRef === entityRef &&
          item.status < 300 &&
          item.status !== 204;
        const provider =
          source && matching(source)
            ? source
            : (steps.findLast(
                (s) =>
                  matching(s) &&
                  s.route.responseShape === 'item' &&
                  s.route.method === 'POST',
              ) ??
              steps.findLast(
                (s) => matching(s) && s.route.responseShape === 'item',
              ) ??
              steps.findLast(matching));
        if (!provider)
          return compilerFail(
            ref,
            `Missing resource for ${route.path} (${key})`,
          );
        const path =
          provider.route.responseShape === 'collection'
            ? `$._embedded[${JSON.stringify(provider.route.collectionRel)}][0].id`
            : '$.id';
        const variable =
          Object.entries(provider.captures).find(([, v]) => v === path)?.[0] ??
          `read_${steps.indexOf(provider)}_${key}`;
        provider.captures[variable] = path;
        parameters[key] = variable;
        dependencies.add(provider.ref);
      }
      const query = new URLSearchParams(
        Object.entries(step.queryParams ?? {}).map(([k, v]) => [k, String(v)]),
      ).toString();
      const path = route.path + (query ? `?${query}` : '');
      const get: AcceptanceStep = {
        ref,
        provenance: { kind: 'read', storyId: story.id, stepRef: step.id },
        route,
        contextRef: route.contextRef,
        actingRoleRef: step.actorRef,
        asOf: steps.at(-1)?.asOf ?? '2000-01-01T00:00:00Z',
        status: 200,
        inputs: {},
        captures: {},
        parameters,
        dependencies: [...dependencies],
        assertions: step.expect ?? {},
        requiredLinkRels: ['self'],
        navigation:
          source && step.halRel
            ? { kind: 'follow-hal', fromStepRef: source.ref, rel: step.halRel }
            : { kind: 'entry', path },
        ...(route.responseShape === 'item' &&
          !route.id.startsWith('route.read-from-') && {
            responseSchemaRef: schemaOf(route.entityKey),
          }),
        ...(route.requiresAuth === false && { omitAuth: true }),
      };
      if (negative) {
        const denied = derivedNegativeContract('auth.forbidden_role');
        for (const actor of step.deniedActorRefs ?? []) {
          const id = `${story.id}__${step.id}__forbidden-${actor}`;
          output.push({
            ...flow,
            id,
            origin: 'derived',
            tier: 'derived_negative',
            parentFlowId: flow.id,
            derivation: {
              rule: 'auth.forbidden_role',
              sourceFlowId: flow.id,
              sourceStepRef: ref,
              distinguishingKey: actor,
            },
            steps: [
              ...copyAcceptancePrefix(steps, steps.length),
              {
                ...get,
                ref: `${id}#reject`,
                provenance: { ...get.provenance!, purpose: 'negative' },
                actingRoleRef: actor,
                navigation: { kind: 'entry', path },
                status: denied.status,
                assertions: problemAssertions(denied),
                requiredLinkRels: [],
                responseSchemaRef: undefined,
              },
            ],
          });
        }
      }
      steps.push(get);
    }
    output.push(flow);
  }
  return output;
}
