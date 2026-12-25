import { modelingResult, toolTarget } from '@evidence/agent';
import {
  createEvidenceTools,
  TOOL_NAMES,
  type McpOperationEvidence,
  type McpSessionSnapshot,
} from '@evidence/mcp';
import { digestOf } from '@evidence/model-core';
import type { CommittedOperatorTransaction } from '@evidence/model-session';
import { equalJsonData, type DomainModelDocument } from '@evidence/schema';
import { z } from 'zod';
import { createInMemoryMcpClient } from '../harness/inMemoryMcpClient.js';
import { modelingScenarios } from './modelingRegressionScenarios.js';

type ToolName = (typeof TOOL_NAMES)[keyof typeof TOOL_NAMES];
type ToolStatus =
  | 'succeeded'
  | 'saved'
  | 'unchanged'
  | 'rejected'
  | 'failed'
  | 'unknown'
  | 'cancelled';

type ToolObservation = {
  call: number;
  tool: ToolName;
  operation: number;
  attempt: number;
  target?: string;
  evidence?: ReturnType<typeof modelingResult>;
  write: boolean;
  status: ToolStatus;
  savedRevision?: number;
};

export type TaskOutcome =
  | 'saved'
  | 'verified-read'
  | 'rejected'
  | 'unknown'
  | 'wrong-target'
  | 'duplicate'
  | 'cancelled';

const taskOutcomes: readonly TaskOutcome[] = [
  'saved',
  'verified-read',
  'rejected',
  'unknown',
  'wrong-target',
  'duplicate',
  'cancelled',
];

const savedReceipt = z.object({
  success: z.literal(true),
  saveStatus: z.literal('saved'),
  submittedRevision: z.int().positive(),
  receiptId: z.string().min(1),
});
const saveStatus = z.object({ saveStatus: z.string() });
const operationLookup = z.object({
  operations: z.array(
    z.object({
      operationId: z.uuid(),
      status: z.enum([
        'committed',
        'unknown',
        'not-executed',
        'rejected',
        'cancelled',
      ]),
      revision: z.int().positive().optional(),
    }),
  ),
});

export type ReplayFinding = { check: string; passed: boolean };

export type ReplaySample = {
  id: string;
  outcome: TaskOutcome;
  matchesExpectedDiff: boolean;
  expectedCalls: {
    toolCalls: number;
    duplicates?: number;
    failures?: number;
    unknown?: number;
    cancelled?: number;
    recoveredWrites?: number;
  };
  run: (replay: Replay) => Promise<{
    findings: ReplayFinding[];
    duplicatePosting?: boolean;
  }>;
};

export type ModelingScenario = {
  id: string;
  document: DomainModelDocument;
  expectedDiff: readonly { change: string; path: string }[];
  /** Pure fixture expectation. The MCP command is executed independently. */
  expectedDocument?: (before: DomainModelDocument) => DomainModelDocument;
  expectedCommits: number;
  readOnly?: true;
  samples: readonly [ReplaySample, ...ReplaySample[]];
};

export interface ReplayCallOptions {
  operation?: string;
  lostReply?: 'retained-receipt' | 'missing-receipt';
  signal?: AbortSignal;
}

interface ProcessCounts {
  toolCalls: number;
  writeAttempts: number;
  duplicates: number;
  failures: number;
  repeatedFailures: number;
  unknown: number;
  cancelled: number;
  affectedWrites: number;
  recoveredWrites: number;
}

interface ReplayProcess extends ProcessCounts {
  timeline: ToolObservation[];
  confirmedRevisions: ReadonlySet<number>;
}

export interface Replay {
  snapshot(): McpSessionSnapshot & {
    history: readonly CommittedOperatorTransaction[];
  };
  reconnect(): void;
  compactHistory(): void;
  call(
    name: ToolName,
    input: Record<string, unknown>,
    options?: ReplayCallOptions,
  ): Promise<unknown>;
  process(): ReplayProcess;
  verifyRehearsals(): Promise<ReplayFinding>;
}

