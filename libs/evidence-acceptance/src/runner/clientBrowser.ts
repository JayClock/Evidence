import { createServer } from 'node:http';
import { env } from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import type {
  Browser,
  Locator,
  Page,
  Request,
  Response,
} from '@playwright/test';
import type {
  AcceptancePlanStep,
  ClientAcceptanceScene,
  ClientObligation,
} from '@evidence/acceptance-compiler';
import {
  equalJsonData,
  escapeJsonPointerSegment,
  isRecord,
} from '@evidence/schema';
import type {
  ClientBinding,
  ClientBindingLocator,
  ClientInteractionBinding,
} from '../clientBinding.js';
import { parseNavigation } from './httpNavigation.js';
import { webUrl } from './webUrl.js';

export type ClientObservation = {
  obligationId: string;
  observation: 'passed' | 'failed' | 'error' | 'missing';
  code: string;
  reason?: string;
  actual?: number | boolean;
  fields?: string[];
  status?: number;
};

type Evidence = Omit<ClientObservation, 'obligationId'>;
type BrowserCase = {
  scene: ClientAcceptanceScene;
  obligations: ClientObligation[];
  step: AcceptancePlanStep;
  headers: Record<string, Record<string, string>>;
};

type BrowserInput = {
  target: string;
  binding: ClientBinding;
  cases: BrowserCase[];
  signal: AbortSignal;
  timeoutMs: number;
};

export class ClientBrowserError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'ClientBrowserError';
  }
}

class BrowserIssue extends ClientBrowserError {
  constructor(readonly evidence: Evidence) {
    super(evidence.code);
  }
}

const error = (code: string, status?: number) =>
  new BrowserIssue({
    observation: 'error',
    code,
    ...(status !== undefined && { status }),
  });
const failed = (code: string) =>
  new BrowserIssue({ observation: 'failed', code });
const missing = (code: string) =>
  new BrowserIssue({ observation: 'missing', code });
const canceled = missing('CLIENT_CANCELED');

function issueEvidence(cause: unknown, code: string): Evidence {
  return cause instanceof BrowserIssue ? cause.evidence : error(code).evidence;
}

function locate(page: Page, binding: ClientBindingLocator): Locator {
  return 'testId' in binding
    ? page.getByTestId(binding.testId)
    : page.getByLabel(binding.label, { exact: true });
}

async function requireUnique(locator: Locator): Promise<number> {
  const count = await locator.count();
  if (count > 1) throw error('CLIENT_LOCATOR_AMBIGUOUS');
  return count;
}

async function requireVisible(
  locator: Locator,
  timeout: number,
  absent: BrowserIssue,
): Promise<void> {
  await requireUnique(locator);
  try {
    await locator.waitFor({ state: 'visible', timeout });
  } catch (cause) {
    await requireUnique(locator);
    if (cause instanceof Error && cause.name === 'TimeoutError') throw absent;
    throw cause;
  }
  await requireUnique(locator);
}

async function verifyPage(
  page: Page,
  role: string,
  binding: ClientBinding['data'],
  timeout: number,
): Promise<void> {
  const ready = locate(page, binding.ready!);
  const identity = locate(page, binding.identity!);
  await requireVisible(ready, timeout, error('CLIENT_PAGE_NOT_READY'));
  const build = binding.build!;
  const [id, version, digest] = await Promise.all([
    ready.getAttribute('data-build-id', { timeout }),
    ready.getAttribute('data-build-version', { timeout }),
    ready.getAttribute('data-build-digest', { timeout }),
  ]);
  if (id !== build.id || version !== build.version || digest !== build.digest)
    throw error('CLIENT_BUILD_MISMATCH');
  await requireVisible(identity, timeout, error('CLIENT_IDENTITY_MISSING'));
  if ((await identity.getAttribute('data-role', { timeout })) !== role)
    throw error('CLIENT_IDENTITY_MISMATCH');
}

function authorizedUrl(href: string, origin: string, base = origin): URL {
  let url: URL;
  try {
    url = webUrl(href, base);
  } catch {
    throw error('CLIENT_INVALID_URL');
  }
  if (url.origin !== origin) throw error('CLIENT_ORIGIN_BLOCKED');
  return url;
}

interface DenyProxy {
  url: string;
  close(): void;
}

