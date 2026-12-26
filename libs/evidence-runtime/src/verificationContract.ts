import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { compareOpenApiContracts, OasdiffError } from '@evidence/acceptance';
import {
  buildValidationReport,
  buildVerificationPlan,
  verificationPlanDigest,
  type ValidationEvidence,
  type ValidationItem,
  type ValidationReport,
  type VerificationPlan,
} from '@evidence/acceptance-compiler/verification';
import {
  assertOpenApiContract,
  deliveryStatusFile,
  openApiEntry,
  readPublishedOpenApi,
} from '@evidence/api';
import {
  createWorkspaceRevisionGuard,
  planWorkspaceDeliverables,
  readWorkspaceDeliverableInputs,
  verifyWorkspaceDeliverables,
  verifyWorkspaceImplementation,
} from '@evidence/delivery-pipeline';
import {
  buildFmCheckReport,
  digestOf,
  MODEL_MANIFEST_PATH,
  pendingAssumptionsOf,
} from '@evidence/model-core';
import {
  checkWorkspacePath,
  directoryHasEntries,
  entryAt,
  openWorkspace,
  readStableModelRoot,
  readWorkspaceFile,
  readWorkspaceJson,
  resolveWorkspaceDirectory,
  type StableModelRoot,
  WORKSPACE_RELATIVE_PATHS as paths,
  workspacePaths,
} from '@evidence/model-io';
import {
  contractDigestSchema,
  digestBytes,
  DomainModelManifestSchema,
  isRecord,
} from '@evidence/schema';

type Finding = ValidationReport['data']['findings'][number];
type TaskId = ValidationItem['taskId'];
type Revision = VerificationPlan['data']['candidate'];
type Outcome = Pick<ValidationItem, 'observation' | 'code' | 'reason'>;
type Baseline =
  | { kind: 'first' }
  | { kind: 'missing' | 'invalid'; finding: Finding }
  | {
      kind: 'published';
      revision: Revision;
      document: Record<string, unknown>;
    };

const openApiFile = `${paths.releaseDir}/${openApiEntry}`;
const statusFile = `${paths.releaseDir}/${deliveryStatusFile}`;

function finding(code: string, reason: string, file?: string): Finding {
  return { code, reason, ...(file && { file }) };
}

function relativeFile(file: string | undefined): string | undefined {
  const segments = file?.split(path.sep);
  if (
    segments?.every((part) => part && !/^(?:\.|\.\.)$|[\\:\p{Cc}]/u.test(part))
  )
    return segments.join('/');
  return undefined;
}

function errorCode(error: unknown): string | undefined {
  return error instanceof Error
    ? /^([A-Z][A-Z0-9_]{1,80}):/.exec(error.message)?.[1]
    : undefined;
}

function apiFinding(error: unknown, side: 'Baseline' | 'Candidate'): Finding {
  switch (errorCode(error)) {
    case 'OPENAPI_SPLIT_OBSOLETE':
      return finding(
        'OPENAPI_SPLIT_OBSOLETE',
        `${side} uses the obsolete split OpenAPI format. Rebuild it from the corresponding published model version.`,
        openApiFile,
      );
    case 'OPENAPI_BASELINE_MISSING':
      return finding(
        'OPENAPI_BASELINE_MISSING',
        `${side} is missing its published OpenAPI document.`,
        openApiFile,
      );
    case 'OPENAPI_BASELINE_UNOWNED':
      return finding(
        'OPENAPI_BASELINE_UNOWNED',
        `${side} OpenAPI ownership could not be verified.`,
        statusFile,
      );
    case 'OPENAPI_BASELINE_MODIFIED':
      return finding(
        'OPENAPI_BASELINE_MODIFIED',
        `${side} OpenAPI bytes differ from the recorded publication.`,
        openApiFile,
      );
    default:
      return finding(
        'OPENAPI_INVALID',
        `${side} OpenAPI could not be read as a valid single-document publication.`,
        openApiFile,
      );
  }
}

