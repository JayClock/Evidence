import { z } from 'zod';
import { buildDelivery, assertOpenApiContract } from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  workspacePaths,
} from '@evidence/model-io';
import { createSensorsEngine } from '@evidence/sensors';
import {
  DomainModelDocumentSchema,
  strictValidateDomainModel,
} from '@evidence/schema';
import {
  EngineeringPatchSchema,
  HardeningJobSchema,
  executeOperator,
  hardeningScope,
  type EngineeringPatch,
  type HardeningRunResult,
} from '@evidence/model-session';

export type HardeningCompletion = (input: {
  scope: unknown;
  gaps: readonly string[];
  previous: EngineeringPatch;
  signal: AbortSignal;
}) => Promise<EngineeringPatch>;

export const hardeningCompletionTool = {
  name: 'harden_subgraph_to_l2',
  description: 'Return a scoped engineering patch for the current revision.',
  parameters: z.toJSONSchema(EngineeringPatchSchema),
};

export function readHardeningCompletion(input: unknown): EngineeringPatch {
  return EngineeringPatchSchema.parse(input);
}

export async function runStoryHardening(
  rootPath: string,
  rawDocument: unknown,
  rawJob: unknown,
  complete?: HardeningCompletion,
  signal = AbortSignal.timeout(90_000),
): Promise<HardeningRunResult> {
  let gaps: string[] = [];
  try {
    const { proposalScope, check } = prepareHardening(
      rootPath,
      rawDocument,
      rawJob,
      signal,
    );
    let engineering: EngineeringPatch = {};
    for (let round = 0; round <= 3; round++) {
      signal.throwIfAborted();
      gaps = await check(engineering);
      if (!gaps.length) return { ok: true, engineering };
      if (!complete || round === 3) break;
      engineering = await complete({
        scope: proposalScope,
        gaps: [...gaps],
        previous: engineering,
        signal,
      });
    }
  } catch (error) {
    gaps.push(error instanceof Error ? error.message : String(error));
  }
  return { ok: false, reason: gaps[0] ?? '未配置内置硬化模型', gaps };
}

function prepareHardening(
  rootPath: string,
  rawDocument: unknown,
  rawJob: unknown,
  signal: AbortSignal,
) {
  const document = DomainModelDocumentSchema.parse(rawDocument);
  const job = HardeningJobSchema.parse(rawJob);
  const scope = hardeningScope(document, job);
  const config = resolveWorkspaceConfig(readWorkspaceConfig(rootPath));
  const engine = createSensorsEngine();
  const proposalScope = {
    ...job,
    scopeEntityIds: [...scope.entityIds],
    scopeRuleIds: [...scope.ruleIds],
    scopeStepIds: [...scope.stepRefs],
    entities: document.entities.filter(({ id }) => scope.entityIds.has(id)),
    rules: document.rules.filter(({ id }) => scope.ruleIds.has(id)),
    steps: document.stories.flatMap((story) =>
      story.steps
        .filter(({ id }) => scope.stepRefs.has(`${story.id}#${id}`))
        .map((step) => ({ storyId: story.id, ...step })),
    ),
    assumptions: scope.assumptions,
  };
  const causalEntities = new Set([
    ...proposalScope.steps.map(({ workObjectRef }) => workObjectRef),
    ...document.stories.flatMap(({ id, fixtures }) =>
      (fixtures ?? [])
        .filter((fixture) => scope.stepRefs.has(`${id}#${fixture.id}`))
        .map(({ workObjectRef }) => workObjectRef),
    ),
  ]);
  const needsCounterexample = new Set(
    proposalScope.rules
      .filter(
        (rule) =>
          // A collection bound to another scenario has no example in this prefix.
          !Object.values(rule.bindings).some(
            (binding) =>
              'ref' in binding &&
              binding.cardinality === 'many' &&
              !causalEntities.has(binding.ref),
          ),
      )
      .map(({ id }) => id),
  );
  async function check(engineering: EngineeringPatch) {
    let gaps: string[] = [];
    try {
      const { document: candidate } = executeOperator(document, {
        operator: 'harden_subgraph_to_l2',
        input: { ...job, engineering },
      });
      const checked = strictValidateDomainModel(candidate);
      gaps = checked.issues.map(({ message }) => message);
      if (!gaps.length) {
        const { report, fmCheck } = await engine.runFullSensors({
          modelRoot: workspacePaths(rootPath).model,
          document: candidate,
          scopeRefs: [scope.story.primaryContextRef],
          signal,
        });
        const scopeIds = [...scope.entityIds, ...scope.ruleIds];
        const belongsToScope = (text: string) =>
          scopeIds.some((id) => text.includes(id));
        gaps.push(...(fmCheck?.errors ?? []).filter(belongsToScope));
        gaps.push(...(fmCheck?.gaps ?? []).filter(belongsToScope));
        for (const issue of report.issues) {
          if (
            issue.code === 'NEGATIVE_GUARD_UNCOVERED' &&
            issue.negativeCoverage?.ruleRef &&
            needsCounterexample.has(issue.negativeCoverage.ruleRef)
          )
            gaps.push(`${issue.negativeCoverage.ruleRef}: ${issue.message}`);
          if (
            issue.source === 'audit_api' &&
            issue.severity === 'block' &&
            (!issue.targetNodeId || belongsToScope(issue.targetNodeId))
          )
            gaps.push(issue.message);
        }
        gaps.push(
          ...report.keyDataSummary.unresolvedItems
            .filter(({ path }) => belongsToScope(path))
            .map(({ path }) => `${path}: 缺少数据来源。`),
        );
        const delivery = buildDelivery(candidate, config.delivery, () => false);
        await assertOpenApiContract(delivery.openapi);
        const acceptance = projectAcceptanceTests(
          candidate,
          delivery.routes,
          job.storyId,
          delivery.openapi,
          {
            delivery,
            execution: {
              auth: config.delivery.auth,
              acceptance: config.acceptance,
            },
          },
        );
        const readiness = acceptance.storyReadiness.find(
          ({ storyId }) => storyId === job.storyId,
        );
        const step = readiness?.steps.find(
          ({ stepId }) => stepId === job.stepId,
        );
        if (step?.status !== 'compiled' && step?.status !== 'fragment') {
          const frontier = readiness?.steps.find(
            ({ status }) => status === 'frontier',
          );
          gaps.push(
            ...(frontier?.ownGaps.map(({ message }) => message) ?? [
              '该步骤尚未通过验收编译。',
            ]),
          );
        }
      }
    } catch (error) {
      gaps.push(error instanceof Error ? error.message : String(error));
    }
    return [...new Set(gaps)];
  }
  return { proposalScope, check };
}
