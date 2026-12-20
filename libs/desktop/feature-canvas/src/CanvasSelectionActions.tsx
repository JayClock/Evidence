import { useState, type ReactNode } from 'react';
import { BookOpen, Ellipsis, Sparkles } from 'lucide-react';
import { domainContextOf } from '@evidence/canvas-interaction';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';
import {
  cardinalityPresets,
  roleificationIntent,
  type CanvasAiIntent,
  type CanvasQuickMutatorActions,
} from '@evidence/desktop-contracts/canvas';
import {
  relationshipCapabilities,
  type DomainGraph,
} from '@evidence/model-core';
import type { ModelSelection } from '@evidence/model-session/view';
import type { CardinalityAST } from '@evidence/schema';
import { InlineName } from './InlineName';

interface SelectionActionsProps {
  engineeringLens: boolean;
  graph: DomainGraph;
  selection: ModelSelection;
  onQuickMutate?: CanvasQuickMutatorActions;
  onDispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
  onViewConcept?: (entityId?: string) => void;
  onOpenDomain?: (id: string) => void;
  storyAction?: ReactNode;
}

const groupClass =
  'pointer-events-auto flex max-w-full flex-col gap-1.5 rounded-md border border-border bg-surface p-2 text-xs shadow-hud';

export function CanvasSelectionActions({
  engineeringLens,
  graph,
  selection,
  onQuickMutate: quick,
  onDispatchIntent,
  onViewConcept,
  onOpenDomain,
  storyAction,
}: SelectionActionsProps) {
  if (selection.kind === 'relationship') {
    if (!engineeringLens) return null;
    const edge = graph.getRelationship(selection.edgeId);
    if (!edge) return null;
    const { canSetCardinality, canRoleify } = relationshipCapabilities(
      graph,
      edge,
    );
    return (
      <div
        key={edge.id}
        role="group"
        aria-label="关系操作"
        className={groupClass}
      >
        <strong className="wrap-anywhere">{edge.label}</strong>
        <div className="flex flex-wrap items-center gap-1.5">
          {quick && (
            <InlineName
              label="关系名称"
              value={edge.label}
              commit={(label) => quick.renameRelationship(edge.id, label)}
            />
          )}
          {canSetCardinality &&
            (['source', 'target'] as const).map((end) => (
              <CardinalitySelect
                key={end}
                label={end === 'source' ? '起点基数' : '终点基数'}
                value={
                  end === 'source'
                    ? edge.sourceCardinality
                    : edge.targetCardinality
                }
                onChange={
                  quick &&
                  ((cardinality) =>
                    quick.updateCardinality({
                      relationshipId: edge.id,
                      end,
                      cardinality,
                    }))
                }
              />
            ))}
          {canRoleify && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="border-warning text-warning"
              disabled={!onDispatchIntent}
              onClick={() =>
                void onDispatchIntent?.({
                  focus: { kind: 'relationship', edgeId: edge.id },
                  prompt: roleificationIntent.prompt,
                })
              }
            >
              <Sparkles aria-hidden="true" data-icon="inline-start" /> AI
              角色化隔离
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="text-destructive"
            disabled={!quick}
            onClick={() => quick?.deleteSelection(selection)}
          >
            删除关系
          </Button>
        </div>
      </div>
    );
  }
  if (selection.kind !== 'entities') return null;
  const [nodeId] = selection.nodeIds;
  const entity =
    nodeId && selection.nodeIds.length === 1
      ? graph.getEntity(nodeId)
      : undefined;
  if (!entity && selection.nodeIds.length <= 1) return null;
  const glossaryAction = onViewConcept && (
    <Button
      type="button"
      variant="outline"
      size="xs"
      aria-haspopup="dialog"
      onClick={() => onViewConcept(entity?.id)}
    >
      <BookOpen aria-hidden="true" data-icon="inline-start" />
      查看概念词典
    </Button>
  );
  if (!entity || !engineeringLens) {
    const currentStoryAction = entity && storyAction;
    return currentStoryAction || glossaryAction ? (
      <div className="pointer-events-auto flex flex-wrap justify-center gap-1.5">
        {currentStoryAction}
        {glossaryAction}
      </div>
    ) : null;
  }
  const context = domainContextOf(graph, entity.id);
  return (
    <div
      key={entity.id}
      role="group"
      aria-label="对象操作"
      className={groupClass}
    >
      <strong className="wrap-anywhere">{entity.label}</strong>
      <div className="flex flex-wrap items-center gap-1.5">
        {quick && (
          <InlineName
            label="对象名称"
            value={entity.label}
            commit={(label) =>
              quick.renameEntity({ entityId: entity.id, label })
            }
          />
        )}
        {context && onOpenDomain && (
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => onOpenDomain(context.id)}
          >
            查看所属聚合
          </Button>
        )}
        {storyAction}
        {glossaryAction}
        {quick && (
          <DeleteEntity
            label={entity.label}
            onDelete={() => quick.deleteSelection(selection)}
          />
        )}
      </div>
    </div>
  );
}

const cardLabel = ({ min, max }: CardinalityAST) =>
  min === 1 && max === 1 ? '1' : `${min}..${max === 'many' ? '*' : max}`;
const cardKey = ({ min, max }: CardinalityAST) => `${min}:${max}`;

function CardinalitySelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: CardinalityAST;
  onChange?: (value?: CardinalityAST) => void;
}) {
  const values =
    value &&
    !cardinalityPresets.some((preset) => cardKey(preset) === cardKey(value))
      ? [...cardinalityPresets, value]
      : cardinalityPresets;
  return (
    <div className="inline-flex items-center gap-1 text-muted-foreground">
      {label}
      <SelectField
        aria-label={label}
        size="xs"
        value={value ? cardKey(value) : ''}
        disabled={!onChange}
        onValueChange={(key) =>
          onChange?.(values.find((preset) => cardKey(preset) === key))
        }
      >
        <SelectItem value="">未声明</SelectItem>
        {values.map((preset) => (
          <SelectItem key={cardKey(preset)} value={cardKey(preset)}>
            {cardLabel(preset)}
          </SelectItem>
        ))}
      </SelectField>
    </div>
  );
}

function DeleteEntity({
  label,
  onDelete,
}: {
  label: string;
  onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="更多操作"
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() => setConfirm(true)}
          >
            删除对象
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogTitle>删除「{label}」？</AlertDialogTitle>
          <AlertDialogDescription>
            相关连线及依赖也可能一并移除。可撤回此操作。
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={onDelete}>删除对象</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