function readBaseline(
  candidateRoot: string,
  modelId: string,
  baselineRoot: string | undefined,
): Baseline {
  if (baselineRoot === undefined) return { kind: 'first' };
  let root: string;
  try {
    if (!baselineRoot.trim())
      throw new Error('Baseline checkout path is empty');
    root = resolveWorkspaceDirectory(baselineRoot);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return {
        kind: 'missing',
        finding: finding(
          'OPENAPI_BASELINE_MISSING',
          'The baseline checkout directory is missing.',
        ),
      };
    return {
      kind: 'invalid',
      finding: finding(
        'BASELINE_ROOT_INVALID',
        'The baseline checkout directory could not be opened.',
      ),
    };
  }
  if (root === candidateRoot)
    return {
      kind: 'invalid',
      finding: finding(
        'BASELINE_IS_CANDIDATE',
        'The baseline checkout resolves to the candidate workspace.',
      ),
    };
  const workspace = workspacePaths(root);
  try {
    checkWorkspacePath(root, workspace.evidence, 'directory');
    if (
      !entryAt(workspace.evidence) ||
      !directoryHasEntries(workspace.evidence)
    )
      return { kind: 'first' };
  } catch {
    return {
      kind: 'invalid',
      finding: finding(
        'BASELINE_WORKSPACE_INVALID',
        'The baseline Evidence directory could not be read safely.',
        paths.evidenceDir,
      ),
    };
  }
  try {
    const published = readPublishedOpenApi(root);
    if (!published)
      return {
        kind: 'missing',
        finding: finding(
          'OPENAPI_BASELINE_MISSING',
          'The baseline checkout contains Evidence inputs but has no published OpenAPI. Rebuild it from the corresponding model version.',
          openApiFile,
        ),
      };
    if (published.modelId !== modelId)
      return {
        kind: 'invalid',
        finding: finding(
          'API_MODEL_MISMATCH',
          'The baseline publication belongs to a different model.',
          paths.manifestFile,
        ),
      };
    const status = readWorkspaceJson(root, path.join(root, statusFile));
    const modelDigest = contractDigestSchema.safeParse(
      isRecord(status) && status.modelDigest,
    );
    if (
      !modelDigest.success ||
      !isRecord(status) ||
      status.status !== 'synced' ||
      status.modelId !== modelId ||
      !isRecord(status.outputs) ||
      status.outputs[openApiEntry] !== published.digest
    )
      return {
        kind: 'invalid',
        finding: finding(
          'OPENAPI_BASELINE_UNOWNED',
          'The baseline publication does not identify its published model revision.',
          statusFile,
        ),
      };
    const artifactDigest = `sha256:${published.digest}`;
    return {
      kind: 'published',
      revision: {
        source: {
          kind: 'published',
          modelId,
          modelDigest: modelDigest.data,
          policyDigest: digestOf({
            format: 'openapi-3.1',
            references: 'local',
          }),
          artifactDigest,
        },
        inputDigest: artifactDigest,
      },
      document: published.document,
    };
  } catch (error) {
    const issue = apiFinding(error, 'Baseline');
    return {
      kind: issue.code === 'OPENAPI_BASELINE_MISSING' ? 'missing' : 'invalid',
      finding: issue,
    };
  }
}

export async function sampleVerificationModel(root: string) {
  const workspace = openWorkspace(root);
  const model = await readStableModelRoot(workspace.model, {
    verifyUnchanged: true,
  });
  let declaredId: unknown = model.document.manifest.id;
  if (model.issues.some(({ path: file }) => file === MODEL_MANIFEST_PATH)) {
    // A failed manifest parse leaves the parser's default model in the result.
    const manifest = model.files.find(
      ({ path: file }) => file === MODEL_MANIFEST_PATH,
    );
    try {
      const value: unknown = JSON.parse(manifest?.content ?? 'null');
      declaredId = isRecord(value) && value.id;
    } catch {
      declaredId = undefined;
    }
  }
  const modelId = DomainModelManifestSchema.shape.id.safeParse(declaredId);
  if (!modelId.success)
    throw new Error('FM_IDENTITY_MISSING: .evidence/model/model.json');
  return { workspace, model, modelId: modelId.data };
}

