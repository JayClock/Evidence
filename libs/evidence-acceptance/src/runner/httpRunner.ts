import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api/delivery';
import type {
  AsyncPollResult,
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
  field,
  followHal,
  followTemplate,
  halLink,
  halTemplate,
  responseValue,
  webUrl,
} from './httpNavigation.js';
import { startContractStubs, type StubContracts } from './contractStubs.js';

export interface HttpRunOptions {
  targetUrl: string;
  timeoutMs: number;
  concurrency: number;
  strictDrift: boolean;
  hypermediaFormat: HypermediaFormat;
  asOf?: string;
  scope?: string;
  destination?: (step: SuiteStep, read?: boolean) => string;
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
      ...(step.capabilityResults && {
        capabilityResults: Object.fromEntries(
          Object.entries(step.capabilityResults).map(([key, result]) => [
            key,
            result.ok
              ? { ...result, outputs: data({ ...result.outputs }) }
              : result,
          ]),
        ),
      }),
    })),
  };
}

export function sliceFlow(
  flow: SuiteFlow,
  scope: string | ((step: SuiteStep) => boolean),
): SuiteFlow {
  const includes =
    typeof scope === 'string'
      ? (step: SuiteStep) => step.contextRef === scope
      : scope;
  const steps = new Set<string>();
  const captures = new Map<string, string>();
  for (const step of flow.steps)
    for (const variable of Object.keys(step.captures))
      captures.set(variable, step.ref);
  for (const step of [...flow.steps].reverse()) {
    if (!includes(step) && !steps.has(step.ref)) continue;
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
        return {
          ...step,
          asyncPoll: {
            ...step.asyncPoll,
            results: step.asyncPoll.results.filter(({ afterStepRef }) =>
              steps.has(afterStepRef),
            ),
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
  const mediaType = HYPERMEDIA_MEDIA_TYPES[options.hypermediaFormat];
  const primary = new URL(targetUrl);
  const bases = [
    primary,
    ...[...options.stubMap.values()].map((url) => new URL(url)),
  ].sort((a, b) => b.pathname.length - a.pathname.length);
  const responses = new Map<string, HttpResponse>();
  const captures = new Map<string, unknown>();
  const inspectors = new Map<string, (body: unknown) => DriftReport>();
  for (const step of flow.steps)
    if (step.responseSchema)
      inspectors.set(step.ref, createDriftInspector(step.responseSchema));
  const results = new Map<
    string,
    { request: SuiteStep; result: AsyncPollResult }[]
  >();
  for (const step of flow.steps) {
    for (const result of step.asyncPoll?.results ?? []) {
      const entries = results.get(result.afterStepRef) ?? [];
      entries.push({ request: step, result });
      results.set(result.afterStepRef, entries);
    }
  }
  const stubs = await startContractStubs(
    options.stubContracts,
    flow,
    options.destination,
  );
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
    const bindings = variables(step.parameters);
    const entry = () =>
      webUrl(`${targetUrl}${expandPath(step.route.path, bindings)}`);
    if (navigation.kind === 'follow-template') {
      const template = halTemplate(upstream.body, navigation.key);
      if (
        !template &&
        navigation.optional &&
        !field(field(upstream.body, '_templates'), navigation.key)
      )
        return entry();
      if (!template)
        throw new Error(
          `Missing or invalid HAL-FORMS template '${navigation.key}' from ${navigation.fromStepRef}`,
        );
      return followTemplate(template, upstream.url, bindings);
    }
    const link = halLink(upstream.body, navigation.rel, navigation.name);
    if (
      !link &&
      navigation.optional &&
      !field(field(upstream.body, '_links'), navigation.rel)
    )
      return entry();
    if (!link)
      throw new Error(
        `Missing HAL link '${navigation.rel}' from ${navigation.fromStepRef}`,
      );
    return followHal(link, upstream.url, bindings);
  }
  function publicPathOf(url: URL): string {
    const base = bases.find(
      (base) =>
        base.origin === url.origin &&
        base.pathname !== '/' &&
        url.pathname.startsWith(`${base.pathname}/`),
    );
    return base ? url.pathname.slice(base.pathname.length) : url.pathname;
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
      const publicPath = publicPathOf(url);
      const owner = options.destination?.(step, read) ?? step.contextRef;
      const mapped = owner === scope ? targetUrl : options.stubMap.get(owner);
      if (mapped) {
        const mappedBase = new URL(mapped);
        const alreadyMapped =
          url.origin === mappedBase.origin &&
          (mappedBase.pathname === '/' ||
            url.pathname.startsWith(`${mappedBase.pathname}/`));
        if (!alreadyMapped)
          destination = webUrl(`${mapped}${publicPath}${url.search}`);
        address = destination;
      } else {
        destination = stubs.address(owner, publicPath, url.search);
      }
    }
    const response = await fetch(destination, {
      method,
      headers: {
        accept: `${mediaType}, application/json`,
        'x-evidence-role': step.actingRoleRef,
        ...(scope &&
          destination !== address &&
          !read && { 'x-evidence-step': step.ref }),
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
      requiredTemplateKeys?: readonly string[];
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
        mediaType,
        response.headers
          .get('content-type')
          ?.split(';')[0]
          ?.trim()
          .toLowerCase(),
      );
      for (const rel of spec.requiredLinkRels) {
        const link = halLink(
          response.body,
          rel,
          rel === 'curies' ? EVIDENCE_CURIE.name : undefined,
        );
        check(
          `${prefix}_links.${rel}.href`,
          true,
          rel === 'curies'
            ? link?.href === EVIDENCE_CURIE.href &&
                link.templated &&
                Array.isArray(field(field(response.body, '_links'), rel))
            : Boolean(link),
        );
      }
      for (const key of spec.requiredTemplateKeys ?? [])
        check(
          `${prefix}_templates.${key}`,
          true,
          Boolean(halTemplate(response.body, key)),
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
          result: AsyncPollResult;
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
    const name = resultCheck?.result.name;
    for (let attempt = 0; attempt < pollSpec.maxAttempts; attempt++) {
      if (attempt) await delay(pollSpec.intervalMs);
      const response = await send(request, url, {
        read: true,
        clock: resultCheck?.confirmation.asOf ?? request.asOf,
      });
      if (response.status === 404 && attempt + 1 < pollSpec.maxAttempts)
        continue;
      const result = name
        ? halLink(response.body, 'ev:result', name)
        : undefined;
      if (
        name &&
        !result &&
        response.status === 200 &&
        attempt + 1 < pollSpec.maxAttempts
      ) {
        const attemptChecks: AssertionResult[] = [];
        const attemptDrift: DriftIssue[] = [];
        validate(response, expectations(attemptChecks), attemptDrift, {
          ...pollSpec,
          status: 200,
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
        ...pollSpec,
        status: 200,
        schemaRef: request.ref,
        prefix: 'poll.',
      });
      if (!canContinue()) return;
      if (!resultCheck) {
        for (const { name } of pollSpec.results)
          check(
            `poll._links.ev:result[${name}].availableBeforeConfirmation`,
            false,
            Boolean(halLink(response.body, 'ev:result', name)),
          );
        return;
      }
      const {
        confirmation,
        result: { parameters, name: resultName, readerRoleRef },
      } = resultCheck;
      if (
        !check(
          `poll._links.ev:result[${resultName}].href`,
          true,
          Boolean(result),
        ) ||
        !result
      )
        return;
      const address = followHal(result, response.url, variables(parameters));
      const resultResponse = await send(
        { ...confirmation, actingRoleRef: readerRoleRef },
        address,
        { read: true },
      );
      validate(resultResponse, check, drift, {
        status: 200,
        requiredLinkRels: ['self'],
        schemaRef: confirmation.ref,
        prefix: `result.ev:result[${resultName}].`,
      });
      for (const [path, expected] of Object.entries(confirmation.assertions))
        check(
          `result.ev:result[${resultName}].jsonpath.${path}`,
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
            if (response.headers.has('location')) {
              stubs.recordResource(
                step,
                publicPathOf(locationOf(response)),
                response.body,
              );
            }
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
            const completed = results.get(step.ref) ?? [];
            for (const { request, result } of completed) {
              if (!canContinue()) break;
              if (request.asyncPoll)
                await poll(
                  request,
                  request.asyncPoll,
                  { confirmation: step, result },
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
