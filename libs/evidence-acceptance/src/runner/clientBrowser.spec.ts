import { existsSync } from 'node:fs';
import { createServer, type RequestListener } from 'node:http';
import { env } from 'node:process';
import { chromium } from '@playwright/test';
import { expect, it } from 'vitest';
import type {
  AcceptancePlanStep,
  ClientAcceptanceScene,
  ClientObligation,
} from '@evidence/acceptance-compiler';
import type { ClientBinding } from '../clientBinding.js';
import { runClientBrowser } from './clientBrowser.js';

const digest = `sha256:${'a'.repeat(64)}`;
const occurrence = { flowId: 'accounting', occurrenceId: 'post-entry' };
const build = { id: 'ledger-ui', version: '1.2.3', digest };
const inputs = { amount: 12 };
const action = 'post-entry';
const operation = '/ledger-entries';
const detail = `${operation}/entry-1`;
const role = 'writer';
const viewer = 'reviewer';
const unsafeText = 'arbitrary-private-text-238';

function obligation(
  id: string,
  data: Pick<
    ClientObligation,
    'observer' | 'observationKind' | 'timing' | 'expected'
  > &
    Partial<Pick<ClientObligation, 'target' | 'factRef'>>,
): ClientObligation {
  return {
    clientObligationId: id,
    interactionId: action,
    occurrence,
    observationRef: id,
    factRef: action,
    sourceObligationRefs: [],
    evidence: 'real-client',
    sources: [{ kind: 'story', ref: 'post-entry' }],
    ...data,
  };
}

const obligations = [
  obligation('can-enter', {
    observer: role,
    observationKind: 'availability',
    timing: 'entry',
    expected: true,
  }),
  obligation('viewer-cannot-enter', {
    observer: viewer,
    observationKind: 'availability',
    timing: 'entry',
    expected: false,
  }),
  obligation('submitted-fields', {
    observer: role,
    observationKind: 'request',
    timing: 'after-action',
    expected: { fields: inputs, forbidden: ['total'] },
  }),
  obligation('rendered-total', {
    observer: role,
    observationKind: 'value',
    timing: 'after-action',
    target: '/total',
    factRef: 'posted.total',
    expected: 24,
  }),
  obligation('cannot-repeat', {
    observer: role,
    observationKind: 'availability',
    timing: 'after-action',
    expected: false,
  }),
];

const observe = (clientObligationRef: string) => ({
  kind: 'observe' as const,
  clientObligationRef,
});
const scene: ClientAcceptanceScene = {
  sceneId: 'post-entry',
  interactionId: action,
  occurrence,
  roleRefs: [role, viewer],
  prerequisites: [],
  inputs: [{ fieldRef: 'amount', value: inputs.amount, source: 'user' }],
  actions: [
    observe('can-enter'),
    observe('viewer-cannot-enter'),
    { kind: 'provide', fieldRef: 'amount' },
    { kind: 'invoke', actionRef: action },
    { kind: 'read', factRef: 'posted.total' },
    observe('submitted-fields'),
    observe('rendered-total'),
    observe('cannot-repeat'),
  ],
  clientObligationRefs: obligations.map(
    ({ clientObligationId }) => clientObligationId,
  ),
  terminationConditions: ['posted'],
  sources: [],
};

const step: AcceptancePlanStep = {
  occurrenceId: occurrence.occurrenceId,
  provenance: {
    kind: 'story',
    storyId: occurrence.flowId,
    stepRef: occurrence.occurrenceId,
  },
  contextRef: 'ledger',
  navigation: { kind: 'entry', path: operation },
  dependencies: [],
  route: {
    id: 'post-ledger-entry',
    operationId: 'postLedgerEntry',
    method: 'POST',
    path: operation,
    itemPath: `${operation}/{id}`,
    parameterEntityRefs: {},
  },
  asOf: '2026-12-21T00:00:00Z',
  actingRoleRef: role,
  status: 201,
  requiredLinkRels: [],
  inputs,
  assertions: { total: 24 },
  parameters: {},
  captures: {},
};

