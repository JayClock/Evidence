import {
  isRoleEntity,
  type DomainStoryAST,
  type EntityAST,
} from '@evidence/schema';

export function storyCastBindingIssue(
  roleRef: string,
  story: DomainStoryAST,
  entities: ReadonlyMap<string, EntityAST>,
): string | undefined {
  if (!isRoleEntity(entities.get(roleRef)))
    return `expected a role at '${roleRef}'`;
  if (
    !story.steps.some(
      ({ actorRef, targetActorRef }) =>
        actorRef === roleRef || targetActorRef === roleRef,
    )
  )
    return `role '${roleRef}' must act or receive in story '${story.id}'`;
  return undefined;
}
