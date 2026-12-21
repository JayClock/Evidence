import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import type { AcceptancePlan } from '@evidence/acceptance-compiler';
import {
  prepareAcceptancePlan,
  type AcceptancePlanRunOptions,
} from '../../src/runner/index.js';
import { consumeSuitePlan } from '../../src/suite/schema.js';
import { sliceFlow } from '../../src/runner/flowIsolation.js';
import { loadStubFixture } from './loadStubFixture.js';
import { startContractStubs } from '../../src/runner/stubs/stubServer.js';

/** Expose one flow's isolated domain runtime as a loopback deployment. */
export async function runScopedStubFixture(
  options: Omit<
    AcceptancePlanRunOptions,
    'current' | 'targetUrl' | 'scope' | 'stubMap' | 'filter'
  > & { workspaceRoot: string },
  plan: AcceptancePlan,
  flowId: string,
  contextIds: string[],
) {
  const { suite } = consumeSuitePlan(plan);
  const flow = suite.flows.find(({ id }) => id === flowId);
  if (!flow) throw new Error(`Missing fixture flow '${flowId}'`);
  const scope = flow.steps.at(-1)!.contextRef;
  const contracts = await loadStubFixture(
    options.workspaceRoot,
    contextIds,
    suite.modelId,
  );
  const stubs = await startContractStubs(contracts, flow);
  const writes = sliceFlow(flow, (step) => step.contextRef === scope)
    .steps.filter(({ route }) => route.method !== 'GET')
    .map((step) => ({
      step,
      segments: step.route.path.split('/'),
    }));
  let cursor = 0;
  const proxy = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const [, context = '', ...segments] = url.pathname.split('/');
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers))
        if (value !== undefined && key !== 'host' && key !== 'connection')
          headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      if (
        suite.execution.auth.scheme === 'bearer' &&
        headers.get('authorization')?.startsWith('Bearer fixture-')
      ) {
        headers.set('x-evidence-actor', 'fixture-primary');
        headers.set(
          'x-evidence-role',
          headers.get('authorization')!.slice('Bearer fixture-'.length),
        );
      }
      if (req.method !== 'GET') {
        const match = writes.findIndex(
          ({ step, segments: template }, index) =>
            index >= cursor &&
            step.route.method === req.method &&
            step.contextRef === context &&
            template.length === segments.length + 1 &&
            template
              .slice(1)
              .every((part, i) => part.startsWith('{') || part === segments[i]),
        );
        if (match !== -1) {
          headers.set('x-evidence-step', writes[match]!.step.ref);
          cursor = match + 1;
        }
      }
      const response = await fetch(
        stubs.address(context, `/${segments.join('/')}`, url.search),
        {
          method: req.method,
          headers,
          redirect: 'manual',
          ...(['POST', 'PUT', 'PATCH'].includes(req.method!) && {
            body: await text(req),
          }),
        },
      );
      res
        .writeHead(response.status, Object.fromEntries(response.headers))
        .end(await response.text());
    } catch {
      res.writeHead(500).end();
    }
  });
  try {
    await new Promise<void>((resolve, reject) => {
      proxy.once('error', reject);
      proxy.listen(0, '127.0.0.1', resolve);
    });
    const address = (context: string) =>
      `http://127.0.0.1:${(proxy.address() as AddressInfo).port}/${context}`;
    const prepared = await prepareAcceptancePlan({
      ...(suite.execution.auth.scheme === 'bearer' && {
        authProfiles: {
          primary: Object.fromEntries(
            suite.flows.flatMap(({ steps }) =>
              steps.map(({ actingRoleRef }) => [
                actingRoleRef,
                { token: `fixture-${actingRoleRef}` },
              ]),
            ),
          ),
        },
      }),
      ...options,
      current: { plan, openApi: contracts.document },
      scope,
      targetUrl: address(scope),
      stubMap: Object.fromEntries(
        contextIds
          .filter((context) => context !== scope)
          .map((context) => [context, address(context)]),
      ),
      exactFlowId: flow.id,
      tiers: [flow.tier],
    });
    return await prepared.execute();
  } finally {
    proxy.closeAllConnections();
    await new Promise<void>((resolve) => proxy.close(() => resolve()));
    await stubs.close();
  }
}
