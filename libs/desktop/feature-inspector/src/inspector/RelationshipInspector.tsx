import { Button, SelectField, SelectItem } from '@evidence-poc/desktop-ui-kit';
import {
  RELATIONSHIP_KIND_LABELS,
  RELATIONSHIP_FLOW_LABELS,
  type RelationshipAST,
} from '@evidence-poc/evidence-schema';
import {
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  cardinalityLabel,
  cardinalityPresets,
  type CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
import { InlineName } from './InlineName';

export function RelationshipInspector({
  devMode,
  graph,
  edge,
  quick,
  onSelectNode,
}: {
  devMode: boolean;
  graph: DomainGraph;
  edge: RelationshipAST;
  quick?: CanvasQuickMutatorActions;
  onSelectNode?: (id: string) => void;
}) {
  const { isCrossContext, canSetCardinality, canRoleify } =
    relationshipCapabilities(graph, edge);
  return (
    <section className="flex flex-col gap-3" aria-label="关系详情">
      <h3 className="font-semibold">
        {RELATIONSHIP_KIND_LABELS[edge.kind]}
        {isCrossContext && ' · 跨上下文'}
      </h3>
      <div>
        关系名称
        {quick ? (
          <InlineName
            label="关系名称"
            value={edge.label}
            commit={(value) => quick.renameRelationship(edge.id, value)}
          />
        ) : (
          <p>{edge.label}</p>
        )}
      </div>
      {(['source', 'target'] as const).map((end) => {
        const label = end === 'source' ? '起点' : '终点';
        const ref = end === 'source' ? edge.sourceRef : edge.targetRef;
        const card =
          end === 'source' ? edge.sourceCardinality : edge.targetCardinality;
        const values =
          card &&
          !cardinalityPresets.some(
            (value) => value.min === card.min && value.max === card.max,
          )
            ? [card, ...cardinalityPresets]
            : cardinalityPresets;
        return (
          <div key={end} className="flex flex-wrap items-center gap-2">
            <span>{label}</span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={!onSelectNode}
              onClick={() => onSelectNode?.(ref)}
            >
              {graph.getEntity(ref)?.label ?? (devMode ? ref : '待明确')}
            </Button>
            {devMode && canSetCardinality && (
              <>
                <span>{label}基数</span>
                <SelectField
                  aria-label={`${label}基数`}
                  size="xs"
                  placeholder="未声明"
                  value={card ? cardinalityLabel(card) : ''}
                  disabled={!quick}
                  onValueChange={(value) =>
                    quick?.updateCardinality({
                      relationshipId: edge.id,
                      end,
                      cardinality: values.find(
                        (v) => cardinalityLabel(v) === value,
                      ),
                    })
                  }
                >
                  <SelectItem value="">未声明</SelectItem>
                  {values.map((value) => (
                    <SelectItem
                      key={cardinalityLabel(value)}
                      value={cardinalityLabel(value)}
                    >
                      {cardinalityLabel(value)}
                    </SelectItem>
                  ))}
                </SelectField>
              </>
            )}
          </div>
        );
      })}
      {devMode && (
        <p>业务流 · {RELATIONSHIP_FLOW_LABELS[edge.flowKind ?? 'primary']}</p>
      )}
      {devMode && canRoleify && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={!quick}
          onClick={() =>
            quick?.applyOperator({
              operator: 'roleify_and_invert_dependency',
              input: {
                targetConfirmationRef: edge.sourceRef,
                providerConfirmationRef: edge.targetRef,
                socket: { mode: 'auto' },
              },
            })
          }
        >
          角色化并反转依赖
        </Button>
      )}
      <div className="flex flex-wrap gap-1">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          disabled={!quick}
          onClick={() =>
            quick?.deleteSelection({ kind: 'relationship', edgeId: edge.id })
          }
        >
          删除关系
        </Button>
      </div>
    </section>
  );
}
