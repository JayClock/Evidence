import type { DomainModelDocument } from '@evidence/schema';
import { checkWorkspacePath, type workspacePaths } from '@evidence/model-io';
import { planDelivery, type DeliveryPlan } from './deliveryPlan.js';
import { writeDelivery } from './deliverySync.js';

interface WorkspaceDraftOptions {
  workspace: ReturnType<typeof workspacePaths>;
  document: DomainModelDocument;
  isStillCurrent: () => boolean | Promise<boolean>;
  /** Allow another output of the same job to share this plan. */
  planned?: Promise<DeliveryPlan>;
}

export async function syncWorkspaceDraft(
  { workspace, document, isStillCurrent, planned }: WorkspaceDraftOptions,
  write = writeDelivery,
) {
  const plan = await (planned ?? planDelivery(document));
  if (!(await isStillCurrent())) return undefined;
  checkWorkspacePath(workspace.root, workspace.delivery, 'directory');
  const result = await write(workspace.delivery, plan, workspace.model, {
    beforeCommit: async () => {
      if (!(await isStillCurrent()))
        throw new Error('SOURCE_CHANGED: 工作区已变更，未写入交付草稿。');
    },
  });
  return { plan, result };
}
