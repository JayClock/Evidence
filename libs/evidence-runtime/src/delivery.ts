import {
  readRegularFile,
  openWorkspace,
  readStableModelRoot,
} from '@evidence/model-io';
import type { ValidationReport } from '@evidence/acceptance-compiler';
import {
  compareImplementationImpact,
  readClientBinding,
  type ImplementationImpactResult,
} from '@evidence/acceptance';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  projectWorkspaceImplementation,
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
async function implementationManifestFromSource(root: string) {
  const { workspace, document, sourcePaths } = await deliverySource(root);
  const { effectiveConfig } = readWorkspaceDeliverableInputs(workspace);
  const projection = await projectWorkspaceImplementation(document, {
    effectiveConfig,
    sourcePaths,
    publication: true,
  });
  if (projection.kind !== 'publication')
    throw new Error('Expected an implementation manifest');
  return projection.artifacts.manifest;
}

export async function implementationImpact(
  root: string,
  baseline?: string,
  bindings?: { before: string; after: string },
): Promise<ImplementationImpactResult> {
  if (!baseline)
    return {
      status: 'unknown',
      reason: 'A baseline workspace is required.',
    };
  const current = await implementationManifestFromSource(root);
  const previous =
    baseline === root
      ? current
      : await implementationManifestFromSource(baseline);
  if (!bindings) return compareImplementationImpact(previous, current);
  function readBinding(file: string, manifest: typeof current) {
    const bytes = readRegularFile(file);
    if (!bytes) throw new Error('CLIENT_BINDING_MISSING');
    const binding = readClientBinding(JSON.parse(bytes.toString('utf8')));
    if (
      binding.source.modelDigest !== manifest.source.modelDigest ||
      binding.source.modelId !== manifest.source.modelId ||
      binding.source.policyDigest !== manifest.source.policyDigest
    )
      throw new Error('CLIENT_BINDING_SOURCE');
    return binding;
  }
  return compareImplementationImpact(previous, current, {
    before: readBinding(bindings.before, previous),
    after: readBinding(bindings.after, current),
  });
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
