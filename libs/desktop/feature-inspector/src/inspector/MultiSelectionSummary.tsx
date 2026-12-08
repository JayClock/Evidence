import { ownerContextOf } from '@evidence-poc/evidence-schema';
import { type DomainGraph } from '@evidence-poc/evidence-model-core';

export function MultiSelectionSummary({
  graph,
  ids,
}: {
  graph: DomainGraph;
  ids: readonly string[];
}) {
  const entities = ids.flatMap((id) => graph.getEntity(id) ?? []);
  const contextIds = [...new Set(entities.map(ownerContextOf))];
  const contexts = contextIds.map((id) =>
    id ? (graph.getEntity(id)?.label ?? '上下文待明确') : '未归属',
  );
  return (
    <section className="flex flex-col gap-2" aria-label="多选摘要">
      <h3 className="font-semibold">多选摘要</h3>
      <p>
        {contextIds.length === 1 && !contextIds[0]
          ? '所选对象均未归属上下文'
          : `${contexts.length > 1 ? '涉及上下文' : '共同上下文'} · ${contexts.join('、')}`}
      </p>
      <ul className="list-disc pl-4">
        {entities.map((entity) => (
          <li key={entity.id}>{entity.label}</li>
        ))}
      </ul>
    </section>
  );
}
