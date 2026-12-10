import {
  equalJsonData,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  modelDigestOf,
  readDeliverySelection,
  readModelRootBytes,
  readWorkspaceConfig,
  type ApiSelectionDocument,
  type workspacePaths,
} from '@evidence/model-io';
import {
  buildDelivery,
  planDelivery,
  syncWorkspaceDraft,
  writeDelivery,
  type DeliveryPlan,
  type DeliverySyncResult,
} from '@evidence/api';
import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
} from './syncDeliverables.js';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import type { renderDeliverables } from './renderDeliverables.js';

type Workspace = ReturnType<typeof workspacePaths>;
type Inputs = ReturnType<typeof readWorkspaceDeliverableInputs>;
export type WorkspaceModelFingerprint = (
  rootPath: string,
) => Promise<string | null>;

const fingerprintOf = async (workspace: Workspace) => {
  const files = await readModelRootBytes(workspace.model);
  return files.length
    ? modelDigestOf(files.map(({ path, bytes }) => ({ path, content: bytes })))
    : null;
};

/** Bind one job to the saved model bytes, selection, settings, and caller lifetime. */
export function createWorkspaceRevisionGuard(
  workspace: Workspace,
  {
    sourceDigest,
    inputs = readWorkspaceDeliverableInputs(workspace),
    isCurrent = () => true,
    fingerprint = () => fingerprintOf(workspace),
  }: {
    sourceDigest: string;
    inputs?: Inputs;
    isCurrent?: () => boolean;
    fingerprint?: WorkspaceModelFingerprint;
  },
) {
  return async () =>
    isCurrent() &&
    (await fingerprint(workspace.root)) === sourceDigest &&
    isCurrent() &&
    equalJsonData(readDeliverySelection(workspace.root), inputs.selection) &&
    equalJsonData(readWorkspaceConfig(workspace.root), inputs.config);
}

export type WorkspaceAcceptanceSync =
  | { kind: 'synced'; flows: number }
  | { kind: 'empty' }
  | { kind: 'blocked' | 'failed'; error: string };

export type WorkspacePipelineTools = {
  plan?: typeof planDelivery;
  writeDelivery?: typeof writeDelivery;
  renderAcceptance?: typeof renderDeliverables;
};

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Draft-only jobs never authorize a release; autosync callers can opt into both. */
export async function syncWorkspacePipeline({
  workspace,
  document,
  inputs,
  guard,
  selection = inputs.selection,
  saveSelection,
  rulePaths,
  onDraft,
  onAcceptance,
  sensors,
  onStart,
  tools = {},
}: {
  workspace: Workspace;
  document: DomainModelDocument;
  inputs: Inputs;
  guard: () => Promise<boolean>;
  selection?: ApiSelectionDocument;
  saveSelection?: boolean;
  rulePaths?: ReadonlyMap<string, string>;
  onStart?: () => void;
  onDraft?: (
    result:
      | { plan: DeliveryPlan; result: DeliverySyncResult }
      | { error: string },
  ) => void;
  /** Providing this callback opts into guarded release/acceptance sync. */
  onAcceptance?: (status: WorkspaceAcceptanceSync) => void;
  /** Optional observation alongside delivery; callers own the report type. */
  sensors?: (isStillCurrent: () => Promise<boolean>) => Promise<void>;
  tools?: WorkspacePipelineTools;
}) {
  if (!(await guard())) return;
  onStart?.();
  const { delivery, acceptance } = inputs.effectiveConfig;
  const compiledRefs = new Set<string>();
  let hasReadyPrefix = false;
  const planned = Promise.resolve().then(() => {
    if (strictValidateDomainModel(document).valid && document.stories.length) {
      const snapshot = buildDelivery(
        document,
        selection,
        delivery,
        () => false,
      );
      const result = projectAcceptanceTests(
        document,
        snapshot.routes,
        undefined,
        snapshot.openapi,
        {
          delivery: snapshot,
          execution: { auth: delivery.auth, acceptance },
          readinessOnly: true,
        },
      );
      hasReadyPrefix = result.flows.length > 0;
      for (const flow of result.flows)
        for (const { ref } of [...flow.steps, ...flow.domainSeeds])
          compiledRefs.add(ref);
    }
    return (tools.plan ?? planDelivery)(
      document,
      selection,
      delivery,
      (example) => compiledRefs.has(`${example.storyId}#${example.stepId}`),
    );
  });
  async function draft() {
    try {
      const synced = await syncWorkspaceDraft(
        {
          workspace,
          document,
          planned,
          selection,
          saveSelection,
          isStillCurrent: guard,
        },
        tools.writeDelivery,
      );
      if (synced) onDraft?.(synced);
      return synced;
    } catch (error) {
      if (!onDraft) throw error;
      onDraft({ error: message(error) });
      return undefined;
    }
  }
  async function release(publish: NonNullable<typeof onAcceptance>) {
    let deliverables: Awaited<ReturnType<typeof planWorkspaceDeliverables>>;
    try {
      const projection = await planned;
      if (!(await guard())) return;
      const structuralGapsOnly = projection.issues.every(
        ({ severity, code }) =>
          severity !== 'error' || code === 'FM_INCOMPLETE',
      );
      if (
        projection.status === 'blocked' &&
        (!hasReadyPrefix || !structuralGapsOnly)
      ) {
        const workflows = await planWorkspaceDeliverables(workspace, document, {
          inputs,
          openapi: false,
          tests: false,
          workflows: 'missing-only',
        });
        if (
          workflows.workflows &&
          !(await commitWorkspaceDeliverables(workspace, workflows, {
            beforeCommit: guard,
          }))
        )
          return;
        publish({
          kind: 'blocked',
          error: 'API 草稿存在阻断，保留上一次发布契约与验收产物。',
        });
        return;
      }
      deliverables = await planWorkspaceDeliverables(workspace, document, {
        inputs,
        openapi: true,
        tests: document.stories.length > 0,
        clearAcceptance: true,
        workspaceMetadata: false,
        rulePaths,
        render: tools.renderAcceptance,
      });
    } catch (error) {
      publish({ kind: 'blocked', error: message(error) });
      return;
    }
    try {
      if (
        !(await commitWorkspaceDeliverables(workspace, deliverables, {
          beforeCommit: guard,
          guardExternalEdits: true,
        }))
      )
        return;
      const flows = deliverables.stats?.flowCount ?? 0;
      publish(flows ? { kind: 'synced', flows } : { kind: 'empty' });
    } catch (error) {
      publish({ kind: 'failed', error: message(error) });
    }
  }
  const [synced] = await Promise.all([
    draft(),
    onAcceptance && release(onAcceptance),
    sensors?.(guard),
  ]);
  return synced;
}
