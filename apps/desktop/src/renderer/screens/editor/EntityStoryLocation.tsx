import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@evidence/desktop-ui-kit';
import type { StoryLocation } from '@evidence/desktop-feature-story';
import type { FlowScenarioTrace } from '@evidence/model-core';

export type EntityStoryTarget = Pick<StoryLocation, 'flowId' | 'stepKey'> & {
  label: string;
};

export function indexEntityStoryTargets(flows: readonly FlowScenarioTrace[]) {
  const index = new Map<string, EntityStoryTarget[]>();
  for (const flow of flows) {
    const facts = new Map(
      [...flow.steps, ...flow.fixtures].map(({ ref, entityId }) => [
        ref,
        entityId,
      ]),
    );
    const steps = flow.steps.filter(
      (step) => flow.journey || step.origin === 'local',
    );
    steps.forEach((step, indexInStory) => {
      const target = {
        flowId: flow.flowId,
        stepKey: step.ref,
        label: [
          flow.flowTitle,
          flow.source === 'structural' ? '仅预览' : undefined,
          step.instanceLabel ?? step.prerequisiteAlias,
          `第 ${indexInStory + 1} 步 ${step.entityLabel}`,
        ]
          .filter(Boolean)
          .join(' · '),
      };
      const ids = new Set([
        step.entityId,
        step.actorRef,
        step.targetActorRef,
        step.responsibleRoleRef,
        step.contextRef,
        ...step.basedOn.map((ref) => facts.get(ref)),
      ]);
      for (const id of ids) {
        if (!id) continue;
        const targets = index.get(id) ?? [];
        targets.push(target);
        index.set(id, targets);
      }
    });
  }
  return index;
}

export function EntityStoryLocation({
  targets,
  label,
  onLocate,
}: {
  targets?: readonly EntityStoryTarget[];
  label: string;
  onLocate: (target: EntityStoryTarget) => void;
}) {
  if (!targets?.length) return null;
  if (targets.length === 1)
    return (
      <Button
        type="button"
        size="xs"
        variant="outline"
        onClick={() => onLocate(targets[0]!)}
      >
        {label}
      </Button>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="xs" variant="outline">
          {label}
          <span aria-hidden="true">({targets.length})</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        aria-label={label}
        className="max-h-56 max-w-[min(24rem,90vw)] overflow-auto"
      >
        <DropdownMenuGroup>
          {targets.map((target) => (
            <DropdownMenuItem
              key={JSON.stringify([target.flowId, target.stepKey])}
              onSelect={() => onLocate(target)}
            >
              {target.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
