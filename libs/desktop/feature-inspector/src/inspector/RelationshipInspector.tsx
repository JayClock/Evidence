import {
  Badge,
  Button,
  Card,
  SelectField,
  SelectItem,
} from '@evidence-poc/desktop-ui-kit';
import { Sparkles } from 'lucide-react';
import {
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
  roleificationIntent,
  type CanvasAiIntent,
  type CanvasQuickMutatorActions,
} from '@evidence-poc/desktop-contracts/canvas';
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

function BusinessRelationshipPane({
  graph,
  edge,
  quick,
  onSelectNode,
}: EdgeProps) {
  const kind = edge.kind === 'references' ? '引用' : '扮演角色';
  const source = graph.getEntity(edge.sourceRef);
  const target = graph.getEntity(edge.targetRef);
  return (
    <>
      <Card className="flex flex-col gap-2 bg-background p-2.5">
        <Badge>{kind}</Badge>
        <EdgeName edge={edge} quick={quick} />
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
      <InspectorCard title="业务说明" className="bg-background">
        <p>
          {edge.notes ??
            `「${source?.label ?? '起点对象'}」${kind}「${target?.label ?? '终点对象'}」。`}
        </p>
      </InspectorCard>
    </>
  );
}

function DevRelationshipPane({
  graph,
  edge,
  quick,
  onDispatchIntent,
}: EdgeProps) {
  const { canRoleify, canSetCardinality } = relationshipCapabilities(
    graph,
    edge,
  );
  const flow = edge.flowKind ?? 'primary';
  return (
    <>
      <Card className="flex flex-col gap-2 bg-background p-2.5">
        <code className="wrap-anywhere text-dev-accent">{edge.id}</code>
        <div className="flex flex-wrap items-center gap-1">
          <EdgeName edge={edge} quick={quick} />
          <span>
            · {RELATIONSHIP_FLOW_LABELS[flow]} ({flow})
          </span>
        </div>
      </Card>
      {canRoleify && (
        <InspectorCard
          title="未隔离跨合同直连"
          className="border-warning-border bg-warning-subtle"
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

export function RelationshipInspector({
  devMode,
  ...props
}: EdgeProps & { devMode: boolean }) {
  return devMode ? (
    <DevRelationshipPane {...props} />
  ) : (
    <BusinessRelationshipPane {...props} />
  );
}