async function denyProxy(): Promise<DenyProxy> {
  // Chromium reapplies header overrides on redirects without invoking the route handler.
  // An exact-origin proxy bypass prevents even those redirects from leaving the deployment.
  const server = createServer((_, response) => response.writeHead(403).end());
  server.on('connect', (_, socket) => socket.destroy());
  const listening = Promise.withResolvers<void>();
  server.once('error', listening.reject);
  server.listen(0, '127.0.0.1', listening.resolve);
  await listening.promise;
  server.off('error', listening.reject);
  const address = server.address();
  if (!address || typeof address === 'string')
    throw error('CLIENT_PROXY_UNAVAILABLE');
  return {
    url: `http://127.0.0.1:${address.port}`,
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}

function pathMatches(template: string, path: string): boolean {
  const parts = template.split('/');
  const actual = path.split('/');
  return (
    parts.length === actual.length &&
    parts.every((part, index) =>
      /^\{[^{}]+\}$/.test(part)
        ? Boolean(actual[index])
        : part === actual[index],
    )
  );
}

async function detailTarget(
  response: Response,
  template: string,
  origin: string,
) {
  const href =
    response.headers().location ??
    parseNavigation(await response.json().catch(() => null)).link('self')?.href;
  if (!href) throw failed('CLIENT_DETAIL_LINK_MISSING');
  const url = authorizedUrl(href, origin, response.url());
  if (!pathMatches(template, url.pathname))
    throw failed('CLIENT_DETAIL_LINK_MISMATCH');
  return url.href;
}

function reached<T>(
  promise: Promise<T>,
  timeout: number,
  issue: BrowserIssue,
): Promise<T> {
  const expired = Promise.withResolvers<never>();
  const timer = setTimeout(() => expired.reject(issue), timeout);
  return Promise.race([promise, expired.promise]).finally(() =>
    clearTimeout(timer),
  );
}

function captureRequest(
  request: Request,
  obligation: ClientObligation,
  status: number,
): Evidence {
  const expected = obligation.expected;
  if (
    !isRecord(expected) ||
    !isRecord(expected.fields) ||
    !Array.isArray(expected.forbidden)
  )
    return error('CLIENT_REQUEST_EXPECTATION_INVALID').evidence;
  const expectedFields = expected.fields;
  const declared = new Set([
    ...Object.keys(expectedFields),
    ...expected.forbidden,
  ]);
  const contentType = request
    .headers()
    ['content-type']?.split(';')[0]
    ?.trim()
    .toLowerCase();
  const form = contentType === 'application/x-www-form-urlencoded';
  let body: unknown;
  if (form) {
    const pairs = new URLSearchParams(request.postData() ?? '');
    const values = Object.fromEntries(pairs);
    if (Object.keys(values).length !== pairs.size)
      return {
        observation: 'failed',
        code: 'CLIENT_REQUEST_DUPLICATE_FIELDS',
        status,
      };
    body = values;
  } else {
    try {
      body = request.postDataJSON();
    } catch {
      return {
        observation: 'failed',
        code: 'CLIENT_REQUEST_BODY_INVALID',
        status,
      };
    }
  }
  if (
    (body === null || body === undefined) &&
    !Object.keys(expectedFields).length
  )
    body = {};
  if (!isRecord(body))
    return {
      observation: 'failed',
      code: 'CLIENT_REQUEST_BODY_INVALID',
      status,
    };
  const values = body;
  const keys = Object.keys(values);
  const fields = keys.filter((field) => declared.has(field)).sort();
  if (
    expected.forbidden.some(
      (field) => typeof field === 'string' && Object.hasOwn(values, field),
    )
  )
    return {
      observation: 'failed',
      code: 'CLIENT_REQUEST_FORBIDDEN_FIELD',
      fields,
      status,
    };
  const matches =
    keys.length === Object.keys(expectedFields).length &&
    keys.every(
      (key) =>
        Object.hasOwn(expectedFields, key) &&
        (form
          ? values[key] === String(expectedFields[key])
          : equalJsonData(values[key], expectedFields[key])),
    );
  return {
    observation: matches ? 'passed' : 'failed',
    code: matches ? 'CLIENT_REQUEST_MATCH' : 'CLIENT_REQUEST_FIELDS_MISMATCH',
    fields,
    status,
  };
}

function numericValue(
  text: string,
  interpretation: 'integer' | 'decimal-minor',
): number | undefined {
  const match = (
    interpretation === 'integer'
      ? /^([+-]?)(\d+)$/
      : /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/
  ).exec(text);
  if (!match) return undefined;
  const whole = Number(match[2]);
  const fraction = Number((match[3] ?? '').padEnd(2, '0'));
  const actual =
    (match[1] === '-' ? -1 : 1) *
    (interpretation === 'integer' ? whole : whole * 100 + fraction);
  return Number.isSafeInteger(actual) ? actual : undefined;
}

async function observeValue(
  page: Page,
  binding: ClientInteractionBinding,
  obligation: ClientObligation,
  timeout: number,
): Promise<Evidence> {
  const mapped = binding.observations.find(
    ({ pointer }) => pointer === obligation.target,
  )!;
  const locator = locate(page, mapped.locator!);
  if (
    obligation.observationKind === 'visibility' &&
    obligation.expected === false
  ) {
    const actual =
      (await requireUnique(locator)) === 1 && (await locator.isVisible());
    return compared(!actual, 'CLIENT_VISIBILITY', actual);
  }
  await requireVisible(
    locator,
    timeout,
    failed('CLIENT_OBSERVATION_NOT_VISIBLE'),
  );
  if (obligation.observationKind === 'visibility')
    return compared(true, 'CLIENT_VISIBILITY', true);
  const text = (await locator.innerText({ timeout })).trim();
  const interpretation = mapped.interpretation!;
  const actual =
    interpretation !== 'text'
      ? numericValue(text, interpretation)
      : typeof obligation.expected === 'boolean'
        ? text === 'true'
          ? true
          : text === 'false'
            ? false
            : undefined
        : text;
  return compared(
    actual !== undefined && actual === obligation.expected,
    'CLIENT_VALUE',
    typeof actual === 'number' || typeof actual === 'boolean'
      ? actual
      : undefined,
  );
}

function compared(
  matches: boolean,
  code: string,
  actual?: boolean | number,
): Evidence {
  return {
    observation: matches ? 'passed' : 'failed',
    code: `${code}_${matches ? 'MATCH' : 'MISMATCH'}`,
    ...(actual !== undefined && { actual }),
  };
}

async function provideInput(
  page: Page,
  locator: Locator,
  value: ClientAcceptanceScene['inputs'][number]['value'],
  timeout: number,
): Promise<void> {
  await requireVisible(locator, timeout, failed('CLIENT_INPUT_NOT_VISIBLE'));
  if (await locator.and(page.locator('select')).count()) {
    await locator.selectOption({ value: String(value) }, { timeout });
    return;
  }
  const type = await locator.getAttribute('type', { timeout });
  if (type === 'checkbox' || type === 'radio') {
    if (typeof value !== 'boolean') throw error('CLIENT_INPUT_TYPE_MISMATCH');
    await locator.setChecked(value, { timeout });
    return;
  }
  if (typeof value === 'object') throw error('CLIENT_INPUT_TYPE_MISMATCH');
  await locator.fill(String(value), { timeout });
}

async function runCase(
  browser: Browser,
  input: BrowserInput,
  target: URL,
  item: BrowserCase,
  abort: Promise<never>,
  usedWrites: Set<string>,
): Promise<{ rows: Map<string, Evidence>; stop: boolean }> {
  const { scene, step, obligations, headers } = item;
  const { binding, timeoutMs: timeout, signal } = input;
  const entry = binding.data.bindings.find(
    ({ interactionId, flowId, occurrenceId }) =>
      interactionId === scene.interactionId &&
      flowId === scene.occurrence.flowId &&
      occurrenceId === scene.occurrence.occurrenceId,
  )!;
  const rows = new Map<string, Evidence>();
  const pages = new Map<string, Page>();
  const keyedObligations = new Map(
    obligations.map((obligation) => [
      obligation.clientObligationId,
      obligation,
    ]),
  );
  const requestObligations = obligations.filter(
    ({ observationKind }) => observationKind === 'request',
  );
  const pendingNegatives = new Set<string>();
  const requestStarted = Promise.withResolvers<Request>();
  const tracksDetail = scene.actions.some(({ kind }) => kind === 'read');
  const reads = new Map<string, Response>();
  const detailRequests = new WeakSet<Request>();
  const detailObserved = Promise.withResolvers<Response>();
  const networkRejected = Promise.withResolvers<never>();
  void networkRejected.promise.catch(() => undefined);
  let networkIssue: BrowserIssue | undefined;
  let positiveControl = false;
  let permitted = false;
  let dispatched: Request | undefined;
  let actionResponse: Response | null = null;
  let responseStarted = false;
  let expectedDetail: string | undefined;
  let stop = false;
  let closing = false;
  let verified = false;
  let active: readonly ClientObligation[] = [];
  const method = step.route.method;
  const write = method !== 'GET';
  const writeKey = JSON.stringify([
    scene.occurrence.flowId,
    scene.occurrence.occurrenceId,
  ]);
  const bounded = <T>(promise: Promise<T>) =>
    Promise.race([promise, abort, networkRejected.promise]);

  function rejectNetwork(issue: BrowserIssue) {
    if (networkIssue || closing) return;
    networkIssue = issue;
    networkRejected.reject(issue);
  }

  try {
    if (
      step.navigation.kind !== 'entry' ||
      /[{}]/.test(step.navigation.path) ||
      scene.actions.some(({ kind }) => kind === 'wait')
    )
      throw missing('CLIENT_SCENE_UNSUPPORTED');
    const operation = authorizedUrl(step.navigation.path, target.origin);
    if (!pathMatches(step.route.path, operation.pathname))
      throw error('CLIENT_OPERATION_MISMATCH');

    for (const role of new Set([
      step.actingRoleRef,
      ...obligations.map(({ observer }) => observer),
    ])) {
      const context = await bounded(
        browser.newContext({ serviceWorkers: 'block', acceptDownloads: false }),
      );
      const page = await bounded(context.newPage());
      pages.set(role, page);
      const auth = Object.fromEntries(
        Object.entries(headers[role]).map(([key, value]) => [
          key.toLowerCase(),
          value,
        ]),
      );
      await bounded(
        context.routeWebSocket(/.*/, (socket) => {
          rejectNetwork(error('CLIENT_WEBSOCKET_BLOCKED'));
          void socket.close().catch(() => undefined);
        }),
      );
      await bounded(
        context.route('**/*', async (route) => {
          try {
            const request = route.request();
            const url = authorizedUrl(request.url(), target.origin);
            if (signal.aborted || networkIssue || closing) {
              await route.abort();
              return;
            }
            const requestMethod = request.method();
            const safe = requestMethod === 'GET' || requestMethod === 'HEAD';
            const matches =
              role === step.actingRoleRef &&
              requestMethod === method &&
              url.href === operation.href &&
              request.frame() === page.mainFrame();
            if (
              !safe &&
              (!matches || !permitted || dispatched || usedWrites.has(writeKey))
            ) {
              rejectNetwork(
                error(
                  dispatched && matches
                    ? 'CLIENT_DUPLICATE_WRITE_BLOCKED'
                    : 'CLIENT_WRITE_BLOCKED',
                ),
              );
              await route.abort();
              return;
            }
            if (matches && permitted && !dispatched) {
              dispatched = request;
              if (write) usedWrites.add(writeKey);
              requestStarted.resolve(request);
            } else if (
              tracksDetail &&
              responseStarted &&
              role === step.actingRoleRef &&
              requestMethod === 'GET' &&
              !request.redirectedFrom() &&
              pathMatches(step.route.itemPath, url.pathname) &&
              request.frame() === page.mainFrame()
            ) {
              detailRequests.add(request);
            }
            await route.continue({
              headers: { ...request.headers(), ...auth },
            });
          } catch (cause) {
            rejectNetwork(
              cause instanceof BrowserIssue
                ? cause
                : error('CLIENT_NETWORK_INTERCEPTION_ERROR'),
            );
            await route.abort().catch(() => undefined);
          }
        }),
      );
      context.on('request', (request) => {
        if (request.redirectedFrom()) {
          try {
            authorizedUrl(request.url(), target.origin);
          } catch (cause) {
            rejectNetwork(cause as BrowserIssue);
          }
        }
      });
      if (role === step.actingRoleRef) {
        if (tracksDetail) {
          page.on('response', (response) => {
            const request = response.request();
            if (request === dispatched) responseStarted = true;
            if (!detailRequests.has(request)) return;
            if (response.url() === expectedDetail)
              detailObserved.resolve(response);
            else if (!expectedDetail && !reads.has(response.url()))
              reads.set(response.url(), response);
          });
        }
        if (write) {
          const session = await bounded(context.newCDPSession(page));
          session.on('Fetch.requestPaused', (event) => {
            const status = event.responseStatusCode;
            const redirect =
              event.request.method === method &&
              event.request.url === operation.href &&
              status !== undefined &&
              status >= 300 &&
              status < 400;
            if (redirect)
              rejectNetwork(error('CLIENT_WRITE_REDIRECT_BLOCKED', status));
            const pending = redirect
              ? session.send('Fetch.failRequest', {
                  requestId: event.requestId,
                  errorReason: 'BlockedByClient',
                })
              : session.send('Fetch.continueRequest', {
                  requestId: event.requestId,
                });
            void pending.catch(() =>
              rejectNetwork(error('CLIENT_NETWORK_INTERCEPTION_ERROR')),
            );
          });
          await bounded(
            session.send('Fetch.enable', {
              patterns: [
                { urlPattern: operation.href, requestStage: 'Response' },
              ],
            }),
          );
        }
      }
      const response = await bounded(
        page.goto(target.href, { waitUntil: 'domcontentloaded', timeout }),
      );
      if (!response?.ok())
        throw error('CLIENT_NAVIGATION_FAILED', response?.status());
      authorizedUrl(page.url(), target.origin);
      await bounded(verifyPage(page, role, binding.data, timeout));
    }

    verified = true;
    const actor = pages.get(step.actingRoleRef)!;
    const action = locate(actor, entry.action!);
    for (const instruction of scene.actions) {
      active = [];
      if (signal.aborted) throw canceled;
      if (networkIssue) throw networkIssue;
      switch (instruction.kind) {
        case 'provide': {
          const businessInput = scene.inputs.find(
            ({ fieldRef }) => fieldRef === instruction.fieldRef,
          )!;
          if (businessInput.source === 'context') break;
          active = requestObligations;
          const pointer = `/${escapeJsonPointerSegment(instruction.fieldRef)}`;
          const mapped = entry.inputs.find(
            (candidate) => candidate.pointer === pointer,
          )!;
          await bounded(
            provideInput(
              actor,
              locate(actor, mapped.locator!),
              businessInput.value,
              timeout,
            ),
          );
          break;
        }
        case 'invoke': {
          active = requestObligations;
          await bounded(
            verifyPage(actor, step.actingRoleRef, binding.data, timeout),
          );
          await bounded(
            requireVisible(
              action,
              timeout,
              failed('CLIENT_ACTION_NOT_VISIBLE'),
            ),
          );
          try {
            await bounded(action.click({ trial: true, timeout }));
          } catch (cause) {
            await bounded(requireUnique(action));
            if (cause instanceof Error && cause.name === 'TimeoutError')
              throw failed('CLIENT_ACTION_UNAVAILABLE');
            throw cause;
          }
          positiveControl = true;
          permitted = true;
          await bounded(action.click({ timeout, noWaitAfter: true }));
          const request = await reached(
            bounded(requestStarted.promise),
            timeout,
            failed('CLIENT_ACTION_REQUEST_MISSING'),
          );
          actionResponse = await reached(
            bounded(request.response()),
            timeout,
            error('CLIENT_ACTION_RESPONSE_TIMEOUT'),
          );
          if (!actionResponse) throw error('CLIENT_ACTION_RESPONSE_LOST');
          for (const obligation of requestObligations) {
            const status = actionResponse.status();
            const evidence = captureRequest(request, obligation, status);
            rows.set(
              obligation.clientObligationId,
              status >= 500
                ? {
                    ...evidence,
                    observation: 'error',
                    code: 'CLIENT_ACTION_SERVICE_ERROR',
                  }
                : status !== step.status && evidence.observation === 'passed'
                  ? {
                      ...evidence,
                      observation: 'failed',
                      code: 'CLIENT_ACTION_STATUS_MISMATCH',
                    }
                  : evidence,
            );
          }
          const status = actionResponse.status();
          if (status >= 500) throw error('CLIENT_ACTION_SERVICE_ERROR', status);
          if (status !== step.status)
            throw new BrowserIssue({
              observation: 'failed',
              code: 'CLIENT_ACTION_STATUS_MISMATCH',
              status,
            });
          break;
        }
        case 'read': {
          active = obligations.filter(
            ({ factRef, observationKind }) =>
              factRef === instruction.factRef && observationKind !== 'request',
          );
          if (!actionResponse) throw error('CLIENT_ACTION_RESPONSE_LOST');
          expectedDetail ??= await reached(
            bounded(
              detailTarget(actionResponse, step.route.itemPath, target.origin),
            ),
            timeout,
            error('CLIENT_DETAIL_LINK_TIMEOUT'),
          );
          const response =
            reads.get(expectedDetail) ??
            (await reached(
              bounded(detailObserved.promise),
              timeout,
              failed('CLIENT_DETAIL_READ_MISSING'),
            ));
          if (response.status() >= 500)
            throw error('CLIENT_DETAIL_SERVICE_ERROR', response.status());
          if (!response.ok())
            throw new BrowserIssue({
              observation: 'failed',
              code: 'CLIENT_DETAIL_STATUS_MISMATCH',
              status: response.status(),
            });
          const bodyIssue = await reached(
            bounded(response.finished()),
            timeout,
            error('CLIENT_DETAIL_RESPONSE_TIMEOUT'),
          );
          if (bodyIssue) throw error('CLIENT_DETAIL_RESPONSE_LOST');
          break;
        }
        case 'observe': {
          const obligation = keyedObligations.get(
            instruction.clientObligationRef,
          );
          if (!obligation || obligation.observationKind === 'request') break;
          active = [obligation];
          const {
            observer,
            clientObligationId: id,
            observationKind,
            timing,
          } = obligation;
          const page = pages.get(observer)!;
          await bounded(verifyPage(page, observer, binding.data, timeout));
          if (
            observationKind === 'availability' ||
            observationKind === 'absence'
          ) {
            const locator = locate(page, entry.action!);
            const expected =
              observationKind === 'availability' &&
              obligation.expected === true;
            const sample = async () =>
              (await requireUnique(locator)) === 1 &&
              (await locator.isVisible()) &&
              (observationKind === 'absence' ||
                (await locator.isEnabled({ timeout })));
            let actual = await bounded(sample());
            if (actual && !expected && timing === 'after-action') {
              const deadline = performance.now() + timeout;
              while (actual && performance.now() < deadline) {
                await bounded(
                  delay(
                    Math.min(25, Math.max(0, deadline - performance.now())),
                  ),
                );
                actual = await bounded(sample());
              }
            }
            if (actual && expected) positiveControl = true;
            if (!actual && !expected) pendingNegatives.add(id);
            rows.set(
              id,
              compared(actual === expected, 'CLIENT_AVAILABILITY', actual),
            );
          } else {
            try {
              rows.set(
                id,
                await bounded(observeValue(page, entry, obligation, timeout)),
              );
            } catch (cause) {
              if (networkIssue || signal.aborted) throw cause;
              rows.set(id, issueEvidence(cause, 'CLIENT_OBSERVATION_ERROR'));
            }
          }
          break;
        }
        case 'wait':
          throw missing('CLIENT_SCENE_UNSUPPORTED');
      }
    }
    active = [];
    if (networkIssue) throw networkIssue;
  } catch (cause) {
    const evidence =
      networkIssue?.evidence ??
      (dispatched && write && !actionResponse
        ? error('CLIENT_WRITE_OUTCOME_UNKNOWN').evidence
        : issueEvidence(
            signal.aborted ? canceled : cause,
            'CLIENT_EXECUTION_ERROR',
          ));
    stop =
      Boolean(networkIssue) ||
      (write &&
        Boolean(dispatched) &&
        (!actionResponse || evidence.observation === 'error'));
    if (!verified && evidence.observation === 'error')
      throw new BrowserIssue(evidence);
    if (networkIssue && dispatched) {
      for (const { clientObligationId: id } of requestObligations) {
        const observed = rows.get(id);
        rows.set(id, { ...observed, ...evidence });
      }
    }
    for (const { clientObligationId: id } of active)
      if (!rows.has(id)) rows.set(id, evidence);
    if (
      evidence.observation === 'error' &&
      !active.length &&
      !(networkIssue && dispatched)
    )
      throw new BrowserIssue(evidence);
    const unexecuted = signal.aborted
      ? canceled
      : missing('CLIENT_OBSERVATION_NOT_EXECUTED');
    for (const { clientObligationId: id } of obligations)
      if (!rows.has(id)) rows.set(id, unexecuted.evidence);
  } finally {
    closing = true;
    permitted = false;
    await Promise.all(
      [...pages.values()].map((page) =>
        page
          .context()
          .close()
          .catch(() => undefined),
      ),
    );
  }
  if (!positiveControl) {
    for (const id of pendingNegatives)
      rows.set(id, missing('CLIENT_POSITIVE_CONTROL_MISSING').evidence);
  }
  return { rows, stop };
}

export async function runClientBrowser(
  input: BrowserInput,
): Promise<ClientObservation[]> {
  const observations: ClientObservation[] = [];
  const { signal, timeoutMs } = input;
  const interrupted = Promise.withResolvers<never>();
  void interrupted.promise.catch(() => undefined);
  const interrupt = () => interrupted.reject(canceled);
  const append = (remaining: BrowserCase[], evidence: Evidence) => {
    for (const { obligations } of remaining)
      for (const { clientObligationId: obligationId } of obligations)
        observations.push({ obligationId, ...evidence });
  };
  if (signal.aborted || !input.cases.length) {
    append(input.cases, canceled.evidence);
    return observations;
  }

  signal.addEventListener('abort', interrupt, { once: true });
  let browser: Browser | undefined;
  let launching: Promise<Browser> | undefined;
  let proxy: DenyProxy | undefined;
  let index = 0;
  let fallback = 'CLIENT_BROWSER_UNAVAILABLE';
  try {
    fallback = 'CLIENT_INVALID_TARGET';
    const target = webUrl(input.target);
    if (!/^(?:[\da-z._-]+|\[[\da-f:.]+\])$/i.test(target.hostname))
      throw error('CLIENT_INVALID_TARGET');
    fallback = 'CLIENT_BROWSER_UNAVAILABLE';
    const { chromium } = await Promise.race([
      import('@playwright/test'),
      interrupted.promise,
    ]);
    proxy = await denyProxy();
    if (signal.aborted) throw canceled;
    launching = chromium.launch({
      headless: true,
      executablePath: env.EVIDENCE_CHROMIUM_EXECUTABLE || undefined,
      timeout: timeoutMs,
      args: [
        `--proxy-server=${proxy.url}`,
        `--proxy-bypass-list=<-loopback>;${target.protocol}//${target.hostname}:${target.port || (target.protocol === 'https:' ? '443' : '80')}`,
        '--disable-quic',
        '--dns-prefetch-disable',
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
      ],
    });
    browser = await Promise.race([launching, interrupted.promise]);
    fallback = 'CLIENT_EXECUTION_ERROR';
    const usedWrites = new Set<string>();
    for (; index < input.cases.length; index++) {
      if (signal.aborted) throw canceled;
      const item = input.cases[index];
      const { rows, stop } = await runCase(
        browser,
        input,
        target,
        item,
        interrupted.promise,
        usedWrites,
      );
      for (const { clientObligationId: obligationId } of item.obligations)
        observations.push({
          obligationId,
          ...(rows.get(obligationId) ??
            missing('CLIENT_OBSERVATION_NOT_EXECUTED').evidence),
        });
      if (stop) {
        append(
          input.cases.slice(index + 1),
          (signal.aborted ? canceled : missing('CLIENT_RUN_STOPPED')).evidence,
        );
        break;
      }
    }
  } catch (cause) {
    if (!signal.aborted)
      throw new ClientBrowserError(issueEvidence(cause, fallback).code);
    append(input.cases.slice(index), canceled.evidence);
  } finally {
    signal.removeEventListener('abort', interrupt);
    if (browser) await browser.close().catch(() => undefined);
    else if (launching)
      void launching.then((started) => started.close()).catch(() => undefined);
    proxy?.close();
  }
  return observations;
}
