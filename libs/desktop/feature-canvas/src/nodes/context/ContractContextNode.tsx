import { Button } from '@evidence/desktop-ui-kit';
import { useCanvasInteraction } from '../../CanvasInteractionContext';
import type { ContextNodeData } from '../../useReactFlowAdapter';
import { contextPaper, createContextStrategy } from './createContextStrategy';

export function FoldContextButton({
  data,
  channel = false,
}: {
  data: ContextNodeData;
  channel?: boolean;
}) {
  const { focusedContractId, onFoldContext, viewMode } = useCanvasInteraction();
  if (data.outOfScope || data.contextId === focusedContractId || !onFoldContext)
    return null;
  const foldLabel = channel
    ? '收起渠道'
    : viewMode === 'simplified'
      ? '收起为合约角色'
      : '合约上下文角色化';
  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      className="nodrag nopan pointer-events-auto"
      data-context-toggle={data.contextId}
      aria-expanded={true}
      aria-label={`${foldLabel}：${data.label}`}
      onClick={(event) => {
        event.stopPropagation();
        onFoldContext(data.contextId, true);
      }}
    >
      {foldLabel}
    </Button>
  );
}

export const contractContextStrategy = createContextStrategy(
  'context.contract',
  contextPaper,
  FoldContextButton,
);
