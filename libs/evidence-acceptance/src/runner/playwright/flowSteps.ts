import type { APIRequestContext } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { authHeaders, type AuthProfiles } from '../authProfiles.js';
import { isDeepStrictEqual } from 'node:util';
import { compactCanonicalJson } from '@evidence/schema';
import {
  readResponseField as field,
  readResponsePath,
} from '@evidence/fulfillment';
import {
  EVIDENCE_CURIE,
  HAL_MEDIA_TYPE,
  PROBLEM_MEDIA_TYPE,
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
import { followHal, parseNavigation } from '../httpNavigation.js';
import { webUrl } from '../webUrl.js';
import { MockTargetError, requireRealResponse } from '../realTarget.js';
import type { AssertionResult, StepExecutionResult } from '../index.js';
import type { startContractStubs } from '../stubs/stubServer.js';
import { bindEvidenceIds } from '../../suite/evidenceIds.js';

export interface HttpRunOptions {
  targetUrl: string;
  execution: SuiteProjection['execution'];
  authProfiles?: AuthProfiles;
  timeoutMs: number;
  strictDrift: boolean;
  asOf?: string;
  scope?: string;
  stubMap: ReadonlyMap<string, string>;
  inspectDrift?: SuiteDrift;
  /** Interactive chains require a real affordance and constrain its origin. */
  interactive?: boolean;
  discoveryRead?: (
    step: SuiteStep,
  ) => { contextRef: string; roles: readonly string[] } | undefined;
  signal?: AbortSignal;
}

interface HttpResponse {
  url: URL;
  status: number;
  headers: Headers;
  body: unknown;
  invalidJson: boolean;
  ifMatch?: 'current' | 'stale';
  navigation: ReturnType<typeof parseNavigation>;
}

function expectations(assertions: AssertionResult[]) {
  return (
    path: string,
    expected: unknown,
    actual: unknown,
    initiatingOccurrenceId?: string,
  ) => {
    const passed = isDeepStrictEqual(actual, expected);
    assertions.push({
      path,
      expected,
      actual,
      passed,
      ...(initiatingOccurrenceId && { initiatingOccurrenceId }),
    });
    return passed;
  };
}

export type HttpTransport = (
  url: URL,
  request: {
    method: string;
    headers: Record<string, string>;
    body?: string;
    timeout: number;
    isolated: boolean;
  },
) => Promise<{ status: number; headers: Headers; text: string }>;

export function createFlowExecutor(
  flow: SuiteFlow,
  options: HttpRunOptions,
  transport: HttpTransport,
  stubs: Awaited<ReturnType<typeof startContractStubs>>,
  evidenceIds: Map<string, string>,
) {
  const { targetUrl, scope } = options;
  const mediaType = HAL_MEDIA_TYPE;
  const primary = new URL(targetUrl);
  const bases = [
    primary,
    ...[...options.stubMap.values()].map((url) => new URL(url)),
  ].sort((a, b) => b.pathname.length - a.pathname.length);
  const responses = new Map<string, HttpResponse>();
  const discovered = new Map<string, HttpResponse>();
  const seeds = new Map(
    flow.domainSeeds.flatMap(({ values, captures }) =>
      Object.entries(captures).map(
        ([name, path]) => [name, readResponsePath(values, path)] as const,
      ),
    ),
  );
  const capturedByStep = new Map<
    string,
    { order: number; values: Record<string, unknown> }
  >();
  let captureOrder = 0;
  const succeeded = new Set<string>();
  let seedRefs: Set<string> | undefined;
  let stepsByRef: Map<string, SuiteStep> | undefined;
  const stepOf = (ref: string) => {
    if (!stepsByRef) {
      stepsByRef = new Map();
      for (const step of flow.steps)
        if (!stepsByRef.has(step.ref)) stepsByRef.set(step.ref, step);
    }
    return stepsByRef.get(ref);
  };
  const captureSources = new Map<string, Set<string>>();
  const discoveryDependents = new Map<string, SuiteStep[]>();
  const results = new Map<
    string,
    { request: SuiteStep; result: AsyncPollResult }[]
  >();
  for (const step of flow.steps) {
    for (const name of Object.keys(step.captures)) {
      const refs = captureSources.get(name) ?? new Set<string>();
      refs.add(step.ref);
      captureSources.set(name, refs);
    }
    if (options.interactive && step.navigation.kind === 'follow-hal') {
      for (const ref of new Set([
        step.navigation.fromStepRef,
        ...step.dependencies,
      ])) {
        const entries = discoveryDependents.get(ref) ?? [];
        entries.push(step);
        discoveryDependents.set(ref, entries);
      }
    }
    for (const result of step.asyncPoll?.results ?? []) {
      const entries = results.get(result.afterStepRef) ?? [];
      entries.push({ request: step, result });
      results.set(result.afterStepRef, entries);
    }
  }
  function variables(parameters: Record<string, string>) {
    return {
      get(name: string) {
        const capture = Object.prototype.propertyIsEnumerable.call(
          parameters,
          name,
        )
          ? parameters[name]!
          : name;
        let value = seeds.get(capture);
        let order = -1;
        for (const ref of captureSources.get(capture) ?? []) {
          const observed = capturedByStep.get(ref);
          if (
            observed &&
            observed.order > order &&
            Object.hasOwn(observed.values, capture)
          ) {
            order = observed.order;
            value = observed.values[capture];
          }
        }
        return value;
      },
    };
  }
  function navigate(step: SuiteStep): URL {
    const { navigation } = step;
    if (navigation.kind === 'entry')
      return webUrl(
        `${targetUrl}${expandPath(navigation.path, variables(step.parameters))}`,
      );
    const upstream =
      discovered.get(step.ref) ?? responses.get(navigation.fromStepRef);
    if (!upstream)
      throw new Error(`Missing response from ${navigation.fromStepRef}`);
    if (navigation.kind === 'follow-location') return locationOf(upstream);
    const bindings = variables(step.parameters);
    const link = upstream.navigation.link(navigation.rel, navigation.name);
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
  function allowedAddress(url: URL, step: SuiteStep, read = false) {
    return (
      bases.some(
        (base) =>
          base.origin === url.origin &&
          (base.pathname === '/' ||
            url.pathname.startsWith(`${base.pathname}/`)),
      ) &&
      (read ||
        publicPathOf(url) ===
          expandPath(
            step.navigation.kind === 'entry'
              ? step.navigation.path
              : step.route.path,
            variables(step.parameters),
          ))
    );
  }
  function routeAddress(url: URL, owner: string) {
    if (!scope) return { destination: url, address: url };
    const publicPath = publicPathOf(url);
    const mapped = owner === scope ? targetUrl : options.stubMap.get(owner);
    if (!mapped)
      return {
        destination: stubs.address(owner, publicPath, url.search),
        address: url,
      };
    const base = new URL(mapped);
    const alreadyMapped =
      url.origin === base.origin &&
      (base.pathname === '/' || url.pathname.startsWith(`${base.pathname}/`));
    const address = alreadyMapped
      ? url
      : webUrl(`${mapped}${publicPath}${url.search}`);
    return { destination: address, address };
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
    const hasBody = method !== 'GET' && method !== 'DELETE';
    const priorEtag = step.ifMatchFrom
      ? responses.get(step.ifMatchFrom)?.headers.get('etag')
      : undefined;
    const match = step.staleIfMatch ? '"stale"' : priorEtag;
    if (step.ifMatchFrom && !match)
      throw new Error(`Missing ETag from ${step.ifMatchFrom}`);
    if (options.interactive && !allowedAddress(url, step, read))
      throw new Error(
        'Navigation leaves the configured backend or does not match the modeled operation.',
      );
    const { destination, address } = routeAddress(url, step.contextRef);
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
          ...(!step.omitAuth && {
            'x-evidence-role': step.actingRoleRef,
            'x-evidence-actor': step.actorSlot ?? 'primary',
          }),
          'x-evidence-asof': options.asOf ?? clock,
        }
      : authHeaders(step, options.execution, options.authProfiles);
    // A server may have set a cookie during the prefix; don't reuse it for
    // authentication-negative checks or when switching subjects.
    const { status, headers, text } = await transport(destination, {
      method,
      headers: {
        accept: `${mediaType}, ${PROBLEM_MEDIA_TYPE}`,
        ...identity,
        ...(localStub && !read && { 'x-evidence-step': step.ref }),
        ...(!localStub &&
          clockHeader && { [clockHeader]: options.asOf ?? clock }),
        ...(etag && { 'If-None-Match': etag }),
        ...(method === 'POST' &&
          step.route.idempotencyHeader && {
            [step.route.idempotencyHeader.name]: key ?? randomUUID(),
          }),
        ...(match && { 'If-Match': match }),
        ...(hasBody && { 'content-type': 'application/json' }),
      },
      ...(hasBody && {
        body: compactCanonicalJson(bindEvidenceIds(inputs, evidenceIds)),
      }),
      isolated: step.omitAuth === true || step.actorSlot === 'foreign',
      timeout: options.timeoutMs,
    }).catch(() => {
      throw new Error(
        `HTTP ${method} failed for ${address.origin}${address.pathname}`,
      );
    });
    requireRealResponse(headers);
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
      ...(match &&
        priorEtag && { ifMatch: match === priorEtag ? 'current' : 'stale' }),
      navigation: parseNavigation(body),
    };
  }

  function validate(
    response: HttpResponse,
    check: ReturnType<typeof expectations>,
    drift: DriftIssue[],
    spec: {
      status: number;
      requiredLinkRels: readonly string[];
      forbiddenLinkRels?: readonly string[];
      step: SuiteStep;
      read?: boolean;
      requiresLocation?: true;
      prefix?: string;
      initiatingOccurrenceId?: string;
      observeSchema?: ReturnType<typeof expectations>;
    },
  ): URL | undefined {
    const { prefix = '' } = spec;
    const statusMatches = check(
      `${prefix}res.status`,
      spec.status,
      response.status,
      spec.initiatingOccurrenceId,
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
    if (spec.status >= 400 || [200, 201, 202].includes(spec.status)) {
      check(
        `${prefix}content-type`,
        spec.status >= 400 ? PROBLEM_MEDIA_TYPE : mediaType,
        response.headers
          .get('content-type')
          ?.split(';')[0]
          ?.trim()
          .toLowerCase(),
      );
    }
    if (spec.status >= 400) {
      check(
        `${prefix}problem.status`,
        spec.status,
        field(response.body, 'status'),
      );
      for (const key of ['type', 'title', 'code', 'detail', 'instance'])
        check(
          `${prefix}problem.${key}`,
          true,
          typeof field(response.body, key) === 'string' &&
            Boolean(field(response.body, key)),
        );
    }
    if ([200, 201, 202].includes(spec.status)) {
      for (const rel of spec.requiredLinkRels) {
        const link = response.navigation.link(
          rel,
          rel === 'curies' ? EVIDENCE_CURIE.name : undefined,
        );
        check(
          `${prefix}_links.${rel}.href`,
          true,
          rel === 'curies'
            ? link?.href ===
                (options.execution.curieHrefTemplate ?? EVIDENCE_CURIE.href) &&
                link.templated &&
                Array.isArray(field(field(response.body, '_links'), rel))
            : Boolean(link),
        );
      }
    }
    for (const rel of spec.forbiddenLinkRels ?? [])
      check(
        `${prefix}_links.${rel}.absent`,
        undefined,
        field(field(response.body, '_links'), rel),
      );
    let location: URL | undefined;
    if (spec.requiresLocation || [201, 202].includes(spec.status)) {
      location = observedLocation(response);
      check(`${prefix}Location`, true, location !== undefined);
    }
    const report = response.invalidJson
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
      const observeSchema = options.strictDrift ? check : spec.observeSchema;
      observeSchema?.(`${prefix}schema`, true, report.length === 0);
    }
    return location;
  }

  function locationOf(response: HttpResponse): URL {
    const location = response.headers.get('location');
    if (!location || /[{}\\\s]/.test(location))
      throw new Error('Invalid or missing Location header');
    return webUrl(location, response.url.href);
  }

  function observedLocation(response: HttpResponse): URL | undefined {
    try {
      return locationOf(response);
    } catch {
      return undefined;
    }
  }

  function observedGeneratedId(
    response: HttpResponse,
    location: URL | undefined,
    singletonLocation: SuiteStep['singletonLocation'],
  ): string | undefined {
    const id = field(response.body, 'id');
    const self = response.navigation.link('self');
    if (
      typeof id !== 'string' ||
      !id ||
      id === '.' ||
      id === '..' ||
      !location ||
      /%(?![0-9a-f]{2})/i.test(location.href) ||
      !self ||
      self.templated
    )
      return undefined;

    try {
      const { pathname } = location;
      const matches = singletonLocation
        ? pathname === response.url.pathname
        : id ===
          decodeURIComponent(pathname.slice(pathname.lastIndexOf('/') + 1));
      if (
        matches &&
        webUrl(self.href, response.url.href).href === location.href
      )
        return id;
    } catch {
      // An invalid ID escape or self URL leaves the generated ID unbound.
    }
    return undefined;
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
    for (let attempt = 1; attempt <= pollSpec.maxAttempts; attempt++) {
      if (attempt > 1)
        await delay(pollSpec.intervalMs, undefined, { signal: options.signal });
      response = await send({ ...request, omitAuth: pollSpec.omitAuth }, url, {
        read: true,
        clock: resultCheck?.confirmation.asOf ?? request.asOf,
      });
      if (attempt >= pollSpec.maxAttempts) break;
      if (response.status === 404) continue;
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
          continue;
        }
      }
      break;
    }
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
        request.ref,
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
      initiatingOccurrenceId: request.ref,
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

  function dependenciesPassed(step: SuiteStep) {
    return step.dependencies.every(
      (ref) =>
        succeeded.has(ref) ||
        (!stepOf(ref) &&
          (seedRefs ??= new Set(flow.domainSeeds.map(({ ref }) => ref))).has(
            ref,
          )),
    );
  }

  function address(step: SuiteStep) {
    if (!dependenciesPassed(step)) return;
    try {
      const url = navigate(step);
      if (!options.interactive || allowedAddress(url, step))
        return routeAddress(url, step.contextRef).address.href;
    } catch {
      // A missing or malformed affordance is not runnable.
    }
    return undefined;
  }

  async function run(step: SuiteStep, index: number, failedStep?: string) {
    const started = performance.now();
    const assertions: AssertionResult[] = [];
    const drift: DriftIssue[] = [];
    const check = expectations(assertions);
    const canContinue = () => assertions.every(({ passed }) => passed);
    const skipped = failedStep !== undefined;
    let status: number | undefined;
    let url = `${targetUrl}${step.route.path}`;
    let failureDetails: string | undefined;
    let observed: HttpResponse | undefined;
    let advisoryAssertions: AssertionResult[] | undefined;
    if (!skipped) {
      try {
        const address = navigate(step);
        url = address.href;
        let stoppedAfterInitialResponse = false;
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
            if (!canContinue() || !etag) {
              stoppedAfterInitialResponse = true;
              return first;
            }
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
            const firstLocation = validate(first, check, drift, {
              ...step,
              step,
              status: step.idempotencyInitialStatus ?? step.status,
              prefix: 'initial.',
            });
            if (!canContinue()) {
              stoppedAfterInitialResponse = true;
              return first;
            }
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
                firstLocation?.href,
                observedLocation(replay)?.href,
              );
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
        observed = response;
        url = response.url.href;
        status = response.status;
        if (
          step.stepKind === 'domain_read' &&
          status === 404 &&
          step.status === 200
        )
          failureDetails = `Domain preflight failed: missing fixture ${step.ref} at ${address.pathname}`;
        if (step.expectedAllow) {
          const methods =
            response.headers
              .get('allow')
              ?.split(',')
              .map((value) => value.trim()) ?? [];
          for (const method of step.expectedAllow)
            check(`Allow.${method}`, true, methods.includes(method));
          check(
            `Allow.${step.route.method}`,
            false,
            methods.includes(step.route.method),
          );
        }
        let location: URL | undefined;
        if (!stoppedAfterInitialResponse) {
          if (step.ifMatchFrom && response.ifMatch)
            check(
              'request.If-Match',
              step.staleIfMatch ? 'stale' : 'current',
              response.ifMatch,
            );
          location = validate(response, check, drift, {
            ...step,
            step,
            ...(step.responseSchemaRef &&
              !options.interactive &&
              !options.strictDrift && {
                observeSchema: (path, expected, actual) =>
                  expectations((advisoryAssertions ??= []))(
                    path,
                    expected,
                    actual,
                  ),
              }),
          });
        }
        if (
          (step.stepKind === 'domain_write' ||
            step.stepKind === 'aggregate_read') &&
          step.status < 300
        ) {
          const etag = response.headers.get('etag');
          check('strong aggregate ETag', true, /^"[^"\s]+"$/.test(etag ?? ''));
          if (step.ifMatchFrom)
            check(
              'aggregate version advanced',
              true,
              etag !== responses.get(step.ifMatchFrom)?.headers.get('etag'),
            );
          if (step.status === 204)
            check(
              'empty delete response',
              true,
              response.body === undefined && !response.invalidJson,
            );
        }
        const { generatedId } = step;
        let observedId: string | undefined;
        if (
          generatedId !== undefined &&
          !stoppedAfterInitialResponse &&
          status === step.status
        ) {
          observedId = observedGeneratedId(
            response,
            location,
            step.singletonLocation,
          );
          check(
            'identity matches Location and self',
            true,
            observedId !== undefined,
          );
          if (observedId !== undefined)
            evidenceIds.set(generatedId, observedId);
        }
        for (const [path, expected] of Object.entries(
          bindEvidenceIds(step.assertions, evidenceIds),
        )) {
          // A generated ID slot has no comparable value until this response binds it.
          if (
            generatedId !== undefined &&
            observedId === undefined &&
            step.assertions[path] === generatedId
          )
            continue;
          check(
            `jsonpath.${path}`,
            expected,
            readResponsePath(response.body, path),
          );
        }
        if (canContinue()) {
          responses.set(step.ref, response);
          if (step.stepKind === 'domain_read' && status === 200)
            stubs.recordDomainRead(step, response.body);
          if (response.headers.has('location')) {
            stubs.recordResource(
              step,
              publicPathOf(locationOf(response)),
              response.body,
            );
          }
          capturedByStep.set(step.ref, {
            order: capturedByStep.get(step.ref)?.order ?? captureOrder++,
            values: Object.fromEntries(
              Object.entries(step.captures).map(([name, path]) => [
                name,
                readResponsePath(response.body, path),
              ]),
            ),
          });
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
        if (error instanceof MockTargetError) throw error;
        failureDetails = error instanceof Error ? error.message : String(error);
      }
    }
    const passed = !skipped && !failureDetails && canContinue();
    if (passed) {
      succeeded.add(step.ref);
      for (const next of discoveryDependents.get(step.ref) ?? []) {
        const { navigation } = next;
        if (
          navigation.kind !== 'follow-hal' ||
          !dependenciesPassed(next) ||
          address(next)
        )
          continue;
        // The last dependency to pass need not be the link source. Read
        // the original source's Location when the dependent step is ready.
        const upstream = responses.get(navigation.fromStepRef);
        if (!upstream?.headers.has('location')) continue;
        const source = stepOf(navigation.fromStepRef);
        if (!source) continue;
        const reader = options.discoveryRead?.(source);
        for (const role of new Set([
          next.actingRoleRef,
          ...(reader?.roles ?? []),
        ])) {
          if (options.signal?.aborted) break;
          try {
            const resource = await send(
              {
                ...source,
                contextRef: reader?.contextRef ?? next.contextRef,
                actingRoleRef: role,
                omitAuth: undefined,
              },
              locationOf(upstream),
              { read: true, clock: next.asOf },
            );
            if (resource.status === 200 && !resource.invalidJson) {
              discovered.set(next.ref, resource);
              if (allowedAddress(navigate(next), next)) break;
            }
          } catch (error) {
            if (error instanceof MockTargetError) throw error;
            // Missing or forbidden discovery leaves the downstream step locked.
          }
          discovered.delete(next.ref);
        }
      }
    } else invalidate([step.ref]);
    return {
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
      assertions: advisoryAssertions
        ? assertions.concat(advisoryAssertions)
        : assertions,
      ...(failureDetails && { failureDetails }),
      ...(drift.length && { driftIssues: drift }),
      body: observed?.body,
      captures: capturedByStep.get(step.ref)?.values ?? {},
      navigation: observed?.navigation.listNavigation() ?? [],
    };
  }

  function invalidate(refs: readonly string[]) {
    for (const ref of refs) {
      succeeded.delete(ref);
      responses.delete(ref);
      if (ref !== refs[0]) discovered.delete(ref);
      capturedByStep.delete(ref);
      const identity = stepOf(ref)?.generatedId;
      if (identity) evidenceIds.delete(identity);
    }
  }
  return { address, invalidate, run, variables };
}

