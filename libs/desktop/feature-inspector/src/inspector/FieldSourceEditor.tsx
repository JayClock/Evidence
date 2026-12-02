import { Sparkles } from 'lucide-react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type {
  CanvasAiIntent,
  CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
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
  onDispatchIntent,
}: {
  graph: DomainGraph;
  entity: EvidenceEntityAST;
  attribute: AttributeAST;
  quick?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
}) {
  const rule = graph.derivationRule(entity.id, attribute.name);
  const field = `「${entity.label}」的字段「${attribute.label}（${attribute.name}）」`;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {isFulfillmentRequest(entity) && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={!quick || attribute.source?.kind === 'request-input'}
          onClick={() => quick?.lockRequestInput(entity.id, attribute.name)}
        >
          设为入参
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={!onDispatchIntent}
        onClick={() =>
          void onDispatchIntent?.({
            focus: { kind: 'entities', nodeIds: [entity.id] },
            prompt: rule
              ? `请和我核对${field}当前派生规则（${rule.expression}），确认业务口径后再修订派生公式。`
              : `请和我核对${field}的业务计算依据，确认后再补齐服务端派生规则。`,
          })
        }
      >
        <Sparkles
          aria-hidden="true"
          className="size-3"
          data-icon="inline-start"
        />
        {rule ? 'AI 编辑派生公式' : 'AI 设为派生'}
      </Button>
    </div>
  );
}
