import { allowedCallerRoleRefs } from '@evidence/api';
import type {
  AcceptanceFlow,
  AcceptanceProjection,
  AcceptanceStep,
} from '@evidence/acceptance-compiler';
import { authProfilesEnv, parseAuthProfiles } from './authProfiles.js';
import {
  createFlowExecutor,
  type HttpTransport,
} from './playwright/flowSteps.js';
import type { StubContract } from './stubs/stubContract.js';
import { prepareStubContract, startContractStubs } from './stubs/stubServer.js';
import { createSuiteDrift } from './suiteDrift.js';
import { webUrl } from './webUrl.js';

type Executor = ReturnType<typeof createFlowExecutor>;
export type CallReceipt = Awaited<ReturnType<Executor['run']>> & {
  /** Transport started but did not return a usable response. */
  resultUnknown?: true;
};
export type ChainInvocation = {
  stepRef: string;
  caseId?: string;
  roleRef?: string;
  prerequisite?: true;
};
export type ChainTarget =
  | { mode: 'stub' }
  | {
      mode: 'backend';
      baseUrl: string;
      /** An alternate base URL, or null to use the in-process contract stub. */
      stubMap?: Record<string, string | null>;
    };

function baseUrl(input: string) {
  const url = webUrl(input);
  if (url.search) throw new Error('Backend URL must not contain a query.');
  return url.href.replace(/\/$/, '');
}

function invalidatedSteps(flow: AcceptanceFlow, start: string) {
  const refs = new Set([start]);
  const captures = new Set<string>();
  for (const step of flow.steps) {
    if (
      step.dependencies.some((ref) => refs.has(ref)) ||
      (step.navigation.kind !== 'entry' &&
        refs.has(step.navigation.fromStepRef)) ||
      Object.values(step.parameters).some((capture) => captures.has(capture))
    )
      refs.add(step.ref);
    if (refs.has(step.ref))
      Object.keys(step.captures).forEach((capture) => captures.add(capture));
  }
  return [...refs];
}

export class ChainStoryNotReadyError extends Error {
  readonly code = 'CHAIN_STORY_NOT_READY';

  constructor(readonly flowId: string) {
    super(`业务流「${flowId}」尚无可执行的验收前缀。`);
    this.name = 'ChainStoryNotReadyError';
  }
}

