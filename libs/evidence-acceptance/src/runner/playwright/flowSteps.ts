import {
  expect,
  request as requestFactory,
  type APIRequestContext,
} from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { authHeaders, type AuthProfiles } from '../authProfiles.js';
import { isDeepStrictEqual } from 'node:util';
import {
  readResponseField as field,
  readResponsePath,
} from '@evidence/fulfillment';
import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
} from '@evidence/api/delivery';
import {
  expandPath,
  type AsyncPollResult,
  type AsyncPollSpec,
  type SuiteFlow,
  type SuiteProjection,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import type { DriftIssue } from '../driftInspector.js';
import type { SuiteDrift } from '../suiteDrift.js';
import {
  followHal,
  followTemplate,
  parseNavigation,
  webUrl,
} from '../httpNavigation.js';
import type { AssertionResult, StepExecutionResult } from '../index.js';
import type { startContractStubs } from '../stubs/stubServer.js';
import { bindEvidenceIds } from '../../suite/evidenceIds.js';

export interface HttpRunOptions {
  targetUrl: string;
  execution: SuiteProjection['execution'];
  authProfiles?: AuthProfiles;
  timeoutMs: number;
  strictDrift: boolean;
  hypermediaFormat: HypermediaFormat;
  asOf?: string;
  scope?: string;
  stubMap: ReadonlyMap<string, string>;
  inspectDrift?: SuiteDrift;
}

interface HttpResponse {
  url: URL;
  status: number;
  headers: Headers;
  body: unknown;
  invalidJson: boolean;
  navigation: Awaited<ReturnType<typeof parseNavigation>>;
}

function expectations(assertions: AssertionResult[]) {
  return (path: string, expected: unknown, actual: unknown) => {
    const passed = isDeepStrictEqual(actual, expected);
    assertions.push({ path, expected, actual, passed });
    return passed;
  };
}

export async function executeFlow(
  flow: SuiteFlow,
  options: HttpRunOptions,
  request: APIRequestContext,
  stubs: Awaited<ReturnType<typeof startContractStubs>>,
  evidenceIds: Map<string, string>,
): Promise<StepExecutionResult[]> {
  const { targetUrl, scope } = options;
  const mediaType = HYPERMEDIA_MEDIA_TYPES[options.hypermediaFormat];
  const primary = new URL(targetUrl);
  const bases = [
    primary,
    ...[...options.stubMap.values()].map((url) => new URL(url)),
  ].sort((a, b) => b.pathname.length - a.pathname.length);
  const responses = new Map<string, HttpResponse>();
  const captures = new Map(
    flow.domainSeeds.flatMap(({ values, captures }) =>
      Object.entries(captures).map(
        ([name, path]) => [name, readResponsePath(values, path)] as const,
      ),
    ),
  );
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
      const template = upstream.navigation.template(navigation.key);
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
    const link = upstream.navigation.link(navigation.rel, navigation.name);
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
    {
      read = false,
      clock = step.asOf,
      key,
      inputs = step.inputs,
      etag,
    }: {
      read?: boolean;
      clock?: string;
      key?: string;
      inputs?: Record<string, unknown>;
      etag?: string;
    } = {},
  ): Promise<HttpResponse> {
    const method = read ? 'GET' : step.route.method;
    let destination = url;
    let address = url;
    if (scope) {
      const publicPath = publicPathOf(url);
      const owner = step.contextRef;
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
    const localStub = destination !== address;
    const auth = options.execution.auth;
    const sensitiveIdentity =
      auth.scheme === 'bearer' ||
      auth.scheme === 'apiKey' ||
      options.authProfiles !== undefined;
    if (
      !localStub &&
      sensitiveIdentity &&
      !bases.some((base) => base.origin === destination.origin)
    )
      throw new Error(
        `Unconfigured HTTP origin in navigation: ${destination.origin}`,
      );
    const clockHeader = options.execution.acceptance.clockHeader;
    const identity = localStub
      ? {
          'x-evidence-role': step.actingRoleRef,
          'x-evidence-asof': options.asOf ?? clock,
        }
      : authHeaders(step, options.execution, options.authProfiles);
    // A server may have set a cookie during the prefix; don't reuse it for
    // authentication-negative checks or when switching subjects.
    const isolated =
      step.omitAuth || step.actorSlot === 'foreign'
        ? await requestFactory.newContext()
        : undefined;
    const response = await (isolated ?? request)
      .fetch(destination.href, {
        method,
        headers: {
          accept: `${mediaType}, application/json`,
          ...identity,
          ...(localStub && !read && { 'x-evidence-step': step.ref }),
          ...(!localStub &&
            clockHeader && { [clockHeader]: options.asOf ?? clock }),
          ...(etag && { 'If-None-Match': etag }),
          ...(method === 'POST' &&
            step.route.idempotencyHeader && {
              [step.route.idempotencyHeader.name]: key ?? randomUUID(),
            }),
          ...(method === 'POST' && { 'content-type': 'application/json' }),
        },
        ...(method === 'POST' && {
          data: JSON.stringify(bindEvidenceIds(inputs, evidenceIds)),
        }),
        maxRedirects: 0,
        timeout: options.timeoutMs,
      })
      .catch(async () => {
        await isolated?.dispose();
        throw new Error(
          `HTTP ${method} failed for ${address.origin}${address.pathname}`,
        );
      });
    const status = response.status();
    const headers = new Headers();
    for (const { name, value } of response.headersArray())
      headers.append(name, value);
    const text = await response.text().finally(async () => {
      await response.dispose();
      await isolated?.dispose();
    });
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
      status,
      headers,
      body,
      invalidJson,
      navigation: await parseNavigation(body, address),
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
      step: SuiteStep;
      read?: boolean;
      requiresLocation?: true;
      prefix?: string;
    },
  ): void {
    const { prefix = '' } = spec;
    const statusMatches = check(
      `${prefix}res.status`,
      spec.status,
      response.status,
    );
    const contractIssues = options.inspectDrift?.(
      spec.step,
      {
        statusCode: response.status,
        headers: Object.fromEntries(response.headers),
        body: response.body,
      },
      publicPathOf(response.url),
      spec.status,
      spec.read ?? false,
    );
    if (!statusMatches) {
      drift.push(...(contractIssues ?? []));
      return;
    }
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
        const link = response.navigation.link(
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
          Boolean(response.navigation.template(key)),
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
        : contractIssues;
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
    let response: HttpResponse | undefined;
    let attempt = 0;
    await expect
      .poll(
        async () => {
          attempt++;
          response = await send(
            { ...request, omitAuth: pollSpec.omitAuth },
            url,
            {
              read: true,
              clock: resultCheck?.confirmation.asOf ?? request.asOf,
            },
          );
          if (attempt >= pollSpec.maxAttempts) return true;
          if (response.status === 404) return false;
          if (
            name &&
            response.status === 200 &&
            !response.navigation.link('ev:result', name)
          ) {
            const attemptChecks: AssertionResult[] = [];
            const attemptDrift: DriftIssue[] = [];
            validate(response, expectations(attemptChecks), attemptDrift, {
              ...pollSpec,
              status: 200,
              step: request,
              read: true,
              prefix: 'poll.',
            });
            if (
              attemptChecks.every(({ passed }) => passed) &&
              !response.invalidJson
            ) {
              drift.push(...attemptDrift);
              return false;
            }
          }
          return true;
        },
        {
          intervals: [pollSpec.intervalMs],
          timeout: Math.min(
            2147483647,
            pollSpec.maxAttempts * (pollSpec.intervalMs + options.timeoutMs) +
              1000,
          ),
        },
      )
      .toBe(true);
    if (!response) throw new Error('Missing polling response');
    const result = name
      ? response.navigation.link('ev:result', name)
      : undefined;
    validate(response, check, drift, {
      ...pollSpec,
      status: 200,
      step: request,
      read: true,
      prefix: 'poll.',
    });
    if (request.generatedId !== undefined)
      check(
        'poll.jsonpath.$["id"]',
        evidenceIds.get(request.generatedId),
        field(response.body, 'id'),
      );
    if (!canContinue()) return;
    if (!resultCheck) {
      for (const { name } of pollSpec.results)
        check(
          `poll._links.ev:result[${name}].availableBeforeConfirmation`,
          false,
          Boolean(response.navigation.link('ev:result', name)),
        );
      return;
    }
    const {
      confirmation,
      result: { parameters, name: resultName, readerRoleRef, omitAuth },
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
      { ...confirmation, actingRoleRef: readerRoleRef, omitAuth },
      address,
      { read: true },
    );
    validate(resultResponse, check, drift, {
      status: 200,
      requiredLinkRels: ['self'],
      step: confirmation,
      read: true,
      prefix: `result.ev:result[${resultName}].`,
    });
    for (const [path, expected] of Object.entries(
      bindEvidenceIds(confirmation.assertions, evidenceIds),
    ))
      check(
        `result.ev:result[${resultName}].jsonpath.${path}`,
        expected,
        readResponsePath(resultResponse.body, path),
      );
  }

  const steps: StepExecutionResult[] = [];
  let failedStep: string | undefined;
  for (const [index, step] of flow.steps.entries()) {
    const started = performance.now();
    const assertions: AssertionResult[] = [];
    const drift: DriftIssue[] = [];
    const check = expectations(assertions);
    const canContinue = () => assertions.every(({ passed }) => passed);
    const skipped = failedStep !== undefined;
    let status: number | undefined;
    let url = `${targetUrl}${step.route.path}`;
    let failureDetails: string | undefined;
    if (!skipped) {
      try {
        const address = navigate(step);
        url = address.href;
        const response = await (async () => {
          if (step.conditionalGet) {
            const first = await send(step, address);
            validate(first, check, drift, {
              ...step,
              step,
              status: 200,
              prefix: 'initial.',
            });
            const etag = first.headers.get('etag');
            check('initial.ETag present', true, Boolean(etag));
            if (!canContinue() || !etag) return first;
            const cached = await send(step, address, { etag });
            check(
              'conditional response has no body',
              true,
              cached.body === undefined && !cached.invalidJson,
            );
            return cached;
          }
          if (step.raceCount) {
            const replies = await Promise.all(
              Array.from({ length: step.raceCount }, () => send(step, address)),
            );
            const winner = replies.find(
              (reply) => reply.status === step.status,
            );
            check(
              'race.winners',
              1,
              replies.filter((reply) => reply.status === step.status).length,
            );
            check(
              'race.conflicts',
              step.raceCount - 1,
              replies.filter((reply) => reply.status === 409).length,
            );
            for (const loser of replies.filter((reply) => reply.status === 409))
              validate(loser, check, drift, {
                step,
                status: 409,
                prefix: 'race.loser.',
                requiredLinkRels: [],
              });
            return winner ?? replies[0]!;
          }
          if (step.idempotencyMode) {
            const key = randomUUID();
            const first = await send(step, address, { key });
            validate(first, check, drift, {
              ...step,
              step,
              status: step.idempotencyInitialStatus ?? step.status,
              prefix: 'initial.',
            });
            if (!canContinue()) return first;
            const replay = await send(step, address, {
              key,
              inputs: step.idempotencyConflictInputs ?? step.inputs,
            });
            if (
              step.idempotencyMode === 'replay' &&
              replay.status === first.status
            ) {
              check(
                'replay.Location',
                locationOf(first).href,
                locationOf(replay).href,
              );
              if (field(first.body, 'id') !== undefined)
                check(
                  'replay.id',
                  field(first.body, 'id'),
                  field(replay.body, 'id'),
                );
            }
            return replay;
          }
          return send(step, address);
        })();
        url = response.url.href;
        status = response.status;
        validate(response, check, drift, { ...step, step });
        if (step.generatedId !== undefined && canContinue()) {
          const id = field(response.body, 'id');
          const location = locationOf(response);
          const self = response.navigation.link('self');
          const validId =
            typeof id === 'string' &&
            id.length > 0 &&
            id !== '.' &&
            id !== '..';
          const matchesLocation =
            validId &&
            id === decodeURIComponent(location.pathname.split('/').at(-1)!);
          const matchesSelf =
            self !== undefined &&
            !self.templated &&
            webUrl(self.href, response.url.href).href === location.href;
          check(
            'identity matches Location and self',
            true,
            matchesLocation && matchesSelf,
          );
          if (matchesLocation && matchesSelf)
            evidenceIds.set(step.generatedId, id);
        }
        for (const [path, expected] of Object.entries(
          bindEvidenceIds(step.assertions, evidenceIds),
        ))
          check(
            `jsonpath.${path}`,
            expected,
            readResponsePath(response.body, path),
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
            captures.set(name, readResponsePath(response.body, path));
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
        failureDetails = error instanceof Error ? error.message : String(error);
      }
    }
    const passed = !skipped && !failureDetails && canContinue();
    steps.push({
      id: `${flow.id}/${index + 1}`,
      flow: flow.id,
      tier: flow.tier,
      name: step.ref,
      method: step.route.method,
      url,
      ...(status === undefined ? {} : { status }),
      expectedStatus: step.status,
      passed,
      skipped,
      ...(skipped && { skipReason: `upstream step failed: ${failedStep}` }),
      errored: failureDetails !== undefined,
      durationMs: skipped ? 0 : Math.round(performance.now() - started),
      assertions,
      ...(failureDetails && { failureDetails }),
      ...(drift.length && { driftIssues: drift }),
    });
    if (!passed && !skipped) failedStep = step.ref;
  }
  return steps;
}