const binding: ClientBinding = {
  kind: 'ClientBinding',
  source: {
    kind: 'workspace',
    modelId: 'ledger',
    modelDigest: digest,
    policyDigest: digest,
  },
  data: {
    build,
    platform: 'web',
    ready: { testId: 'loaded' },
    identity: { testId: 'identity' },
    specificationDigest: digest,
    bindings: [
      {
        ...occurrence,
        interactionId: action,
        implementationTaskRef: 'implement-ledger-ui',
        clientObligationIds: scene.clientObligationRefs,
        action: { testId: 'post' },
        inputs: [{ pointer: '/amount', locator: { label: 'Amount' } }],
        observations: [
          {
            pointer: '/total',
            locator: { testId: 'total' },
            interpretation: 'integer',
          },
        ],
      },
    ],
  },
};

const headers = {
  [role]: { 'x-evidence-role': role, 'x-evidence-actor': 'test-writer' },
  [viewer]: { 'x-evidence-role': viewer, 'x-evidence-actor': 'test-reviewer' },
};

async function listen(handler: RequestListener) {
  const server = createServer(handler);
  const listening = Promise.withResolvers<void>();
  server.once('error', listening.reject);
  server.listen(0, '127.0.0.1', listening.resolve);
  await listening.promise;
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('Test server has no Internet socket');
  return {
    url: `http://127.0.0.1:${address.port}`,
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}

interface FixtureOptions {
  markup?: 'duplicate-action' | 'absent-action' | 'wrong-role' | 'wrong-build';
  submit?:
    | 'forbidden-field'
    | 'second-post'
    | 'write-redirect'
    | 'wrong-method';
  amount?: number | string;
  wrongDetail?: boolean;
  redirectedOrigin?: string;
  onWrite?: () => void;
}

function fixture(options: FixtureOptions = {}) {
  const visits: Array<{
    method: string | undefined;
    url: string | undefined;
    role: string | undefined;
    actor: string | undefined;
    cookie: string | undefined;
  }> = [];
  const writes: unknown[] = [];
  const handler: RequestListener = async (req, res) => {
    const currentRole = String(req.headers['x-evidence-role']);
    visits.push({
      method: req.method,
      url: req.url,
      role: currentRole,
      actor: String(req.headers['x-evidence-actor']),
      cookie: req.headers.cookie,
    });
    if (req.url === '/' && req.method === 'GET') {
      if (options.redirectedOrigin) {
        res.writeHead(302, { location: options.redirectedOrigin }).end();
        return;
      }
      const button = '<button data-testid="post">Post entry</button>';
      const form =
        currentRole === role && options.markup !== 'absent-action'
          ? `<form><label>Amount <input name="amount" type="number"></label>${button}${options.markup === 'duplicate-action' ? button : ''}</form>`
          : '';
      const extra =
        options.submit === 'forbidden-field'
          ? `, total: 999, [${JSON.stringify(unsafeText)}]: 'redacted'`
          : '';
      const requestMethod = options.submit === 'wrong-method' ? 'PUT' : 'POST';
      const detailExpression = options.wrongDetail
        ? JSON.stringify(`${operation}/different-entry`)
        : 'posted._links.self.href';
      res.writeHead(200, {
        'content-type': 'text/html',
        'set-cookie': `session=${currentRole}; Path=/`,
      }).end(`
        <main data-testid="loaded" data-build-id="${build.id}" data-build-version="${options.markup === 'wrong-build' ? 'old' : build.version}" data-build-digest="${build.digest}">
          <output data-testid="identity" data-role="${options.markup === 'wrong-role' ? 'wrong' : currentRole}">Active session</output>
          ${form}<output data-testid="total" hidden></output>
        </main>
        <script>
          const form = document.querySelector('form');
          form?.addEventListener('submit', async (event) => {
            event.preventDefault();
            const send = () => fetch(${JSON.stringify(operation)}, {
              method: ${JSON.stringify(requestMethod)}, headers: {'content-type':'application/json'},
              body: JSON.stringify({ amount: Number(form.amount.value) ${extra} }),
            });
            const response = await send();
            ${options.submit === 'second-post' ? 'void send().catch(() => {});' : ''}
            if (!response.ok) return;
            const posted = await response.json();
            const result = await (await fetch(${detailExpression})).json();
            const total = document.querySelector('[data-testid=total]');
            total.textContent = result.amount;
            total.hidden = false;
            form.remove();
          });
        </script>
      `);
      return;
    }
    if (req.url === operation && req.method === 'POST') {
      req.setEncoding('utf8');
      let raw = '';
      for await (const chunk of req) raw += String(chunk);
      const body: Record<string, unknown> = JSON.parse(raw);
      writes.push(body);
      options.onWrite?.();
      if (options.onWrite) return;
      if (options.submit === 'write-redirect') {
        res.writeHead(307, { location: operation }).end();
        return;
      }
      res
        .writeHead(Object.hasOwn(body, 'total') ? 422 : 201, {
          'content-type': 'application/json',
          location: detail,
        })
        .end(JSON.stringify({ _links: { self: { href: detail } } }));
      return;
    }
    if (
      (req.url === detail || req.url === `${operation}/different-entry`) &&
      req.method === 'GET'
    ) {
      res
        .writeHead(200, { 'content-type': 'application/json' })
        .end(JSON.stringify({ amount: options.amount ?? 24 }));
      return;
    }
    res.writeHead(404).end();
  };
  return { visits, writes, handler };
}

const chromeAvailable = existsSync(
  env.EVIDENCE_CHROMIUM_EXECUTABLE || chromium.executablePath(),
);
const browserTest = it.runIf(chromeAvailable);
function run(
  target: string,
  signal: AbortSignal = new AbortController().signal,
) {
  return runClientBrowser({
    target,
    binding,
    cases: [{ scene, obligations, step, headers }],
    signal,
    timeoutMs: 2500,
  });
}

it('preserves every selected obligation when canceled before launch', async () => {
  const result = await run('ignored', AbortSignal.abort(unsafeText));
  expect(result).toEqual(
    obligations.map(({ clientObligationId: obligationId }) => ({
      obligationId,
      observation: 'missing',
      code: 'CLIENT_CANCELED',
    })),
  );
});

browserTest(
  'verifies isolated roles, one exact submitted request, and its real detail read',
  async () => {
    const { handler, visits, writes } = fixture();
    const server = await listen(handler);
    try {
      const result = await run(server.url);
      expect(result).toEqual([
        {
          obligationId: 'can-enter',
          observation: 'passed',
          code: 'CLIENT_AVAILABILITY_MATCH',
          actual: true,
        },
        {
          obligationId: 'viewer-cannot-enter',
          observation: 'passed',
          code: 'CLIENT_AVAILABILITY_MATCH',
          actual: false,
        },
        {
          obligationId: 'submitted-fields',
          observation: 'passed',
          code: 'CLIENT_REQUEST_MATCH',
          fields: ['amount'],
          status: 201,
        },
        {
          obligationId: 'rendered-total',
          observation: 'passed',
          code: 'CLIENT_VALUE_MATCH',
          actual: 24,
        },
        {
          obligationId: 'cannot-repeat',
          observation: 'passed',
          code: 'CLIENT_AVAILABILITY_MATCH',
          actual: false,
        },
      ]);
      expect(writes).toEqual([inputs]);
      expect(visits.filter(({ url }) => url === '/')).toMatchObject([
        { role, actor: 'test-writer', cookie: undefined },
        { role: viewer, actor: 'test-reviewer', cookie: undefined },
      ]);
      expect(visits.filter(({ url }) => url === detail)).toMatchObject([
        { role, method: 'GET', cookie: 'session=writer' },
      ]);
    } finally {
      server.close();
    }
  },
);

browserTest.each([23, unsafeText])(
  'reports an incorrect visible value without leaking text (%s)',
  async (amount) => {
    const server = await listen(fixture({ amount }).handler);
    try {
      const result = await run(server.url);
      expect(
        result.find(({ obligationId }) => obligationId === 'rendered-total'),
      ).toEqual({
        obligationId: 'rendered-total',
        observation: 'failed',
        code: 'CLIENT_VALUE_MISMATCH',
        ...(typeof amount === 'number' && { actual: amount }),
      });
      expect(JSON.stringify(result)).not.toContain(unsafeText);
    } finally {
      server.close();
    }
  },
);

browserTest(
  'retains rejected request evidence and leaves unreachable detail obligations missing',
  async () => {
    const { handler, visits, writes } = fixture({ submit: 'forbidden-field' });
    const server = await listen(handler);
    try {
      const result = await run(server.url);
      expect(result).toContainEqual({
        obligationId: 'submitted-fields',
        observation: 'failed',
        code: 'CLIENT_REQUEST_FORBIDDEN_FIELD',
        fields: ['amount', 'total'],
        status: 422,
      });
      expect(result).toContainEqual({
        obligationId: 'rendered-total',
        observation: 'missing',
        code: 'CLIENT_OBSERVATION_NOT_EXECUTED',
      });
      expect(JSON.stringify(result)).not.toContain(unsafeText);
      expect(visits.some(({ url }) => url === detail)).toBe(false);
      expect(writes).toHaveLength(1);
    } finally {
      server.close();
    }
  },
);

browserTest.each([
  ['absent-action', 'failed', 'CLIENT_AVAILABILITY_MISMATCH'],
  ['duplicate-action', 'error', 'CLIENT_LOCATOR_AMBIGUOUS'],
] as const)(
  'does not submit when the action is %s',
  async (markup, observation, code) => {
    const { handler, writes } = fixture({ markup });
    const server = await listen(handler);
    try {
      const result = await run(server.url);
      expect(
        result.find(({ obligationId }) => obligationId === 'can-enter'),
      ).toMatchObject({ observation, code });
      expect(
        result.find(
          ({ obligationId }) => obligationId === 'viewer-cannot-enter',
        )?.observation,
      ).toBe('missing');
      expect(writes).toEqual([]);
    } finally {
      server.close();
    }
  },
);

browserTest.each([
  ['wrong-role', 'CLIENT_IDENTITY_MISMATCH'],
  ['wrong-build', 'CLIENT_BUILD_MISMATCH'],
] as const)(
  'fails with zero evidence when startup shows %s',
  async (markup, code) => {
    const { handler, writes } = fixture({ markup });
    const server = await listen(handler);
    try {
      await expect(run(server.url)).rejects.toThrow(code);
      expect(writes).toEqual([]);
    } finally {
      server.close();
    }
  },
);

browserTest.each([
  ['second-post', 1, 'CLIENT_DUPLICATE_WRITE_BLOCKED'],
  ['write-redirect', 1, 'CLIENT_WRITE_REDIRECT_BLOCKED'],
  ['wrong-method', 0, 'CLIENT_WRITE_BLOCKED'],
] as const)(
  'enforces one authorized write against %s',
  async (submit, count, code) => {
    const { handler, writes } = fixture({ submit });
    const server = await listen(handler);
    try {
      const result = await run(server.url);
      expect(
        result.find(({ obligationId }) => obligationId === 'submitted-fields'),
      ).toMatchObject({ observation: 'error', code });
      expect(writes).toHaveLength(count);
    } finally {
      server.close();
    }
  },
);

browserTest(
  'rejects a detail read for a different resource even when it displays the expected value',
  async () => {
    const { handler, visits, writes } = fixture({ wrongDetail: true });
    const server = await listen(handler);
    try {
      const result = await run(server.url);
      expect(result).toContainEqual({
        obligationId: 'rendered-total',
        observation: 'failed',
        code: 'CLIENT_DETAIL_READ_MISSING',
      });
      expect(
        visits.filter(({ url }) => url === `${operation}/different-entry`),
      ).toHaveLength(1);
      expect(visits.some(({ url }) => url === detail)).toBe(false);
      expect(writes).toEqual([inputs]);
    } finally {
      server.close();
    }
  },
);

browserTest(
  'blocks a navigation redirect before credentials can reach another origin',
  async () => {
    const external = fixture();
    const destination = await listen(external.handler);
    const server = await listen(
      fixture({ redirectedOrigin: destination.url }).handler,
    );
    try {
      await expect(run(server.url)).rejects.toThrow('CLIENT_ORIGIN_BLOCKED');
      expect(external.visits).toEqual([]);
    } finally {
      server.close();
      destination.close();
    }
  },
);

browserTest(
  'cancels an in-flight write without retrying or marking later observations executed',
  async () => {
    const controller = new AbortController();
    const { handler, writes } = fixture({
      onWrite: () => controller.abort(unsafeText),
    });
    const server = await listen(handler);
    try {
      const result = await run(server.url, controller.signal);
      expect(result).toContainEqual({
        obligationId: 'submitted-fields',
        observation: 'error',
        code: 'CLIENT_WRITE_OUTCOME_UNKNOWN',
      });
      expect(result).toContainEqual({
        obligationId: 'rendered-total',
        observation: 'missing',
        code: 'CLIENT_CANCELED',
      });
      expect(JSON.stringify(result)).not.toContain(unsafeText);
      expect(writes).toEqual([inputs]);
    } finally {
      server.close();
    }
  },
);