export async function executeFlow(
  flow: SuiteFlow,
  options: HttpRunOptions,
  request: APIRequestContext,
  stubs: Awaited<ReturnType<typeof startContractStubs>>,
  evidenceIds: Map<string, string>,
  createIsolatedRequest: () => Promise<APIRequestContext>,
): Promise<StepExecutionResult[]> {
  const { signal } = options;
  const transport: HttpTransport = async (url, { isolated, body, ...init }) => {
    signal?.throwIfAborted();
    const context = isolated ? await createIsolatedRequest() : request;
    let cancelled: Promise<void> | undefined;
    const abort = () => {
      cancelled = context
        .dispose({ reason: 'Acceptance run stopped' })
        .catch(() => undefined);
    };
    signal?.addEventListener('abort', abort, { once: true });
    try {
      signal?.throwIfAborted();
      const response = await context.fetch(url.href, {
        ...init,
        data: body,
        maxRedirects: 0,
      });
      try {
        const headers = new Headers();
        for (const { name, value } of response.headersArray())
          headers.append(name, value);
        return {
          status: response.status(),
          headers,
          text: await response.text(),
        };
      } finally {
        await response.dispose();
      }
    } finally {
      signal?.removeEventListener('abort', abort);
      if (cancelled) await cancelled;
      else if (isolated) await context.dispose();
    }
  };
  const executor = createFlowExecutor(
    flow,
    options,
    transport,
    stubs,
    evidenceIds,
  );
  const steps: StepExecutionResult[] = [];
  let failedStep: string | undefined;
  for (const [index, step] of flow.steps.entries()) {
    signal?.throwIfAborted();
    const {
      body: _body,
      captures: _captures,
      navigation: _navigation,
      ...result
    } = await executor.run(step, index, failedStep);
    steps.push(result);
    if (!result.passed && !result.skipped) failedStep = step.ref;
  }
  return steps;
}