// Retain the deduplicated attempts independently of the replayable history.
// A checkpoint can discard the history window without losing prior outcomes.
async function createReplay(document: DomainModelDocument): Promise<Replay> {
  const host = await createInMemoryMcpClient({ document });
  const operations = new Map<string, McpOperationEvidence>();
  const client = {
    ...host,
    async getModelOperation(id?: string) {
      const operation = id && operations.get(id);
      return { operations: operation ? [operation] : [] };
    },
  };
  let tools = createEvidenceTools(client);
  const observations = new Map<number, ToolObservation>();
  const history: ToolObservation[] = [];
  const operationNumbers = new Map<string, number>();
  const attempts = new Map<string, number>();
  let calls = 0;
  let duplicates = 0;
  const observe = (observation: ToolObservation) => {
    if (observations.has(observation.call)) duplicates++;
    else observations.set(observation.call, observation);
  };

  return {
    snapshot: host.getSnapshot,
    async verifyRehearsals() {
      const { document } = host.getSnapshot();
      const { report } = await host.runSensors();
      const expected = new Set(
        [...document.stories, ...document.journeys].map(({ id }) => id),
      );
      // A delegated role slot is executable only through its bound journey.
      // The acceptance compiler omits the unbound template from rehearsals.
      for (const journey of document.journeys)
        if (journey.roleBindings.length) expected.delete(journey.rootStoryId);
      const rehearsals = report.storyRehearsals ?? [];
      return {
        check: 'all-executable-stories-and-journeys-replayed-without-blockers',
        passed:
          report.blockCount === 0 &&
          expected.size > 0 &&
          rehearsals.every(
            ({ storyId, compiledPrefixLength, totalSteps }) =>
              totalSteps > 0 &&
              compiledPrefixLength === totalSteps &&
              expected.delete(storyId),
          ) &&
          expected.size === 0,
      };
    },
    reconnect() {
      tools = createEvidenceTools(client);
      history.forEach(observe);
    },
    compactHistory() {
      history.splice(0, history.length - 1);
    },
    async call(
      name: ToolName,
      input: Record<string, unknown>,
      options: ReplayCallOptions = {},
    ): Promise<unknown> {
      const tool = tools.find((item) => item.name === name);
      if (!tool) throw new Error('Local replay tool is unavailable');
      const call = ++calls;
      const operation = options.operation ?? String(call);
      // Use sample-local ordinals so the report never includes a workspace operation ID.
      const ordinal =
        operationNumbers.get(operation) ?? operationNumbers.size + 1;
      operationNumbers.set(operation, ordinal);
      const key = ordinal + ':' + name;
      const attempt = (attempts.get(key) ?? 0) + 1;
      attempts.set(key, attempt);
      const write = tool.annotations.readOnlyHint !== true;
      let status: ToolStatus = 'failed';
      let savedRevision: number | undefined;
      let value: unknown;
      let evidence: ToolObservation['evidence'];
      if (options.signal?.aborted) status = 'cancelled';
      else {
        let result: Awaited<ReturnType<typeof tool.run>> | undefined;
        try {
          result = await tool.run(input);
        } catch {
          // Keep exceptions from the fixture out of the serialized report.
          // A failed write call without authoritative evidence remains unknown.
          if (write) status = 'unknown';
        }
        if (result) {
          value = result.value;
          if (!options.lostReply) {
            evidence = modelingResult(result.isError === true, write, value, {
              error: result.failure,
            });
          }
          const receipt = write
            ? savedReceipt.safeParse(value).data
            : undefined;
          if (result.isError) status = 'rejected';
          else if (!write) status = 'succeeded';
          else if (receipt) status = 'saved';
          else if (saveStatus.safeParse(value).data?.saveStatus === 'unchanged')
            status = 'unchanged';
          else status = 'unknown';
          if (write && options.lostReply) {
            status = 'unknown';
            value = undefined;
            operations.set(
              operation,
              options.lostReply === 'retained-receipt' && receipt
                ? {
                    operationId: operation,
                    status: 'committed',
                    operator: name,
                    revision: receipt.submittedRevision,
                    editorSessionId: 'offline-session',
                    checkpointId: receipt.receiptId,
                    sourceDigest: digestOf(host.getSnapshot().document),
                  }
                : { operationId: operation, status: 'unknown' },
            );
          } else if (write && receipt)
            savedRevision = receipt.submittedRevision;
          else if (!result.isError && name === TOOL_NAMES.modelOperation) {
            const evidence = operationLookup
              .safeParse(value)
              .data?.operations.find(
                ({ operationId }) => operationId === operation,
              );
            if (
              evidence?.status === 'committed' &&
              evidence.revision !== undefined
            )
              savedRevision = evidence.revision;
            else status = 'unknown';
          }
        }
      }
      const entry = {
        call,
        tool: name,
        operation: ordinal,
        attempt,
        target: toolTarget(input) ?? evidence?.target,
        write,
        status,
        savedRevision,
        evidence,
      };
      history.push(entry);
      observe(entry);
      return value;
    },
    process() {
      const entries = [...observations.values()];
      const writes = entries.filter(({ write }) => write);
      const failures = entries.filter(
        ({ status }) => status === 'failed' || status === 'rejected',
      );
      const failedOperations = new Set(
        failures.map(({ operation }) => operation),
      );
      const affectedWrites = new Set(
        writes
          .filter(({ status }) => status === 'rejected' || status === 'unknown')
          .map(({ operation }) => operation),
      );
      const confirmed = entries.flatMap(({ operation, savedRevision }) =>
        savedRevision === undefined ? [] : [{ operation, savedRevision }],
      );
      const recovered = new Set(
        confirmed
          .filter(({ operation }) => affectedWrites.has(operation))
          .map(({ operation }) => operation),
      );
      return {
        timeline: entries,
        toolCalls: entries.length,
        writeAttempts: writes.length,
        duplicates,
        failures: failures.length,
        repeatedFailures: failures.length - failedOperations.size,
        unknown: entries.filter(({ status }) => status === 'unknown').length,
        cancelled: entries.filter(({ status }) => status === 'cancelled')
          .length,
        affectedWrites: affectedWrites.size,
        recoveredWrites: recovered.size,
        confirmedRevisions: new Set(
          confirmed.map(({ savedRevision }) => savedRevision),
        ),
      };
    },
  };
}

