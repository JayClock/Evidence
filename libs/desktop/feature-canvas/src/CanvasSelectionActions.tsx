import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@evidence/desktop-ui-kit';
import {
  nextCardinality,
  type CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import {
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence/model-core';
import type { ModelSelection } from '@evidence/model-session';
import { isParticipantEntity } from '@evidence/schema';

interface SelectionActionsProps {
  engineeringLens: boolean;
  graph: DomainGraph;
  selection: ModelSelection;
  onQuickMutate?: CanvasQuickMutatorActions;
  onViewLedger?: () => void;
}

export function CanvasSelectionActions({
  engineeringLens,
  graph,
  selection,
  onQuickMutate: quick,
  onViewLedger,
}: SelectionActionsProps) {
  if (selection.kind === 'relationship') {
    const edge = graph.getRelationship(selection.edgeId);
    if (!edge) return null;
    const { canSetCardinality } = relationshipCapabilities(graph, edge);
    return (
      <div
        role="group"
        aria-label="直接编辑"
        className="flex flex-wrap items-center gap-1"
      >
        {engineeringLens && canSetCardinality && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={!quick}
              >
                切换基数
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-label="切换基数">
              <DropdownMenuGroup>
                {(['source', 'target'] as const).map((end) => (
                  <DropdownMenuItem
                    key={end}
                    onSelect={() =>
                      quick?.updateCardinality({
                        relationshipId: edge.id,
                        end,
                        cardinality: nextCardinality(
                          edge[
                            end === 'source'
                              ? 'sourceCardinality'
                              : 'targetCardinality'
                          ],
                        ),
                      })
                    }
                  >
                    {end === 'source' ? '切换起点基数' : '切换终点基数'}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!quick}
          onClick={() => quick?.deleteSelection(selection)}
        >
          删除关系
        </Button>
      </div>
    );
  }
  if (
    selection.kind !== 'entities' ||
    selection.nodeIds.length !== 1 ||
    !engineeringLens ||
    !onViewLedger
  )
    return null;
  const entity = graph.getEntity(selection.primaryId);
  if (
    !entity ||
    !(
      entity.attributes?.some((attr) => attr.derivedByRuleRef) ||
      (isParticipantEntity(entity) && entity.kind === 'thing')
    )
  )
    return null;
  return (
    <Button type="button" variant="outline" size="xs" onClick={onViewLedger}>
      查看台账
    </Button>
  );
}
