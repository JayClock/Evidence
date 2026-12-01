import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import type {
  AsyncPollSpec,
  SuiteFlow,
  SuiteStep,
} from '../delivery/scenarioProjector.js';
import type {
  AssertionResult,
  StepExecutionResult,
} from './acceptanceRunner.js';
import {
  createDriftInspector,
  type DriftIssue,
  type DriftReport,
} from './driftInspector.js';
import {
  expandPath,
  followHal,
  halLink,
  responseValue,
  webUrl,
} from './httpNavigation.js';
import { startContractStubs, type StubContracts } from './contractStubs.js';

export interface HttpRunOptions {
  targetUrl: string;
  timeoutMs: number;
  concurrency: number;
  strictDrift: boolean;
  asOf?: string;
  scope?: string;
  stubMap: ReadonlyMap<string, string>;
  stubContracts: StubContracts;
}

interface HttpResponse {
  url: URL;
  status: number;
  headers: Headers;
  body: unknown;
  invalidJson: boolean;
}

function isolateIds(flow: SuiteFlow, prefix: string): SuiteFlow {
  const ids = new Map<string, string>();
  for (const step of flow.steps) {
    if (step.route.method !== 'POST' || step.status < 200 || step.status >= 300)
      continue;
    const id = Object.hasOwn(step.inputs, 'id') ? step.inputs.id : undefined;
    if (typeof id === 'string' && id) ids.set(id, `${prefix}-${id}`);
  }
  const rewrite = (value: unknown): unknown => {
    if (typeof value === 'string') return ids.get(value) ?? value;
    if (Array.isArray(value)) return value.map(rewrite);
    if (value !== null && typeof value === 'object')
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, rewrite(entry)]),
      );
    return value;
  };
  const data = (value: Record<string, unknown>) =>
    rewrite(value) as Record<string, unknown>;
  return {
    ...flow,
    steps: flow.steps.map((step) => ({
      ...step,
      inputs: data(step.inputs),
      assertions: data(step.assertions),
    })),
  };
}

export function sliceFlow(flow: SuiteFlow, scope: string): SuiteFlow {
  const steps = new Set<string>();
  const captures = new Map<string, string>();
  for (const step of flow.steps)
    for (const variable of Object.keys(step.captures))
      captures.set(variable, step.ref);
  for (const step of [...flow.steps].reverse()) {
    if (step.contextRef !== scope && !steps.has(step.ref)) continue;
    steps.add(step.ref);
    step.dependencies.forEach((ref) => steps.add(ref));
    if (step.navigation.kind !== 'entry')
      steps.add(step.navigation.fromStepRef);
    for (const variable of Object.values(step.parameters)) {
      const ref = captures.get(variable);
      if (ref) steps.add(ref);
    }
  }
  return {
    ...flow,
    steps: flow.steps
      .filter(({ ref }) => steps.has(ref))
      .map((step) => {
        if (!step.asyncPoll) return step;
        const {
          afterStepRef,
          expectedResultRel,
          additionalResults,
          resultParameters,
          ...poll
        } = step.asyncPoll;
        const kept = additionalResults?.filter((result) =>
          steps.has(result.afterStepRef),
        );
        return {
          ...step,
          asyncPoll: {
            ...poll,
            ...(afterStepRef &&
              expectedResultRel &&
              steps.has(afterStepRef) && {
                afterStepRef,
                expectedResultRel,
                ...(resultParameters && { resultParameters }),
              }),
            ...(kept?.length && { additionalResults: kept }),
          },
        };
      }),
  };
}

function expectations(assertions: AssertionResult[]) {
  return (path: string, expected: unknown, actual: unknown) => {
    const passed = isDeepStrictEqual(actual, expected);
    assertions.push({ path, expected, actual, passed });
    return passed;
  };
}

