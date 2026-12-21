import { openWorkspace, readStableModelRoot } from '@evidence/model-io';
import type { ValidationReport } from '@evidence/acceptance-compiler';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
  verifyWorkspaceImplementation,
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  type WorkspaceDeliverablesPlan,
  type DeliverableDifference,
} from '@evidence/delivery-pipeline';
import type { Publication } from './workspaceOwner.js';
import { withWorkspaceLease } from './lease.js';

export async function deliverySource(root: string) {
  const workspace = openWorkspace(root);
  const { document, digest, changedDuringRead, sourcePaths, issues } =
    await readStableModelRoot(workspace.model, { verifyUnchanged: true });
  if (changedDuringRead)
    throw Error('SOURCE_CHANGED: FM 输入在读取期间发生变化');
  if (issues.length)
    throw Error(
      'FM_INVALID:\n' +
        issues.map((issue) => issue.path + ': ' + issue.message).join('\n'),
    );
  return {
    workspace,
    document,
    sourceDigest: digest,
    sourcePaths,
  };
}
export type DeliveryOptions = Pick<
  Parameters<typeof planWorkspaceDeliverables>[2],
  'openapi' | 'tests' | 'verify' | 'removal' | 'overrides'
>;
export interface DeliveryResult {
  plan: WorkspaceDeliverablesPlan;
  differences: DeliverableDifference[];
  implementationValidation?: ValidationReport;
  sourceDigest: string;
}
/** The caller owns a write lease for publication. Verification never takes ownership. */
export async function planAndDeliver(
  root: string,
  options: DeliveryOptions,
  isCurrent: () => boolean,
  expectedDigest?: string,
  publication?: Publication,
): Promise<DeliveryResult> {
  const { workspace, document, sourceDigest, sourcePaths } =
    await deliverySource(root);
  if (expectedDigest !== undefined && expectedDigest !== sourceDigest)
    throw Error('SOURCE_CHANGED');
  const inputs = readWorkspaceDeliverableInputs(workspace, options);
  const guard = createWorkspaceRevisionGuard(workspace, {
    sourceDigest,
    inputs,
    isCurrent,
  });
  const plan = await planWorkspaceDeliverables(workspace, document, {
    ...options,
    inputs,
    sourcePaths,
  });
  if (options.verify) {
    const verify = async () => ({
      differences: verifyWorkspaceDeliverables(workspace, plan),
      implementationValidation: verifyWorkspaceImplementation(workspace, plan),
    });
    const checked = await (publication ? publication.read(verify) : verify());
    if (await guard()) return { plan, ...checked, sourceDigest };
  } else if (
    (await commitWorkspaceDeliverables(workspace, plan, {
      beforeCommit: guard,
      publish: publication?.publish.bind(publication),
    })) &&
    (await guard())
  )
    return { plan, differences: [], sourceDigest };
  throw Error('SOURCE_CHANGED: delivery revision is no longer current');
}
export function deliverWorkspace(root: string, options: DeliveryOptions) {
  const run = () => planAndDeliver(root, options, () => true);
  return options.verify ? run() : withWorkspaceLease([root], run);
}
export async function reviewRemovals(root: string) {
  let operations: string[] = [];
  let digest: string | undefined;
  await deliverWorkspace(root, {
    openapi: true,
    tests: false,
    verify: true,
    removal: {
      review: (items, hash) => {
        operations = items;
        digest = hash;
      },
    },
  });
  return { operations, digest };
}
