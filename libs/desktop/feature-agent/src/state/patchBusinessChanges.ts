import {
  createDomainGraph,
  type ModelDiff,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

export const PATCH_BUSINESS_LABELS = {
  fulfillment: '关联履约请求与确认',
  channelResponse: '关联询价与报价',
  subjectMatter: '关联交付标的物',
  compensation: '挂载违约补偿',
  escalation: '记录争议升级',
  terminalRemedy: '记录救济终点',
  evidenceSocket: '关联角色化凭证',
  story: '更新领域故事',
} as const;

export type PatchBusinessChange = keyof typeof PATCH_BUSINESS_LABELS;

/** Describe the relationships and stories changed by a model patch. */
export const describeBusinessChanges = (
  diff: ModelDiff,
  document: DomainModelDocument,
): readonly PatchBusinessChange[] => {
  const graph = createDomainGraph(document);
  const changes = new Set<PatchBusinessChange>();
  if (diff.stories.some((story) => story.changeType !== 'unchanged'))
    changes.add('story');
  for (const { changeType, base, target, fields } of diff.relationships) {
    if (target === undefined) continue;
    const introduced =
      changeType === 'added' ||
      (changeType === 'modified' &&
        (fields?.some(
          (field) =>
            field === 'kind' ||
            field === 'flowKind' ||
            field === 'sourceRef' ||
            field === 'targetRef',
        ) ||
          (base?.terminalRemedyKind === undefined &&
            target.terminalRemedyKind !== undefined)));
    if (!introduced) continue;
    const kind = graph.classifyRelationshipSemantic(target);
    if (kind !== undefined) changes.add(kind);
  }
  return [...changes];
};