async function candidateInputs(root: string, agentsMd?: boolean) {
  const { workspace, model, modelId } = await sampleVerificationModel(root);
  const bytes = readWorkspaceFile(
    workspace.root,
    path.join(workspace.root, openApiFile),
  );
  const openApiDigest = bytes && digestBytes(bytes);
  const inputs = readWorkspaceDeliverableInputs(workspace, {
    overrides: { agentsMd },
  });
  const policyDigest = digestOf(inputs.effectiveConfig);
  const candidate: Revision = {
    source: {
      kind: 'workspace',
      modelId,
      modelDigest: model.digest,
      policyDigest,
    },
    inputDigest: digestOf({
      modelDigest: model.digest,
      policyDigest,
      openApiDigest,
    }),
  };
  return { workspace, model, inputs, candidate, modelId, openApiDigest };
}

function checkStrictModel(
  model: StableModelRoot,
  findings: Finding[],
): Outcome {
  if (model.changedDuringRead) {
    const reason = 'The model source changed during verification.';
    findings.push(finding('SOURCE_CHANGED', reason));
    return { observation: 'error', code: 'SOURCE_CHANGED', reason };
  }
  for (const issue of model.issues) {
    const file = relativeFile(issue.path);
    findings.push(
      finding(
        issue.code ?? 'FM_SOURCE_INVALID',
        'The model source file could not be parsed or indexed.',
        file && `${paths.modelDir}/${file}`,
      ),
    );
  }
  if (model.issues.length)
    return { observation: 'failed', code: 'FM_SOURCE_INVALID' };

  const { report, validation } = buildFmCheckReport({
    model: model.document,
    modelDigest: model.digest,
  });
  for (const issue of validation.issues) {
    const file = issue.path.startsWith('manifest')
      ? MODEL_MANIFEST_PATH
      : issue.objectId && model.sourcePaths.get(issue.objectId);
    const relative = relativeFile(file);
    findings.push(
      finding(
        issue.code,
        `Model validation reported ${issue.code}.`,
        relative && `${paths.modelDir}/${relative}`,
      ),
    );
  }
  if (!report.valid)
    findings.push(
      finding(
        'FM_INVALID',
        `Static model checks reported ${report.errors.length} error(s).`,
      ),
    );
  const pending = pendingAssumptionsOf(model.document);
  for (const { id } of pending) {
    const file = relativeFile(model.sourcePaths.get(id));
    findings.push(
      finding(
        'ASSUMPTION_UNRESOLVED',
        'A business assumption still requires confirmation.',
        file && `${paths.modelDir}/${file}`,
      ),
    );
  }
  return !report.valid
    ? { observation: 'failed', code: 'FM_INVALID' }
    : pending.length
      ? { observation: 'failed', code: 'ASSUMPTION_UNRESOLVED' }
      : { observation: 'passed', code: 'MODEL_CHECK_PASSED' };
}

function implementationFinding(issue: Finding): Finding {
  const file = relativeFile(issue.file);
  const code = /^[A-Z][A-Z0-9_]{1,80}$/.test(issue.code)
    ? issue.code
    : 'IMPLEMENTATION_ASSETS_INVALID';
  const location = !file
    ? undefined
    : file === openApiFile || file.startsWith(`${paths.acceptanceDir}/`)
      ? file
      : `${paths.implementationDir}/${file}`;
  return finding(
    code,
    `Implementation publication validation reported ${code}.`,
    location,
  );
}

