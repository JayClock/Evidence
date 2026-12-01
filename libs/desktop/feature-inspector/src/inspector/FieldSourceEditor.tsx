import { useState } from 'react';
import { Button, Input } from '@evidence-poc/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import {
  collectCelCandidates,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isFulfillmentRequest,
  type AttributeAST,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';

export function FieldSourceEditor({
  graph,
  entity,
  attribute,
  quick,
}: {
  graph: DomainGraph;
  entity: EvidenceEntityAST;
  attribute: AttributeAST;
  quick: CanvasQuickMutatorActions;
}) {
  const [editing, setEditing] = useState(false);
  const entityId = entity.id;
  const rule = graph.derivationRule(entityId, attribute.name);
  return (
    <div className="flex flex-wrap items-center gap-1">
      {isFulfillmentRequest(entity) && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={attribute.source?.kind === 'request-input'}
          onClick={() => {
            if (
              quick.bindKeyDataSource({
                evidenceRef: entityId,
                attribute: attribute.name,
                decision: { kind: 'direct', source: { kind: 'request-input' } },
              })
            )
              setEditing(false);
          }}
        >
          设为入参
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={!entity.contextRef || !attribute.valueType}
        aria-expanded={editing}
        onClick={() => setEditing(!editing)}
      >
        {rule ? '编辑派生公式' : '设为派生'}
      </Button>
      {editing && (
        <form
          className="flex w-full flex-col gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            const expression = new FormData(event.currentTarget).get(
              'expression',
            );
            if (
              typeof expression === 'string' &&
              quick.bindKeyDataSource({
                evidenceRef: entityId,
                attribute: attribute.name,
                decision: { kind: 'expression', expression },
              })
            )
              setEditing(false);
          }}
        >
          <label>
            派生公式（CEL）
            <Input required name="expression" defaultValue={rule?.expression} />
          </label>
          <p className="text-muted-foreground">
            可用字段 ·{' '}
            {collectCelCandidates({
              graph,
              entityRef: entityId,
              ruleId: rule?.id,
            })
              .flatMap((c) =>
                c.attributes
                  .filter(
                    (a) => c.ref !== entityId || a.name !== attribute.name,
                  )
                  .map((a) => `${c.alias}.${a.name}`),
              )
              .join('、') || '暂无'}
          </p>
          <Button type="submit" size="xs">
            保存派生公式
          </Button>
        </form>
      )}
    </div>
  );
}