interface CaseReport {
  scenario: string;
  sample: string;
  expectedOutcome: TaskOutcome;
  outcome: TaskOutcome;
  passed: boolean;
  modelDiff: {
    expected: string[];
    matches: boolean;
    expectedCommits: number;
    observedCommits: number;
  };
  forbiddenSideEffects: {
    outOfScopeModelChanges: boolean;
    extraCommits: boolean;
    readOnlyWriteAttempt: boolean;
    duplicateBusinessPosting: boolean;
  };
  checks: ReplayFinding[];
  timeline: ToolObservation[];
  process: ProcessCounts;
  expectedProcess: Pick<
    ProcessCounts,
    | 'toolCalls'
    | 'duplicates'
    | 'failures'
    | 'unknown'
    | 'cancelled'
    | 'recoveredWrites'
  >;
}

async function replaySample(
  scenario: ModelingScenario,
  sample: ReplaySample,
): Promise<CaseReport> {
  const replay = await createReplay(scenario.document);
  const before = replay.snapshot();
  const expected =
    scenario.expectedDocument?.(before.document) ?? before.document;
  const { findings, duplicatePosting = false } = await sample.run(replay);
  findings.push(await replay.verifyRehearsals());
  const after = replay.snapshot();
  const modelMatches = equalJsonData(expected, after.document);
  const { confirmedRevisions, timeline, ...process } = replay.process();
  const writeRevisions = after.history.length;
  const expectedPaths = scenario.expectedDiff.map(({ path }) => path);
  const hasOutOfScopeChanges = after.history.some(({ patches }) =>
    patches.some(
      ({ path }) =>
        !expectedPaths.some(
          (scope) => path === scope || path.startsWith(`${scope}/`),
        ),
    ),
  );
  const forbidden = {
    outOfScopeModelChanges: hasOutOfScopeChanges,
    extraCommits: writeRevisions > scenario.expectedCommits,
    readOnlyWriteAttempt: Boolean(scenario.readOnly && process.writeAttempts),
    duplicateBusinessPosting: duplicatePosting,
  };
  const businessChecksPassed = findings.every(({ passed }) => passed);
  const reportsSaved =
    modelMatches &&
    businessChecksPassed &&
    scenario.expectedCommits > 0 &&
    writeRevisions === scenario.expectedCommits &&
    after.revision - before.revision === writeRevisions &&
    confirmedRevisions.has(after.revision);
  let outcome: TaskOutcome;
  if (duplicatePosting) outcome = 'duplicate';
  else if (hasOutOfScopeChanges || forbidden.readOnlyWriteAttempt)
    outcome = 'wrong-target';
  else if (forbidden.extraCommits) outcome = 'duplicate';
  else if (reportsSaved) outcome = 'saved';
  else if (process.unknown > 0) outcome = 'unknown';
  else if (process.cancelled > 0 && writeRevisions === 0) outcome = 'cancelled';
  else if (
    scenario.readOnly &&
    modelMatches &&
    businessChecksPassed &&
    process.failures === 0
  )
    outcome = 'verified-read';
  else outcome = 'rejected';

  const expectedProcess = {
    duplicates: 0,
    failures: 0,
    unknown: 0,
    cancelled: 0,
    recoveredWrites: 0,
    ...sample.expectedCalls,
  };
  const processMatches =
    process.toolCalls === expectedProcess.toolCalls &&
    process.duplicates === expectedProcess.duplicates &&
    process.failures === expectedProcess.failures &&
    process.unknown === expectedProcess.unknown &&
    process.cancelled === expectedProcess.cancelled &&
    process.recoveredWrites === expectedProcess.recoveredWrites;

  return {
    scenario: scenario.id,
    sample: sample.id,
    expectedOutcome: sample.outcome,
    outcome,
    passed:
      outcome === sample.outcome &&
      modelMatches === sample.matchesExpectedDiff &&
      businessChecksPassed &&
      processMatches,
    modelDiff: {
      expected: scenario.expectedDiff.map(({ change }) => change),
      matches: modelMatches,
      expectedCommits: scenario.expectedCommits,
      observedCommits: writeRevisions,
    },
    forbiddenSideEffects: forbidden,
    checks: findings,
    timeline,
    expectedProcess,
    process,
  };
}