export async function verifyContract(
  root: string,
  input: {
    baselineRoot?: string;
    baselineRequired?: boolean;
    agentsMd?: boolean;
  },
): Promise<{ plan: VerificationPlan; validation: ValidationReport }> {
  const startedAt = new Date().toISOString();
  const runId = randomUUID();
  const { workspace, model, inputs, candidate, modelId, openApiDigest } =
    await candidateInputs(root, input.agentsMd).catch((error: unknown) => {
      const code = errorCode(error) ?? 'CONTRACT_INPUT_INVALID';
      throw new Error(
        `${code}: Cannot identify the candidate model and settings. Check ${paths.manifestFile} and ${paths.configFile}.`,
      );
    });
  const baseline = readBaseline(workspace.root, modelId, input.baselineRoot);
  const revision =
    baseline.kind === 'published' ? baseline.revision : undefined;
  const plan = buildVerificationPlan(
    {
      stage: 'contract',
      candidate,
      ...(revision && { baseline: revision }),
      baselineRequired:
        input.baselineRequired === true ||
        baseline.kind === 'missing' ||
        baseline.kind === 'invalid',
      scope: { selectionDigest: digestOf({ stage: 'contract' }) },
      policy: {
        allowPending: false,
        strictDrift: true,
        bail: true,
        concurrency: 1,
      },
    },
    { candidate, baseline: revision, authorizedTargets: new Set() },
  );

  const items: ValidationItem[] = [];
  const evidence: ValidationEvidence[] = [];
  const findings: Finding[] = [];
  const outcomes = new Map<TaskId, Outcome>();
  const planDigest = verificationPlanDigest(plan);
  let completion: ValidationReport['data']['completion'] = 'complete';

  for (const task of plan.data.tasks) {
    if (!task.required || task.applicability === 'not-applicable') continue;
    const { taskId } = task;
    const taskFindings: Finding[] = [];
    const dependency = task.requires.find(
      (id) => outcomes.get(id)?.observation !== 'passed',
    );
    let outcome: Outcome;
    if (
      task.applicability === 'missing-input' &&
      (baseline.kind === 'invalid' || !dependency)
    ) {
      const issue =
        baseline.kind === 'invalid' || baseline.kind === 'missing'
          ? baseline.finding
          : finding('OPENAPI_BASELINE_MISSING', task.reason!);
      taskFindings.push(finding(issue.code, issue.reason));
      outcome = {
        observation: 'missing',
        code: issue.code,
        reason: issue.reason,
      };
      if (baseline.kind === 'invalid') completion = 'error';
    } else if (dependency) {
      outcome = {
        observation: 'skipped',
        code: 'VERIFICATION_DEPENDENCY_FAILED',
        reason: `Prerequisite ${dependency} did not pass.`,
      };
      if (completion !== 'error') completion = 'aborted';
    } else {
      try {
        outcome = await execute(taskId, taskFindings);
      } catch (error) {
        const code = errorCode(error);
        const issue = code?.startsWith('OPENAPI_')
          ? apiFinding(error, 'Candidate')
          : error instanceof OasdiffError
            ? finding(
                'OASDIFF_ERROR',
                'The pinned oasdiff tool could not complete the comparison. Check the CLI installation or EVIDENCE_OASDIFF_BIN.',
              )
            : finding(
                code ?? 'CONTRACT_VERIFICATION_ERROR',
                `The ${taskId} check could not complete.`,
              );
        taskFindings.push(issue);
        outcome = {
          observation: 'error',
          code: issue.code,
          reason: issue.reason,
        };
      }
      if (outcome.observation === 'error') completion = 'error';
    }
    outcomes.set(taskId, outcome);
    for (const issue of taskFindings) findings.push({ ...issue, taskId });
    for (const obligationId of task.obligations) {
      const { observation } = outcome;
      const item = { taskId, obligationId, ...outcome };
      if (observation === 'missing' || observation === 'skipped') {
        items.push(item);
      } else {
        const evidenceId = obligationId;
        items.push({ ...item, evidenceId });
        evidence.push({
          taskId,
          obligationId,
          evidenceId,
          observation,
          planDigest,
          runId,
          executedSide: 'candidate',
        });
      }
    }
  }

  const allowContinue =
    completion === 'complete' &&
    items.length > 0 &&
    items.every(({ observation }) => observation === 'passed');
  const validation = buildValidationReport(plan, {
    validatorId: 'contract',
    implementationVersion: '1',
    runId,
    startedAt,
    endedAt: new Date().toISOString(),
    completion,
    items,
    evidence,
    findings,
    disposition: {
      allowContinue,
      reason: allowContinue
        ? 'All applicable contract checks passed.'
        : 'Required contract verification did not pass.',
    },
  });
  return { plan, validation };

  async function execute(
    taskId: TaskId,
    taskFindings: Finding[],
  ): Promise<Outcome> {
    switch (taskId) {
      case 'model-check':
        return checkStrictModel(model, taskFindings);
      case 'managed-artifacts': {
        const guard = createWorkspaceRevisionGuard(workspace, {
          sourceDigest: model.digest,
          inputs,
        });
        const publication = await planWorkspaceDeliverables(
          workspace,
          model.document,
          { verify: true, inputs, sourcePaths: model.sourcePaths },
        );
        const differences = verifyWorkspaceDeliverables(workspace, publication);
        const implementation = verifyWorkspaceImplementation(
          workspace,
          publication,
        );
        if (!(await guard()))
          throw new Error('SOURCE_CHANGED: model or settings changed');
        for (const { kind, path: file } of differences)
          taskFindings.push(
            finding(
              `MANAGED_ARTIFACT_${kind.toUpperCase()}`,
              `A managed artifact is ${kind}.`,
              relativeFile(file),
            ),
          );
        if (!implementation) {
          taskFindings.push(
            finding(
              'IMPLEMENTATION_VALIDATION_MISSING',
              'The required implementation publication validation returned no result.',
            ),
          );
          return {
            observation: 'error',
            code: 'IMPLEMENTATION_VALIDATION_MISSING',
          };
        }
        for (const issue of implementation.data.findings)
          taskFindings.push(implementationFinding(issue));
        if (implementation.data.conclusion === 'error')
          return {
            observation: 'error',
            code: 'IMPLEMENTATION_ASSETS_INVALID',
          };
        if (differences.length || implementation.data.conclusion !== 'passed')
          return { observation: 'failed', code: 'MANAGED_ARTIFACTS_INVALID' };
        const verifiedOpenApi = publication.releaseFiles?.[openApiEntry];
        if (
          verifiedOpenApi === undefined ||
          digestBytes(verifiedOpenApi) !== openApiDigest
        )
          throw new Error(
            'OPENAPI_BASELINE_MODIFIED: candidate publication changed',
          );
        return { observation: 'passed', code: 'MANAGED_ARTIFACTS_CURRENT' };
      }
      case 'api-compatibility': {
        if (baseline.kind !== 'published')
          throw new Error('VERIFICATION_PLAN_BASELINE: unbound input');
        try {
          await assertOpenApiContract(baseline.document);
        } catch (error) {
          const issue = apiFinding(error, 'Baseline');
          taskFindings.push(finding(issue.code, issue.reason));
          return {
            observation: 'error',
            code: issue.code,
            reason: issue.reason,
          };
        }
        const current = readPublishedOpenApi(workspace.root, modelId);
        if (!current)
          throw new Error('OPENAPI_BASELINE_MISSING: candidate publication');
        if (current.digest !== openApiDigest)
          throw new Error(
            'OPENAPI_BASELINE_MODIFIED: candidate publication changed',
          );
        const diff = await compareOpenApiContracts(
          baseline.document,
          current.document,
        );
        if (!diff.hasBreakingChanges)
          return { observation: 'passed', code: 'API_COMPATIBLE' };
        for (const { id, level } of diff.changes) {
          if (level < 2) continue;
          const rule = /^[a-z][a-z0-9-]{0,100}$/.test(id) ? id : undefined;
          taskFindings.push(
            finding(
              rule ?? 'API_BREAKING_CHANGE',
              rule
                ? `oasdiff reported ${rule}.`
                : 'oasdiff reported a breaking change.',
              openApiFile,
            ),
          );
        }
        return { observation: 'failed', code: 'API_BREAKING_CHANGE' };
      }
      default:
        throw new Error(
          'CONTRACT_TASK_UNAVAILABLE: no contract verifier for task',
        );
    }
  }
}