export async function startChainSession(
  projection: AcceptanceProjection,
  source: StubContract,
  flowId: string,
  target: ChainTarget,
  callerSignal: AbortSignal,
  resolveProfiles?: (origins: string[], roles: string[]) => Promise<string>,
) {
  const lifetime = new AbortController();
  const signal = AbortSignal.any([callerSignal, lifetime.signal]);
  const flow = projection.flows.find(
    (item) => item.id === flowId && item.origin === 'authored',
  );
  if (!flow?.steps.length) throw new ChainStoryNotReadyError(flowId);
  const negatives = Map.groupBy(
    projection.flows.filter(
      (item) =>
        (item.derivation ?? item.counterexample)?.sourceFlowId === flowId,
    ),
    (item) => (item.derivation ?? item.counterexample)?.sourceStepRef,
  );
  const contexts = new Set(source.contextIds);
  const stubMap = new Map<string, string>();
  const targetUrl =
    target.mode === 'stub'
      ? 'http://stub.evidence.invalid'
      : baseUrl(target.baseUrl);
  if (target.mode === 'backend') {
    for (const id of Object.keys(target.stubMap ?? {})) {
      if (!contexts.has(id)) throw new Error(`Unknown context: ${id}`);
    }
    for (const id of contexts) {
      const mapped = target.stubMap?.[id];
      if (mapped !== null)
        stubMap.set(id, mapped === undefined ? targetUrl : baseUrl(mapped));
    }
  }
  const contextIds = [...contexts].filter((id) => !stubMap.has(id));
  const local = prepareStubContract(
    contextIds.length ? { ...source, contextIds } : undefined,
    projection.execution.acceptance.ownership.rejectionStatus,
  );
  const inspectDrift = await createSuiteDrift(projection, source.document);
  const authProfiles =
    target.mode === 'backend'
      ? parseAuthProfiles(
          resolveProfiles
            ? await resolveProfiles(
                [
                  ...new Set(
                    [...stubMap.values()].map((value) => new URL(value).origin),
                  ),
                ],
                [
                  ...new Set(
                    flow.steps.flatMap((step) => [
                      step.actingRoleRef,
                      ...allowedCallerRoleRefs(step.route),
                    ]),
                  ),
                ],
              )
            : process.env[authProfilesEnv],
        )
      : undefined;
  const attemptedWrites = new Set<string>();
  let invokingStepRef: string | undefined;
  let invocationSignal = signal;
  const transport: HttpTransport = async (
    url,
    { timeout, isolated: _isolated, ...init },
  ) => {
    invocationSignal.throwIfAborted();
    if (invokingStepRef && init.method !== 'GET')
      attemptedWrites.add(invokingStepRef);
    const response = await fetch(url, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.any([invocationSignal, AbortSignal.timeout(timeout)]),
    });
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let text = '';
    if (reader) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2_000_000) {
          await reader.cancel();
          throw new Error('Response exceeds the chain preview limit.');
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    }
    return { status: response.status, headers: response.headers, text };
  };
  const roleOverrides = new Map<string, string>();
  async function open(subject: AcceptanceFlow, negative = false) {
    invocationSignal.throwIfAborted();
    const evidenceIds = new Map<string, string>();
    const stubs = await startContractStubs(local, subject, evidenceIds, {
      roleOverrides: negative ? undefined : roleOverrides,
    });
    if (invocationSignal.aborted) {
      await stubs.close();
      invocationSignal.throwIfAborted();
    }
    // A race can reject while sibling requests are still settling. Capture
    // the step's own outcome so a late failure cannot affect the next step.
    let outcome = { lostResponse: false };
    const executor = createFlowExecutor(
      subject,
      {
        targetUrl,
        stubMap,
        scope: '@interactive',
        interactive: true,
        discoveryRead: (step) => {
          const writer = source.routes.find(
            (route) => route.operationId === step.route.operationId,
          );
          const reader =
            writer &&
            source.routes.find(
              (route) =>
                route.entityRef === writer.entityRef &&
                route.method === 'GET' &&
                route.path === writer.itemPath,
            );
          return (
            reader && {
              contextRef: reader.contextRef,
              roles: allowedCallerRoleRefs(reader),
            }
          );
        },
        get signal() {
          return invocationSignal;
        },
        strictDrift: true,
        inspectDrift,
        authProfiles,
        execution: projection.execution,
        timeoutMs: projection.execution.acceptance.timeoutMs,
      },
      async (url, init) => {
        const step = outcome;
        try {
          return await transport(url, init);
        } catch (error) {
          step.lostResponse = true;
          throw error;
        }
      },
      stubs,
      evidenceIds,
    );
    async function run(
      step: AcceptanceStep,
      index: number,
    ): Promise<CallReceipt> {
      outcome = { lostResponse: false };
      const receipt = await executor.run(step, index);
      return outcome.lostResponse &&
        receipt.errored &&
        receipt.status === undefined
        ? { ...receipt, resultUnknown: true }
        : receipt;
    }
    return { executor, run, close: stubs.close };
  }
  function rolesOf(step: AcceptanceStep) {
    return [...new Set(allowedCallerRoleRefs(step.route))];
  }
  const labelOf = new Map(
    source.model.entities.map(({ id, label }) => [id, label]),
  );
  const captureSources = new Map(
    [...flow.domainSeeds, ...flow.steps].flatMap(({ ref, captures }) =>
      Object.entries(captures).map(
        ([name, path]) => [name, { ref, path }] as const,
      ),
    ),
  );
  let active = await open(flow);
  let busy = false;
  const caseReceipts = new Map<string, CallReceipt>();
  const receipts = new Map<string, CallReceipt>();
  function snapshot() {
    return {
      flowId,
      steps: flow!.steps.map((step) => {
        const variables = active.executor.variables(step.parameters);
        const roleRef = roleOverrides.get(step.ref) ?? step.actingRoleRef;
        return {
          ref: step.ref,
          routeId: step.route.id,
          entityId: step.route.entityRef,
          method: step.route.method,
          path: step.route.path,
          url: active.executor.address(step),
          navigation: step.navigation,
          dependencies: step.dependencies,
          roleRef,
          allowedRoles: rolesOf(step).map((ref) => ({
            ref,
            label: labelOf.get(ref) ?? ref,
          })),
          callback:
            step.route.allowedCallbackRoleRefs?.includes(roleRef) ?? false,
          inputs: step.inputs,
          variables: Object.fromEntries(
            Object.entries(step.parameters).map(([name, capture]) => [
              name,
              {
                capture,
                ...captureSources.get(capture),
                value: variables.get(name),
              },
            ]),
          ),
          receipt: receipts.get(step.ref),
          ...(attemptedWrites.has(step.ref) && {
            writeAttempted: true as const,
          }),
          caseIds: (negatives.get(step.ref) ?? []).map(({ id }) => id),
        };
      }),
      caseReceipts: Object.fromEntries(caseReceipts),
    };
  }
  async function exclusive<T>(run: () => Promise<T>, task?: AbortSignal) {
    signal.throwIfAborted();
    task?.throwIfAborted();
    if (busy) throw new Error('Another chain operation is in progress.');
    busy = true;
    invocationSignal = task ? AbortSignal.any([signal, task]) : signal;
    try {
      return await run();
    } finally {
      invocationSignal = signal;
      busy = false;
    }
  }
  return {
    snapshot,
    async invoke(
      { stepRef, roleRef, caseId, prerequisite }: ChainInvocation,
      task?: AbortSignal,
    ) {
      return exclusive(async () => {
        const index = flow.steps.findIndex(({ ref }) => ref === stepRef);
        const step = flow.steps[index];
        if (!step) throw new Error('Unknown chain step.');
        if (caseId !== undefined) {
          const negative = negatives
            .get(stepRef)
            ?.find(({ id }) => id === caseId);
          if (!negative || roleRef !== undefined || prerequisite)
            throw new Error('Negative case does not belong to this step.');
          const isolated = await open(negative, true);
          try {
            let receipt: CallReceipt | undefined;
            for (const [i, request] of negative.steps.entries()) {
              invocationSignal.throwIfAborted();
              receipt = await isolated.run(request, i);
              if (!receipt.passed) break;
            }
            invocationSignal.throwIfAborted();
            if (!receipt)
              throw new Error('Negative case contains no requests.');
            caseReceipts.set(caseId, receipt);
            return { receipt, snapshot: snapshot() };
          } finally {
            await isolated.close();
          }
        }
        if (prerequisite && attemptedWrites.has(stepRef))
          throw new Error('前置写入已发送，请单独确认是否重跑。');
        if (!active.executor.address(step))
          throw new Error('Step has no valid upstream navigation.');
        const role =
          roleRef ?? roleOverrides.get(step.ref) ?? step.actingRoleRef;
        const allowed = rolesOf(step);
        if (
          allowed.length ? !allowed.includes(role) : role !== step.actingRoleRef
        )
          throw new Error('Role is not allowed for this request.');
        const invalidated = invalidatedSteps(flow, step.ref);
        active.executor.invalidate(invalidated);
        for (const ref of invalidated) receipts.delete(ref);
        roleOverrides.set(step.ref, role);
        try {
          invokingStepRef = stepRef;
          const receipt = await active.run(
            { ...step, actingRoleRef: role },
            index,
          );
          invocationSignal.throwIfAborted();
          receipts.set(step.ref, receipt);
          return { receipt, snapshot: snapshot() };
        } finally {
          invokingStepRef = undefined;
        }
      }, task);
    },
    async reset() {
      return exclusive(async () => {
        const replacement = await open(flow);
        if (signal.aborted) {
          await replacement.close();
          signal.throwIfAborted();
        }
        // Publish ownership before awaiting cleanup: an IPC stop during reset
        // must close the replacement, not the retiring listener a second time.
        const retired = active;
        active = replacement;
        receipts.clear();
        attemptedWrites.clear();
        caseReceipts.clear();
        roleOverrides.clear();
        await retired.close();
        signal.throwIfAborted();
        return snapshot();
      });
    },
    async close() {
      lifetime.abort();
      await active.close();
    },
  };
}

export type ChainDebugSession = Awaited<ReturnType<typeof startChainSession>>;
export type ChainSnapshot = ReturnType<ChainDebugSession['snapshot']>;
