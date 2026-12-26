import {
  storyRoleLabel,
  type StoryRole,
  type StoryScene,
} from '@evidence/model-core';

export function businessStoryRoleLabel(role: StoryRole, includeParties = true) {
  const { instanceName, roleId, roleLabel } = role;
  if (!instanceName) return includeParties ? storyRoleLabel(role) : roleLabel;
  return instanceName === roleLabel || roleLabel === roleId
    ? instanceName
    : `${instanceName}（${roleLabel}）`;
}

export function storyStepHeading(scene: StoryScene, engineering = false) {
  const { actor, recipient, actionPhrase } = scene.activity;
  if (engineering || (!actor.instanceName && !recipient?.instanceName))
    return scene.narrative.headline;

  const handoff =
    recipient && recipient.roleId !== actor.roleId
      ? ` · 接收方 ${businessStoryRoleLabel(recipient, false)}`
      : '';
  return `${businessStoryRoleLabel(actor, false)}${actionPhrase}${handoff}`;
}
