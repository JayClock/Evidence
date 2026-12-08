import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  checkWorkspacePath,
  type ApiSelectionDocument,
  type workspacePaths,
} from '@evidence-poc/evidence-model-io';
import type { HypermediaFormat } from '../hypermedia/format.js';
import { planDelivery, type DeliveryPlan } from './deliveryPlan.js';
import { writeDelivery } from './deliverySync.js';

interface WorkspaceDraftOptions {
  workspace: ReturnType<typeof workspacePaths>;
  document: DomainModelDocument;
  hypermediaFormat?: HypermediaFormat;
  selection?: ApiSelectionDocument;
  /** Set only when the caller is also committing a new route selection. */
  saveSelection?: boolean;
  isStillCurrent: () => boolean | Promise<boolean>;
  /** Allow another output of the same job to share this plan. */
  planned?: Promise<DeliveryPlan>;
}

export async function syncWorkspaceDraft(
  {
    workspace,
    document,
    hypermediaFormat,
    selection,
    saveSelection,
    isStillCurrent,
    planned,
  }: WorkspaceDraftOptions,
  write = writeDelivery,
) {
  const plan = await (planned ??
    planDelivery(document, hypermediaFormat, selection));
  if (!(await isStillCurrent())) return undefined;
  checkWorkspacePath(workspace.root, workspace.delivery, 'directory');
  const result = await write(workspace.delivery, plan, workspace.model, {
    selection: saveSelection ? selection : undefined,
    beforeCommit: async () => {
      if (!(await isStillCurrent()))
        throw new Error('SOURCE_CHANGED: 工作区已变更，未写入交付草稿。');
    },
  });
  return { plan, result };
}