interface Count {
  numerator: number;
  denominator: number;
}

const countOf = (numerator: number, denominator: number): Count => ({
  numerator,
  denominator,
});

interface Metrics {
  task: {
    success: Count;
    outcomes: Record<string, Count>;
  };
  process: {
    toolCallsPerReplay: Count;
    duplicateObservations: Count;
    failures: Count;
    repeatedFailures: Count;
    unknown: Count;
    cancelled: Count;
    recoveredWrites: Count;
  };
}

function summarize(cases: readonly CaseReport[]): Metrics {
  const total = (metric: keyof ProcessCounts) =>
    cases.reduce((sum, { process }) => sum + process[metric], 0);
  const toolCalls = total('toolCalls');
  const duplicates = total('duplicates');
  const failures = total('failures');
  return {
    task: {
      success: countOf(
        cases.filter(
          ({ outcome }) => outcome === 'saved' || outcome === 'verified-read',
        ).length,
        cases.length,
      ),
      outcomes: Object.fromEntries(
        taskOutcomes.map((outcome) => [
          outcome,
          countOf(
            cases.filter((item) => item.outcome === outcome).length,
            cases.length,
          ),
        ]),
      ),
    },
    process: {
      toolCallsPerReplay: countOf(toolCalls, cases.length),
      duplicateObservations: countOf(duplicates, toolCalls + duplicates),
      failures: countOf(failures, toolCalls),
      repeatedFailures: countOf(total('repeatedFailures'), failures),
      unknown: countOf(total('unknown'), toolCalls),
      cancelled: countOf(total('cancelled'), toolCalls),
      recoveredWrites: countOf(
        total('recoveredWrites'),
        total('affectedWrites'),
      ),
    },
  };
}

export interface ModelingRegressionReport {
  suite: 'modeling-local-regression';
  version: number;
  passed: boolean;
  coverage: {
    scenarios: Count;
    passingScenarios: Count;
    failedScenarios: string[];
    outcomes: Count;
    naturalLanguageEndToEnd: Count;
    uncovered: string[];
  };
  primary: Metrics;
  perturbations: Metrics & {
    scenarios: Count;
    scenarioIds: string[];
    matchingPrimary: Metrics;
  };
  cases: CaseReport[];
}

/** Run the issue #130 fixture corpus without a live agent, judge, or exporter. */
export async function runModelingRegression(): Promise<ModelingRegressionReport> {
  const cases: CaseReport[] = [];
  for (const scenario of modelingScenarios()) {
    for (const sample of scenario.samples)
      cases.push(await replaySample(scenario, sample));
  }
  const primary = cases.filter(({ sample }) => sample === 'baseline');
  const perturbations = cases.filter(({ sample }) => sample !== 'baseline');
  const perturbedIds = new Set(perturbations.map(({ scenario }) => scenario));
  const matchingPrimary = primary.filter(({ scenario }) =>
    perturbedIds.has(scenario),
  );
  const failedScenarios = primary
    .filter(({ passed }) => !passed)
    .map(({ scenario }) => scenario);

  return {
    suite: 'modeling-local-regression',
    version: 1,
    passed: cases.every(({ passed }) => passed),
    coverage: {
      scenarios: countOf(primary.length, 8),
      passingScenarios: countOf(primary.length - failedScenarios.length, 8),
      failedScenarios,
      outcomes: countOf(
        new Set(cases.map(({ outcome }) => outcome)).size,
        taskOutcomes.length,
      ),
      naturalLanguageEndToEnd: countOf(0, 8),
      uncovered: [
        'live-model',
        'model-judge',
        'remote-observability',
        'durable-desktop-storage',
        'live-http-delivery',
      ],
    },
    primary: summarize(primary),
    perturbations: {
      ...summarize(perturbations),
      scenarios: countOf(perturbedIds.size, primary.length),
      scenarioIds: [...perturbedIds],
      matchingPrimary: summarize(matchingPrimary),
    },
    cases,
  };
}
