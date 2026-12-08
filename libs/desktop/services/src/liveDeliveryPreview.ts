import { checkNativeApiSensor } from '@evidence-poc/evidence-agent-sensors';
import { deliveryPreviewOf } from './deliveryTopology.js';
import { negativeDeliveryPreviewOf } from './negativeDeliveryPreview.js';
import {
  LiveDeliveryInputSchema,
  type LiveDeliveryInput,
  type LiveDeliveryPreview,
  type DeliverySyncStatus,
} from '@evidence-poc/desktop-contracts/delivery';
import path from 'node:path';
import { equalJsonData } from '@evidence-poc/evidence-schema';
import { resolveEffectiveWorkspaceConfig } from '@evidence-poc/evidence-acceptance';
import type { UpdateDeliverySelectionInput } from '@evidence-poc/desktop-contracts/delivery';
import {
  modelDigestOf,
  openWorkspace,
  parseDeliverySelection,
  readDeliverySelection,
  readModelDirectory,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';

import {
  bindStoryFlowsToRoutes,
  projectContractFlows,
  projectDomainContexts,
  readPublishedContract,
  projectCandidateReviewRoutes,
  syncWorkspaceDraft,
  type ApiSelectionDocument,
  type HypermediaFormat,
  type DeliveryPlan,
  type DeliverySyncResult,
} from '@evidence-poc/evidence-api';

/**
 * Turning a project's model into the documents a delivery hand-off consists of.
 *
 * Live previews show the authoring revision; saved MCP hand-offs read disk.
 * Automatic draft delivery writes a single validated contract.
 */

export function savedDeliveryStatus(
  plan: DeliveryPlan,
  result: DeliverySyncResult,
): DeliverySyncStatus {
  const issues = plan.issues.map(({ message }) => message);
  return result.status === 'blocked'
    ? { kind: 'blocked', error: issues.join('；') }
    : { kind: 'synced', directory: result.directory, issues };
}

export function parseLiveDeliveryInput(input: unknown): LiveDeliveryInput {
  const parsed = LiveDeliveryInputSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.path[0];
    throw new Error(
      first === 'document' || first === 'baseDocument'
        ? '无效的模型快照。'
        : '无效的 API 预览请求。',
    );
  }
  if (!path.isAbsolute(parsed.data.rootPath))
    throw new Error('无效的 API 预览请求。');
  return parsed.data;
}

export const livePreviewOf = async (
  request: LiveDeliveryInput,
  selectionOverride?: ApiSelectionDocument,
  formatOverride?: HypermediaFormat,
): Promise<LiveDeliveryPreview> => {
  const input = parseLiveDeliveryInput(request);
  const selection = selectionOverride ?? readDeliverySelection(input.rootPath);
  const hypermediaFormat =
    formatOverride ??
    readWorkspaceConfig(input.rootPath).delivery?.hypermediaFormat;
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    selection,
    baseSelection: input.baseSelection,
    publishedContract: readPublishedContract(input.rootPath),
    hypermediaFormat,
    baseDocument: input.baseDocument,
  });
  const diff = outcome.diff;
  const { graph, snapshot } = outcome;
  const format = snapshot.hypermediaFormat;
  const candidateRoutes = projectCandidateReviewRoutes(
    graph,
    snapshot,
    outcome.candidateRoutes,
  );

  return {
    revision: input.revision,
    modelDigest: outcome.snapshot.digests.model,
    baseModelDigest: diff?.baseModelDigest ?? null,
    changeLog: diff?.changelog ?? '当前模型与会话基线无法比较。',
    issues: outcome.issues,
    preview: {
      ...deliveryPreviewOf(outcome.snapshot),
      network: outcome.snapshot.network,
      ...negativeDeliveryPreviewOf(
        input.document,
        outcome.snapshot.routes,
        outcome.snapshot.openapi,
        outcome.snapshot,
      ),
    },
    hypermediaFormat: format,
    openapi: outcome.snapshot.openapi,
    diff,
    apiSummary: outcome.summary,
    domainContexts: projectDomainContexts(graph),
    contractFlows: projectContractFlows(graph),
    storyFlows: bindStoryFlowsToRoutes(input.document, candidateRoutes).map(
      ({ fixtures, steps, ...flow }) => ({
        ...flow,
        domainSeedEntityRefs: [
          ...new Set(fixtures.map(({ workObjectRef }) => workObjectRef)),
        ],
        steps: steps.map(({ route, source: _source, ...step }) => ({
          ...step,
          routeId: route?.id ?? null,
        })),
      }),
    ),
    selection,
    candidateRoutes,
    reviewRoutes: candidateRoutes.filter((route) => route.selected),
  };
};

/** Update the persisted route selection only against the authorized saved revision. */
export async function updateLiveDeliverySelection(
  input: UpdateDeliverySelectionInput,
  ownsProject: (root: string) => boolean,
): Promise<LiveDeliveryPreview> {
  if (!path.isAbsolute(input.rootPath) || !ownsProject(input.rootPath))
    throw new Error('当前窗口未打开此工作区。');
  const workspace = openWorkspace(input.rootPath);
  const format = () =>
    resolveEffectiveWorkspaceConfig(
      workspace,
      readWorkspaceConfig(workspace.root),
    ).delivery.hypermediaFormat;
  const hypermediaFormat = format();
  const previous = readDeliverySelection(workspace.root);
  if (
    input.expectedSelection &&
    !equalJsonData(parseDeliverySelection(input.expectedSelection), previous)
  )
    throw new Error('其他操作已更新接口清单，请核对最新勾选结果。');
  const requested = parseDeliverySelection({
    schemaVersion: '1.0',
    selectedOptionalRouteIds: input.selectedOptionalRouteIds,
  });
  const saved = await readModelDirectory(workspace.model);
  if (saved.issues.length)
    throw new Error(saved.issues.map((issue) => issue.message).join('\n'));
  const analysis = await livePreviewOf(
    {
      rootPath: workspace.root,
      revision: input.revision ?? 0,
      document: saved.document,
      baseDocument: input.baseDocument ?? saved.document,
      baseSelection: input.baseSelection ?? previous,
    },
    requested,
    hypermediaFormat,
  );
  if (
    input.expectedModelDigest &&
    analysis.modelDigest !== input.expectedModelDigest
  )
    throw new Error('模型已变更，请刷新接口清单。');
  const selection = {
    schemaVersion: '1.0' as const,
    selectedOptionalRouteIds: analysis.candidateRoutes
      .filter((route) => route.selected && !route.locked)
      .map((route) => route.id)
      .sort(),
  };
  const savedDraft = await syncWorkspaceDraft({
    workspace,
    document: saved.document,
    hypermediaFormat: analysis.hypermediaFormat,
    selection,
    saveSelection: true,
    isStillCurrent: async () => {
      if (!ownsProject(workspace.root)) return false;
      const current = await readModelDirectory(workspace.model);
      return (
        !current.issues.length &&
        format() === hypermediaFormat &&
        modelDigestOf(current.files) === modelDigestOf(saved.files) &&
        equalJsonData(previous, readDeliverySelection(workspace.root)) &&
        ownsProject(workspace.root)
      );
    },
  });
  if (!savedDraft) throw new Error('工作区已变更，请刷新接口清单。');
  return {
    ...analysis,
    selection,
    savedDelivery: savedDeliveryStatus(savedDraft.plan, savedDraft.result),
  };
}
