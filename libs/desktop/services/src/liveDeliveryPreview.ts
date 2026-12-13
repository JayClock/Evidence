import { checkNativeApiSensor } from '@evidence/sensors';
import {
  negativeDefensesOf,
  projectAcceptanceTests,
  projectCompiledExample,
} from '@evidence/acceptance-compiler';
import { fuzzReadinessOf } from '@evidence/api/delivery';
import {
  LiveDeliveryInputSchema,
  type LiveDeliveryInput,
  type LiveDeliveryPreview,
  type DeliverySyncStatus,
} from '@evidence/desktop-contracts/delivery';
import path from 'node:path';
import { equalJsonData, strictValidateDomainModel } from '@evidence/schema';
import {
  createWorkspaceRevisionGuard,
  readWorkspaceDeliverableInputs,
  syncWorkspacePipeline,
} from '@evidence/delivery-pipeline';
import type { UpdateDeliverySelectionInput } from '@evidence/desktop-contracts/delivery';
import {
  modelDigestOf,
  openWorkspace,
  parseDeliverySelection,
  readDeliverySelection,
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';

import {
  bindStoryFlowsToRoutes,
  buildDelivery,
  projectContractFlows,
  projectDomainContexts,
  projectDeliveryTopologySummary,
  readPublishedContract,
  projectCandidateReviewRoutes,
  type ApiSelectionDocument,
  type DeliveryPlan,
  type DeliverySyncResult,
} from '@evidence/api';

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
): Promise<LiveDeliveryPreview> => {
  const input = parseLiveDeliveryInput(request);
  const selection = selectionOverride ?? readDeliverySelection(input.rootPath);
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(input.rootPath),
  );
  const candidate = buildDelivery(
    input.document,
    selection,
    delivery,
    () => false,
  );
  const compiled = strictValidateDomainModel(input.document).valid
    ? projectAcceptanceTests(
        input.document,
        candidate.routes,
        undefined,
        candidate.openapi,
        {
          delivery: candidate,
          execution: { auth: delivery.auth, acceptance },
          readinessOnly: true,
        },
      )
    : undefined;
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    selection,
    baseSelection: input.baseSelection,
    publishedContract: readPublishedContract(input.rootPath),
    policy: delivery,
    baseDocument: input.baseDocument,
    includeExample: compiled ? projectCompiledExample(compiled) : () => false,
  });
  const diff = outcome.diff;
  const { graph, snapshot } = outcome;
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
      ...projectDeliveryTopologySummary(outcome.snapshot),
      network: outcome.snapshot.network,
      negativeDefenses: negativeDefensesOf(
        input.document,
        outcome.snapshot.routes,
        outcome.snapshot.openapi,
        outcome.snapshot,
        { auth: delivery.auth, acceptance },
      ),
      fuzzReadiness: fuzzReadinessOf(outcome.snapshot.openapi),
    },
    openapi: outcome.snapshot.openapi,
    diff,
    apiSummary: outcome.summary,
    domainContexts: projectDomainContexts(graph),
    contractFlows: projectContractFlows(graph),
    storyReadiness: compiled?.storyReadiness ?? [],
    acceptanceFlows:
      compiled?.flows.map(({ id, steps }) => ({
        id,
        steps: steps.map(
          ({
            ref,
            route,
            status,
            navigation,
            inputs,
            assertions,
            captures,
          }) => ({
            ref,
            method: route.method,
            path: route.path,
            status,
            navigation,
            inputs,
            assertions,
            captures,
          }),
        ),
      })) ?? [],
    storyFlows: bindStoryFlowsToRoutes(input.document, candidateRoutes).map(
      ({ fixtures, steps, inputEntities: _inputEntities, ...flow }) => ({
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
  const inputs = readWorkspaceDeliverableInputs(workspace);
  const { selection: previous } = inputs;
  if (
    input.expectedSelection &&
    !equalJsonData(parseDeliverySelection(input.expectedSelection), previous)
  )
    throw new Error('其他操作已更新接口清单，请核对最新勾选结果。');
  const requested = parseDeliverySelection({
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
  );
  if (
    input.expectedModelDigest &&
    analysis.modelDigest !== input.expectedModelDigest
  )
    throw new Error('模型已变更，请刷新接口清单。');
  const selection = {
    selectedOptionalRouteIds: analysis.candidateRoutes
      .filter((route) => route.selected && !route.locked)
      .map((route) => route.id)
      .sort(),
  };
  const guard = createWorkspaceRevisionGuard(workspace, {
    sourceDigest: modelDigestOf(saved.files),
    inputs,
    isCurrent: () => ownsProject(workspace.root),
  });
  const savedDraft = await syncWorkspacePipeline({
    workspace,
    document: saved.document,
    inputs,
    guard,
    selection,
    saveSelection: true,
  });
  if (!savedDraft) throw new Error('工作区已变更，请刷新接口清单。');
  return {
    ...analysis,
    selection,
    savedDelivery: savedDeliveryStatus(savedDraft.plan, savedDraft.result),
  };
}
