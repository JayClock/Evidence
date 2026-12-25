import {
  projectCompiledExample,
  type AcceptanceProjection,
  type StoryReadinessReport,
} from '@evidence/acceptance-compiler';
import {
  compareContracts,
  compareOpenApiContracts,
  type ContractComparison,
} from '@evidence/acceptance';
import {
  assertOpenApiContract,
  buildDelivery,
  hasContractErrors,
  readPublishedOpenApi,
} from '@evidence/api';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  type ResolvedWorkspaceConfig,
} from '@evidence/model-io';
import { equalJsonData, type DomainModelDocument } from '@evidence/schema';
import { projectDraftStoryInputs } from './preview.js';

type Unavailable = { kind: 'unavailable'; message: string };
type ReviewReadiness =
  | { kind: 'ready'; flows: readonly StoryReadinessReport[] }
  | Unavailable;
type ReviewContract =
  | { kind: 'compared'; diff: ContractComparison }
  | Unavailable;

interface ChangedReplayReceipt {
  flowId: string;
  stepRef: string;
  entityRef: string;
  fields: { name: string; before: unknown; after: unknown }[];
}

interface StoryChangeReview {
  readiness?: { before: ReviewReadiness; after: ReviewReadiness };
  receipts?: readonly ChangedReplayReceipt[];
  contract: ReviewContract;
}

function unavailable(error: unknown): Unavailable {
  return {
    kind: 'unavailable',
    message: error instanceof Error ? error.message : String(error),
  };
}

function replay(
  document: DomainModelDocument,
  policy: ResolvedWorkspaceConfig,
) {
  try {
    const { candidate, compiled } = projectDraftStoryInputs(document, policy);
    const readiness: ReviewReadiness = {
      kind: 'ready',
      flows: compiled.storyReadiness,
    };
    return { candidate, compiled, readiness };
  } catch (error) {
    return { readiness: unavailable(error) };
  }
}

function changedReplayReceipts(
  before: AcceptanceProjection,
  after: AcceptanceProjection,
): ChangedReplayReceipt[] {
  const byFlow = new Map(before.flows.map((flow) => [flow.id, flow]));
  const result = [];
  for (const flow of after.flows) {
    const previous = byFlow.get(flow.id);
    if (!previous) continue;
    const byRef = new Map(previous.steps.map((step) => [step.ref, step]));
    for (const step of flow.steps) {
      const old = byRef.get(step.ref);
      if (!old?.exampleRef || !step.exampleRef || step.provenance?.purpose)
        continue;
      const a = before.examples.get(old.exampleRef)?.value;
      const b = after.examples.get(step.exampleRef)?.value;
      if (!a || !b || equalJsonData(a, b)) continue;
      const fields = [];
      for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!equalJsonData(a[name], b[name]))
          fields.push({ name, before: a[name], after: b[name] });
      }
      result.push({
        flowId: flow.id,
        stepRef: step.ref,
        entityRef: step.route.entityRef,
        fields,
      });
    }
  }
  return result;
}

/** Compare immutable snapshots under the same workspace delivery policy. */
export async function reviewStoryChanges(
  root: string,
  current: DomainModelDocument,
  baseline: DomainModelDocument | undefined,
): Promise<StoryChangeReview> {
  const policy = resolveWorkspaceConfig(readWorkspaceConfig(root));
  if (baseline === undefined) {
    try {
      const release = readPublishedOpenApi(root, current.manifest.id);
      if (!release)
        return { contract: unavailable('此工作区没有已发布的 OpenAPI 契约。') };
      const replayed = replay(current, policy);
      const target = buildDelivery(
        current,
        policy.delivery,
        replayed.compiled
          ? projectCompiledExample(replayed.compiled)
          : () => false,
      );
      if (hasContractErrors(target.diagnostics))
        return {
          contract: unavailable(
            '当前版本未能生成有效 OpenAPI，无法评估破坏风险。',
          ),
        };
      await Promise.all([
        assertOpenApiContract(release.document),
        assertOpenApiContract(target.openapi),
      ]);
      const result = await compareOpenApiContracts(release.document, {
        ...target.openapi,
      });
      const diff: ContractComparison = {
        ...result,
        baseModelDigest: release.digest,
        targetModelDigest: target.digests.model,
      };
      return { contract: { kind: 'compared', diff } };
    } catch (error) {
      return { contract: unavailable(error) };
    }
  }
  const before = replay(baseline, policy);
  const after = baseline === current ? before : replay(current, policy);
  let contract: ReviewContract;
  try {
    // Compare matching projections so changing examples cannot mask structural changes.
    const base =
      before.candidate ?? buildDelivery(baseline, policy.delivery, () => false);
    const target =
      after.candidate ?? buildDelivery(current, policy.delivery, () => false);
    contract = { kind: 'compared', diff: await compareContracts(base, target) };
  } catch (error) {
    contract = unavailable(error);
  }
  return {
    readiness: { before: before.readiness, after: after.readiness },
    ...(before.compiled &&
      after.compiled &&
      before.compiled !== after.compiled && {
        receipts: changedReplayReceipts(before.compiled, after.compiled),
      }),
    contract,
  };
}
