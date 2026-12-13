import {
  indexStoryReview,
  projectDisputeEvidenceChain,
} from '@evidence/model-core';
import {
  equalJsonData,
  type Assumption,
  type AssumptionResolution,
  type DisputePlayback,
  type DomainModelDocument,
} from '@evidence/schema';

export function recordAssumptions(
  draft: DomainModelDocument,
  assumptions: Assumption[],
) {
  const current = new Map(
    (draft.assumptions ?? []).map((item) => [item.id, item]),
  );
  const createdIds: string[] = [];
  for (const item of assumptions) {
    const previous = current.get(item.id);
    if (previous && previous.status !== 'ai_assumed')
      throw new Error('已拍板的假设须经业务方重新选择。');
    if (!previous) createdIds.push(item.id);
    current.set(item.id, { ...item, status: 'ai_assumed' });
  }
  draft.assumptions = [...current.values()];
  return { createdIds };
}

export function resolveAssumptions(
  draft: DomainModelDocument,
  resolutions: AssumptionResolution[],
) {
  const current = new Map(
    (draft.assumptions ?? []).map((item) => [item.id, item]),
  );
  for (const resolution of resolutions) {
    const item = current.get(resolution.id);
    if (!item) throw new Error(`假设「${resolution.id}」已不存在。`);
    switch (resolution.action) {
      case 'confirm':
        item.status = 'user_confirmed';
        break;
      case 'dismiss':
        item.status = 'dismissed';
        break;
      case 'reopen':
        item.status = 'ai_assumed';
        break;
      case 'override':
        item.alternatives = item.alternatives.map((option) =>
          option.label === resolution.choice
            ? {
                ...option,
                label: item.currentChoice,
                businessEffect: `恢复原口径：${item.currentChoice}`,
              }
            : option,
        );
        item.currentChoice = resolution.choice;
        item.status = 'user_overridden';
        break;
      case 'select_alternative': {
        const alternative = item.alternatives.find(
          ({ id }) => id === resolution.alternativeId,
        );
        if (!alternative) throw new Error('所选备选口径已变化。');
        const previous = item.currentChoice;
        item.currentChoice = alternative.label;
        item.status = 'user_overridden';
        item.alternatives = item.alternatives.map((option) =>
          option.id === alternative.id
            ? {
                ...option,
                label: previous,
                businessEffect: `恢复原口径：${previous}`,
              }
            : option,
        );
        break;
      }
    }
  }
  return { createdIds: [] };
}

export function upsertDisputePlaybacks(
  draft: DomainModelDocument,
  disputes: DisputePlayback[],
) {
  const current = new Map(
    (draft.disputes ?? []).map((item) => [item.id, item]),
  );
  const createdIds: string[] = [];
  for (const proposed of disputes) {
    const previous = current.get(proposed.id);
    const item = previous?.fieldTarget
      ? { ...proposed, fieldTarget: previous.fieldTarget }
      : proposed;
    if (!previous) createdIds.push(item.id);
    const unchanged =
      previous && equalJsonData({ ...previous, status: item.status }, item);
    current.set(
      item.id,
      unchanged ? previous : { ...item, status: 'pending_review' },
    );
  }
  draft.disputes = [...current.values()];
  return { createdIds };
}

export function reviewDispute(
  draft: DomainModelDocument,
  id: string,
  status: 'accepted' | 'gap_reported',
) {
  const dispute = draft.disputes?.find((item) => item.id === id);
  if (!dispute) throw new Error('该争议已不存在。');
  if (
    status === 'accepted' &&
    projectDisputeEvidenceChain(indexStoryReview(draft), dispute).some(
      (item) => item.status !== 'supported',
    )
  )
    throw new Error('请先补齐或核对有缺口的凭证。');
  dispute.status = status;
  return { createdIds: [] };
}
