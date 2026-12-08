import { type DomainGraph } from '@evidence-poc/evidence-model-core';
import { ownerContextOf, isContextEntity } from '@evidence-poc/evidence-schema';

/** A rule can read a domain object without an authored references edge. */
export function domainRuleDependencies(graph: DomainGraph) {
  const dependencies = new Map<
    string,
    {
      id: string;
      sourceRef: string;
      targetRef: string;
      sourceContextRef: string;
      targetContextRef: string;
    }
  >();
  for (const rule of graph.rules()) {
    if (!isContextEntity(graph.getEntity(rule.contextRef))) continue;
    const host = rule.target && graph.getEntity(rule.target.entityRef);
    const sourceRef =
      host && ownerContextOf(host) === rule.contextRef
        ? host.id
        : rule.contextRef;
    for (const binding of Object.values(rule.bindings)) {
      if (!('ref' in binding)) continue;
      const target = graph.getEntity(binding.ref);
      const owner =
        target && target.category !== 'context' ? target.contextRef : undefined;
      if (
        owner === undefined ||
        owner === rule.contextRef ||
        graph.getEntity(owner)?.kind !== 'domain' ||
        graph
          .outgoing(sourceRef)
          .some(
            (edge) =>
              edge.kind === 'references' && edge.targetRef === binding.ref,
          )
      )
        continue;
      const id = `rule-read:${JSON.stringify([sourceRef, binding.ref])}`;
      dependencies.set(id, {
        id,
        sourceRef,
        targetRef: binding.ref,
        sourceContextRef: rule.contextRef,
        targetContextRef: owner,
      });
    }
  }
  return [...dependencies.values()];
}