async function executeFlow(
  flow: SuiteFlow,
  options: HttpRunOptions,
): Promise<StepExecutionResult[]> {
  const { targetUrl, scope } = options;
  const primary = new URL(targetUrl);
  const bases = [
    primary,
    ...[...options.stubMap.values()].map((url) => new URL(url)),
  ].sort((a, b) => b.pathname.length - a.pathname.length);
  const responses = new Map<string, HttpResponse>();
  const captures = new Map<string, unknown>();
  const inspectors = new Map<string, (body: unknown) => DriftReport>();
  const byRef = new Map(flow.steps.map((step) => [step.ref, step]));
  for (const step of flow.steps)
    if (step.responseSchema)
      inspectors.set(step.ref, createDriftInspector(step.responseSchema));
  const results = new Map<
    string,
    { request: SuiteStep; rel: string; parameters: Record<string, string> }[]
  >();
  const after = (
    ref: string,
    request: SuiteStep,
    rel: string,
    parameters: Record<string, string> = {},
  ) => {
    if (!byRef.has(ref)) return;
    const entries = results.get(ref) ?? [];
    entries.push({ request, rel, parameters });
    results.set(ref, entries);
  };
  for (const step of flow.steps) {
    if (step.asyncPoll?.afterStepRef && step.asyncPoll.expectedResultRel)
      after(
        step.asyncPoll.afterStepRef,
        step,
        step.asyncPoll.expectedResultRel,
        step.asyncPoll.resultParameters,
      );
    for (const result of step.asyncPoll?.additionalResults ?? [])
      after(result.afterStepRef, step, result.rel, result.parameters);
  }
  const stubs = await startContractStubs(options.stubContracts, flow);
  function variables(parameters: Record<string, string>) {
    return new Map([
      ...captures,
      ...Object.entries(parameters).map(
        ([key, capture]) => [key, captures.get(capture)] as const,
      ),
    ]);
  }
  function navigate(step: SuiteStep): URL {
    const { navigation } = step;
    if (navigation.kind === 'entry')
      return webUrl(
        `${targetUrl}${expandPath(navigation.path, variables(step.parameters))}`,
      );
    const upstream = responses.get(navigation.fromStepRef);
    if (!upstream)
      throw new Error(`Missing response from ${navigation.fromStepRef}`);
    if (navigation.kind === 'follow-location') return locationOf(upstream);
    const link = halLink(upstream.body, navigation.rel);
    if (!link)
      throw new Error(
        `Missing HAL link '${navigation.rel}' from ${navigation.fromStepRef}`,
      );
    return followHal(link, upstream.url, variables(step.parameters));
  }
  async function send(
    step: SuiteStep,
    url: URL,
    { read = false, clock = step.asOf } = {},
  ): Promise<HttpResponse> {
    const method = read ? 'GET' : step.route.method;
    let destination = url;
    let address = url;
    if (scope) {
      const base = bases.find(
        (base) =>
          base.origin === url.origin &&
          base.pathname !== '/' &&
          url.pathname.startsWith(`${base.pathname}/`),
      );
      const publicPath = base
        ? url.pathname.slice(base.pathname.length)
        : url.pathname;
      const mapped =
        step.contextRef === scope
          ? targetUrl
          : options.stubMap.get(step.serviceId);
      if (mapped) {
        const mappedBase = new URL(mapped);
        const alreadyMapped =
          url.origin === mappedBase.origin &&
          (step.contextRef === scope ||
            mappedBase.pathname === '/' ||
            url.pathname.startsWith(`${mappedBase.pathname}/`));
        if (!alreadyMapped)
          destination = webUrl(`${mapped}${publicPath}${url.search}`);
        address = destination;
      } else {
        destination = stubs.address(step.serviceId, publicPath, url.search);
      }
    }
    const response = await fetch(destination, {
      method,
      headers: {
        accept: 'application/hal+json, application/json',
        'x-evidence-role': step.actingRoleRef,
        'x-evidence-asof': options.asOf ?? clock,
        ...(method === 'POST' && { 'content-type': 'application/json' }),
      },
      ...(method === 'POST' && { body: JSON.stringify(step.inputs) }),
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeoutMs),
    });
    const text = await response.text();
    let body: unknown;
    let invalidJson = false;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        invalidJson = true;
      }
    }
    return {
      url: address,
      status: response.status,
      headers: response.headers,
      body,
      invalidJson,
    };
  }

  function validate(
    response: HttpResponse,
    check: ReturnType<typeof expectations>,
    drift: DriftIssue[],
    spec: {
      status: number;
      requiredLinkRels: readonly string[];
      schemaRef: string;
      requiresLocation?: true;
      prefix?: string;
    },
  ): void {
    const { prefix = '' } = spec;
    if (!check(`${prefix}res.status`, spec.status, response.status)) return;
    if ([200, 201, 202].includes(spec.status)) {
      check(
        `${prefix}content-type`,
        'application/hal+json',
        response.headers
          .get('content-type')
          ?.split(';')[0]
          ?.trim()
          .toLowerCase(),
      );
      for (const rel of spec.requiredLinkRels)
        check(
          `${prefix}_links.${rel}.href`,
          true,
          Boolean(halLink(response.body, rel)),
        );
    }
    if (spec.requiresLocation || [201, 202].includes(spec.status)) {
      let valid = false;
      try {
        locationOf(response);
        valid = true;
      } catch {
        /* Report an invalid or missing address with the received header. */
      }
      check(`${prefix}Location`, true, valid);
    }
    const report =
      spec.status >= 200 && spec.status < 300 && response.invalidJson
        ? [
            {
              type: 'type_mismatch',
              path: '',
              keyword: 'parse',
              message: 'Response is not valid JSON',
            } satisfies DriftIssue,
          ]
        : inspectors.get(spec.schemaRef)?.(response.body).issues;
    if (report) {
      drift.push(...report);
      if (options.strictDrift)
        check(`${prefix}schema`, true, report.length === 0);
    }
  }

  function locationOf(response: HttpResponse): URL {
    const location = response.headers.get('location');
    if (!location || /[{}\\\s]/.test(location))
      throw new Error('Invalid or missing Location header');
    return webUrl(location, response.url.href);
  }

  async function poll(
    request: SuiteStep,
    pollSpec: AsyncPollSpec,
    resultCheck:
      | {
          confirmation: SuiteStep;
          rel: string;
          parameters: Record<string, string>;
        }
      | undefined,
    check: ReturnType<typeof expectations>,
    drift: DriftIssue[],
    canContinue: () => boolean,
  ): Promise<void> {
    const accepted = responses.get(request.ref);
    if (!accepted)
      throw new Error(`Missing async response from ${request.ref}`);
    const url = locationOf(accepted);
    const rel = resultCheck?.rel;
    for (let attempt = 0; attempt < pollSpec.maxAttempts; attempt++) {
      if (attempt) await delay(pollSpec.intervalMs);
      const response = await send(request, url, {
        read: true,
        clock: resultCheck?.confirmation.asOf ?? request.asOf,
      });
      if (response.status === 404 && attempt + 1 < pollSpec.maxAttempts)
        continue;
      const result = rel ? halLink(response.body, rel) : undefined;
      if (
        rel &&
        !result &&
        response.status === 200 &&
        attempt + 1 < pollSpec.maxAttempts
      ) {
        const attemptChecks: AssertionResult[] = [];
        const attemptDrift: DriftIssue[] = [];
        validate(response, expectations(attemptChecks), attemptDrift, {
          status: 200,
          requiredLinkRels: pollSpec.requiredLinkRels,
          schemaRef: request.ref,
          prefix: 'poll.',
        });
        if (
          attemptChecks.every(({ passed }) => passed) &&
          !response.invalidJson
        ) {
          drift.push(...attemptDrift);
          continue;
        }
      }
      validate(response, check, drift, {
        status: 200,
        requiredLinkRels: pollSpec.requiredLinkRels,
        schemaRef: request.ref,
        prefix: 'poll.',
      });
      if (!canContinue()) return;
      if (!resultCheck) {
        const scheduled = [
          pollSpec.expectedResultRel,
          ...(pollSpec.additionalResults ?? []).map(({ rel }) => rel),
        ];
        for (const pending of scheduled)
          if (pending)
            check(
              `poll._links.${pending}.availableBeforeConfirmation`,
              false,
              Boolean(halLink(response.body, pending)),
            );
        return;
      }
      const { confirmation, parameters } = resultCheck;
      if (!check(`poll._links.${rel}.href`, true, Boolean(result)) || !result)
        return;
      const address = followHal(result, response.url, variables(parameters));
      const resultResponse = await send(
        { ...confirmation, actingRoleRef: request.actingRoleRef },
        address,
        { read: true },
      );
      validate(resultResponse, check, drift, {
        status: 200,
        requiredLinkRels: ['self'],
        schemaRef: confirmation.ref,
        prefix: `result.${rel}.`,
      });
      for (const [path, expected] of Object.entries(confirmation.assertions))
        check(
          `result.${rel}.jsonpath.${path}`,
          expected,
          responseValue(resultResponse.body, path),
        );
      return;
    }
  }

  const steps: StepExecutionResult[] = [];
  try {
    for (const [index, step] of flow.steps.entries()) {
      const started = performance.now();
      const assertions: AssertionResult[] = [];
      const drift: DriftIssue[] = [];
      const check = expectations(assertions);
      const canContinue = () => assertions.every(({ passed }) => passed);
      const skipped = steps.at(-1)?.passed === false;
      let status: number | undefined;
      let url = `${targetUrl}${step.route.path}`;
      let failureDetails: string | undefined;
      if (!skipped) {
        try {
          const address = navigate(step);
          url = address.href;
          const response = await send(step, address);
          url = response.url.href;
          status = response.status;
          validate(response, check, drift, { ...step, schemaRef: step.ref });
          for (const [path, expected] of Object.entries(step.assertions))
            check(
              `jsonpath.${path}`,
              expected,
              responseValue(response.body, path),
            );
          if (canContinue()) {
            responses.set(step.ref, response);
            for (const [name, path] of Object.entries(step.captures))
              captures.set(name, responseValue(response.body, path));
            if (step.asyncPoll)
              await poll(
                step,
                step.asyncPoll,
                undefined,
                check,
                drift,
                canContinue,
              );
            for (const { request, rel, parameters } of results.get(step.ref) ??
              []) {
              if (!canContinue()) break;
              if (request.asyncPoll)
                await poll(
                  request,
                  request.asyncPoll,
                  { confirmation: step, rel, parameters },
                  check,
                  drift,
                  canContinue,
                );
            }
          }
        } catch (error) {
          failureDetails =
            error instanceof Error ? error.message : String(error);
        }
      }
      steps.push({
        id: `${flow.id}/${index + 1}`,
        flow: flow.id,
        name: step.ref,
        method: step.route.method,
        url,
        ...(status === undefined ? {} : { status }),
        expectedStatus: step.status,
        passed: !skipped && !failureDetails && canContinue(),
        skipped,
        errored: failureDetails !== undefined,
        durationMs: skipped ? 0 : Math.round(performance.now() - started),
        assertions,
        ...(failureDetails && { failureDetails }),
        ...(drift.length && { driftIssues: drift }),
      });
    }
    return steps;
  } finally {
    await stubs.close();
  }
}

export async function runHttpFlows(
  flows: readonly SuiteFlow[],
  options: HttpRunOptions,
): Promise<StepExecutionResult[]> {
  const batch = `r${randomUUID()}`;
  const reports: StepExecutionResult[][] = [];
  let next = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(flows.length, options.concurrency) },
      async () => {
        while (next < flows.length) {
          const index = next++;
          reports[index] = await executeFlow(
            isolateIds(flows[index]!, `${batch}-${index + 1}`),
            options,
          );
        }
      },
    ),
  );
  return reports.flat();
}
