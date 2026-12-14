import {
  Badge,
  Button,
  Card,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';
import { Sparkles } from 'lucide-react';
import {
  RELATIONSHIP_FLOW_LABELS,
  type RelationshipAST,
} from '@evidence/schema';
import {
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence/model-core';
import {
  cardinalityLabel,
  cardinalityPresets,
  roleificationIntent,
  type CanvasAiIntent,
  type CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import { InlineName } from './InlineName';
import { InspectorCard } from './InspectorCard';

type EdgeProps = {
  graph: DomainGraph;
  edge: RelationshipAST;
  quick?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  onSelectNode?: (id: string) => void;
};

function EdgeName({ edge, quick }: Pick<EdgeProps, 'edge' | 'quick'>) {
  return quick ? (
    <InlineName
      label="关系名称"
      value={edge.label}
      commit={(value) => quick.renameRelationship(edge.id, value)}
    />
  ) : (
    <p className="font-semibold">{edge.label}</p>
  );
}

export function RelationshipInspector({
  graph,
  edge,
  quick,
  onSelectNode,
  onDispatchIntent,
}: EdgeProps) {
  const { canRoleify, canSetCardinality } = relationshipCapabilities(
    graph,
    edge,
  );
  const flow = edge.flowKind ?? 'primary';
  const kind = {
    references: '引用',
    plays_role: '扮演角色',
    signs: '签约创建',
  }[edge.kind];
  const source = graph.getEntity(edge.sourceRef);
  const target = graph.getEntity(edge.targetRef);
  return (
    <>
      <Card className="flex flex-col gap-2 p-2.5 shadow-inspector-card">
        <Badge>{kind}</Badge>
        <EdgeName edge={edge} quick={quick} />
        {edge.kind === 'signs' && (
          <p>
            《{source?.label}》→ 签约创建 →《{target?.label}》
          </p>
        )}
        <div className="flex flex-wrap items-center gap-1 text-muted-foreground">
          <code className="wrap-anywhere">{edge.id}</code> ·{' '}
          {RELATIONSHIP_FLOW_LABELS[flow]} ({flow})
        </div>
      </Card>
      <InspectorCard title="关联对象">
        {(
          [
            ['起点 →', source],
            ['→ 终点', target],
          ] as const
        ).map(([label, entity]) => {
          const context =
            entity && entity.category !== 'context' && entity.contextRef
              ? graph.getEntity(entity.contextRef)
              : undefined;
          return (
            <div key={label} className="flex items-baseline gap-2">
              <span className="shrink-0 text-muted-foreground">{label}</span>
              <Button
                size="xs"
                variant="ghost"
                className="h-auto min-w-0 justify-start py-1 text-left whitespace-normal"
                disabled={!entity || !onSelectNode}
                onClick={() => entity && onSelectNode?.(entity.id)}
              >
                {entity?.label ?? '关联对象待明确'}
                {context && `（${context.label}）`}
              </Button>
            </div>
          );
        })}
      </InspectorCard>
      <InspectorCard title="业务说明">
        <p>
          {edge.notes ??
            (edge.kind === 'signs'
              ? '签约时按值写入合同条款。'
              : `「${source?.label ?? '起点对象'}」${kind}「${target?.label ?? '终点对象'}」。`)}
        </p>
      </InspectorCard>
      {canRoleify && (
        <InspectorCard
          title="未隔离跨合同直连"
          className="border-l-[3px] border-l-warning"
        >
          <p>
            两份合同的履约确认直接相连。与 AI
            确认能力角色的业务含义和名称后，再审阅反转依赖的补丁。
          </p>
          <Button
            size="xs"
            variant="outline"
            disabled={!onDispatchIntent}
            onClick={() =>
              void onDispatchIntent?.({
                focus: { kind: 'relationship', edgeId: edge.id },
                prompt: roleificationIntent.prompt,
              })
            }
          >
            <Sparkles
              aria-hidden="true"
              className="size-3"
              data-icon="inline-start"
            />
            AI {roleificationIntent.label}
          </Button>
        </InspectorCard>
      )}
      {canSetCardinality && (
        <InspectorCard title="起终点基数">
          <div className="grid grid-cols-2 gap-2">
            {(['source', 'target'] as const).map((end) => {
              const label = end === 'source' ? '起点基数' : '终点基数';
              const card =
                end === 'source'
                  ? edge.sourceCardinality
                  : edge.targetCardinality;
              const values =
                card &&
                !cardinalityPresets.some(
                  (v) => cardinalityLabel(v) === cardinalityLabel(card),
                )
                  ? [card, ...cardinalityPresets]
                  : cardinalityPresets;
              return (
                <div key={end} className="flex min-w-0 flex-col gap-1">
                  <span>{label}</span>
                  <SelectField
                    aria-label={label}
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
                    {values.map((v) => (
                      <SelectItem
                        key={cardinalityLabel(v)}
                        value={cardinalityLabel(v)}
                      >
                        {cardinalityLabel(v)}
                      </SelectItem>
                    ))}
                  </SelectField>
                </div>
              );
            })}
          </div>
        </InspectorCard>
      )}
    </>
  );
}
