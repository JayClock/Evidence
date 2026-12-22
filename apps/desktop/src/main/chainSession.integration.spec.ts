import { useDeliveryChain } from '@evidence/desktop-feature-delivery';
import { parseRequest } from '@evidence/protocol';
import { createRuntimeHost, type EditorState } from '@evidence/runtime';
import { act, renderHook, waitFor } from '@testing-library/react';
import { once } from 'node:events';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { StrictMode } from 'react';
import { expect, it, onTestFinished, vi } from 'vitest';
import { agentClient } from '../preload/agent';
import { workspaceQueries } from '../preload/queries';
import { workspaceBridge } from '../workspaceBridge';
import type { RuntimeEvent } from './cliHost';

const flowId = 'direct-order';
const sign = `${flowId}#sign`;
const bill = `${flowId}#bill`;
const orders = '/commodity-orders';

type TraceEntry =
  | ['start' | 'stop' | 'stopped' | 'POST', string]
  | ['invoke', string, string];

function purchaseResponse(
  response: ServerResponse,
  id: string,
  status: 200 | 201,
) {
  const location = `${orders}/${id}`;
  response.writeHead(status, {
    'Content-Type': 'application/hal+json',
    ...(status === 201 && { Location: location }),
  });
  response.end(
    JSON.stringify({
      id,
      signed_at: '2026-07-05T12:00:00Z',
      sku: 'cotton-01',
      quantity: 3,
      unit_price_minor: 1500,
      total_amount_minor: 4500,
      _links: {
        self: { href: location },
        collection: { href: orders },
        curies: [
          {
            href: 'https://evidence.local/rels/{rel}',
            name: 'ev',
            templated: true,
          },
        ],
        ...(status === 200
          ? { 'ev:request-payment': { href: `${location}/payment` } }
          : {
              'ev:request-delivery': { href: `${location}/delivery` },
              'ev:request-invoice': { href: `${location}/invoice` },
            }),
      },
    }),
  );
}

it.each(['close', 'disconnect', 'lost response', 'missing profile'] as const)(
  'isolates procurement writes and receipts across %s and reopen',
  async (interruption) => {
    const rootPath = mkdtempSync(path.join(tmpdir(), 'chain session '));
    const fixture = path.resolve(
      import.meta.dirname,
      '../../../../examples/commodity-rfp/.evidence',
    );
    const timeline: TraceEntry[] = [];
    const responses: ServerResponse[] = [];
    const server = createServer((request, response) => {
      request.resume();
      const pathname = request.url ?? '';
      if (request.method === 'POST') {
        timeline.push(['POST', pathname]);
        if (pathname === orders) {
          responses.push(response);
          return;
        }
      }
      if (
        request.method === 'GET' &&
        (pathname === `${orders}/old-order` ||
          pathname === `${orders}/new-order`)
      ) {
        purchaseResponse(response, pathname.slice(orders.length + 1), 200);
        return;
      }
      response.writeHead(404).end();
    });
    const listeners = new Set<(event: unknown) => void>();
    const publish = (
      event: RuntimeEvent | { type: 'disconnected'; sessionId: string },
    ) => {
      for (const listener of listeners) listener(event);
    };
    let firstTask: string | undefined;
    let oldEvent: RuntimeEvent | undefined;
    const host = createRuntimeHost(
      ({ params }) => {
        if (
          interruption !== 'missing profile' &&
          firstTask &&
          params.taskId === firstTask &&
          (params.type === 'completed' ||
            params.type === 'failed' ||
            params.type === 'cancelled')
        ) {
          // Deliver the old task's actual terminal event after the new invocation subscribes.
          oldEvent = params;
          return;
        }
        publish(params);
      },
      {
        async resolveProfiles(origins, roles) {
          expect(origins).toEqual([origin]);
          if (interruption === 'missing profile') return '';
          return JSON.stringify({
            primary: Object.fromEntries(
              roles.map((role) => [role, { actor: 'test-actor' }]),
            ),
          });
        },
      },
    );
    onTestFinished(async () => {
      try {
        if (server.listening) {
          const closed = once(server, 'close');
          server.close();
          server.closeAllConnections();
          await closed;
        }
      } finally {
        try {
          await host.shutdown(true);
        } finally {
          rmSync(rootPath, { recursive: true, force: true });
        }
      }
    });
    cpSync(
      path.join(fixture, 'model'),
      path.join(rootPath, '.evidence/model'),
      {
        recursive: true,
      },
    );
    cpSync(
      path.join(fixture, 'config.json'),
      path.join(rootPath, '.evidence/config.json'),
    );
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string')
      throw Error('Missing loopback listener');
    const origin = `http://127.0.0.1:${address.port}`;

    const { sessionId, revision } = (await host.handle(
      parseRequest('workspace.open', { root: rootPath }),
    )) as EditorState;
    const bridge = workspaceBridge(
      async (_channel, handle, method, params) => {
        if (typeof method !== 'string') throw Error('INVALID_WORKSPACE_METHOD');
        const request = parseRequest(method, {
          ...(params as object),
          sessionId: handle,
        });
        switch (request.method) {
          case 'debug.start':
            timeline.push(['start', request.params.chainId]);
            break;
          case 'debug.invoke':
            firstTask ??= request.params.taskId;
            timeline.push([
              'invoke',
              request.params.chainId,
              request.params.stepRef,
            ]);
            break;
          case 'debug.stop': {
            const { chainId } = request.params;
            timeline.push(['stop', chainId]);
            const result = await host.handle(request);
            timeline.push(['stopped', chainId]);
            return result;
          }
        }
        return host.handle(request);
      },
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    );
    const agent = agentClient(bridge);
    agent.bind(rootPath, sessionId, revision);
    const { story, preview, chainDebug } = workspaceQueries(agent, bridge);
    const input = { rootPath, revision };
    const [savedStory, delivery] = await Promise.all([
      story.load({ ...input, preferredFlowId: flowId }),
      preview(input),
    ]);
    const selected = savedStory.selected?.flow;
    const billStep = selected?.steps.find(({ ref }) => ref === bill);
    if (!selected || !billStep) throw Error('Missing procurement story');
    if (!delivery.success) throw Error(delivery.error);
    const focusEntity = vi.fn();
    const hook = renderHook(
      ({ open }) =>
        useDeliveryChain({
          ...input,
          api: chainDebug,
          enabled: open,
          visible: open,
          mode: 'positive',
          analysis: delivery.analysis,
          stale: false,
          story: selected,
          flows: savedStory.flows,
          sequence: billStep.sequence,
          focusEntity,
        }),
      { initialProps: { open: false }, wrapper: StrictMode },
    );
    const { result } = hook;
    act(() =>
      result.current.chain.setTarget({ mode: 'backend', baseUrl: origin }),
    );
    hook.rerender({ open: true });
    await waitFor(() =>
      expect(result.current.chain.snapshot?.flowId).toBe(flowId),
    );
    expect(timeline).toEqual([['start', expect.any(String)]]);
    const firstId = timeline[0]![1];

    act(() => {
      result.current.chain.runTo(bill);
      result.current.chain.runTo(bill);
    });
    if (interruption === 'missing profile') {
      await waitFor(() => expect(result.current.chain.busy).toBe(false));
      const receipt = result.current.chain.report?.rows[0]?.receipt;
      expect(receipt?.failureDetails).toContain('Missing primary auth profile');
      expect(receipt?.resultUnknown).toBeUndefined();
      expect(result.current.chain.error).toBeUndefined();
      expect(timeline).toEqual([
        ['start', firstId],
        ['invoke', firstId, sign],
      ]);
      hook.unmount();
      await waitFor(() =>
        expect(timeline.at(-1)).toEqual(['stopped', firstId]),
      );
      return;
    }
    const firstRun: TraceEntry[] = [
      ['start', firstId],
      ['invoke', firstId, sign],
      ['POST', orders],
    ];
    await waitFor(() => expect(timeline).toEqual(firstRun));
    expect(result.current.chain.busy).toBe(true);
    const oldResponse = responses[0]!;
    if (interruption === 'lost response') {
      oldResponse.destroy();
      await waitFor(() => expect(oldEvent?.type).toBe('completed'));
      await act(async () => publish(oldEvent!));
      expect(result.current.chain.error).toContain('结果未知');
      expect(result.current.chainReport?.stop).toMatchObject({
        stepRef: sign,
        resultUnknown: true,
      });
      act(() => result.current.chain.reconnect());
    } else if (interruption === 'close') {
      hook.rerender({ open: false });
      expect(result.current.chain.snapshot).toBeUndefined();
      hook.rerender({ open: true });
    } else {
      purchaseResponse(oldResponse, 'old-order', 201);
      await waitFor(() =>
        expect(oldEvent).toMatchObject({
          type: 'completed',
          data: { receipt: { body: { id: 'old-order' }, passed: true } },
        }),
      );
      expect(result.current.chain.busy).toBe(true);
      // Simulate the Desktop transport dropping with a completed receipt in transit.
      await act(async () => publish({ type: 'disconnected', sessionId }));
      expect(listeners.size).toBe(1);
      agent.bind(rootPath, sessionId, revision);
      act(() => result.current.chain.reconnect());
    }

    const firstStopped: TraceEntry[] = [
      ...firstRun,
      ['stop', firstId],
      ['stopped', firstId],
    ];
    await waitFor(() => {
      expect(timeline).toEqual([
        ...firstStopped,
        ['start', expect.any(String)],
      ]);
      expect(result.current.chain.snapshot?.flowId).toBe(flowId);
      expect(result.current.chain.busy).toBe(false);
    });
    if (interruption === 'close') {
      await waitFor(() => expect(oldResponse.destroyed).toBe(true));
    }
    const secondId = timeline.at(-1)![1];
    expect(secondId).not.toBe(firstId);
    const receipts = () =>
      result.current.chain.snapshot?.steps.flatMap(({ receipt }) =>
        receipt ? [receipt] : [],
      );
    expect(receipts()).toEqual([]);
    expect(result.current.chain.report).toBeUndefined();
    expect(result.current.chainReport).toBeUndefined();
    focusEntity.mockClear();

    act(() => result.current.chain.runTo(sign));
    const secondRun: TraceEntry[] = [
      ...firstStopped,
      ['start', secondId],
      ['invoke', secondId, sign],
      ['POST', orders],
    ];
    await waitFor(() => expect(timeline).toEqual(secondRun));
    const delayed = await waitFor(() => {
      if (!oldEvent)
        throw Error('Missing terminal event for the first invocation');
      return oldEvent;
    });
    if (interruption === 'close')
      expect(['failed', 'cancelled']).toContain(delayed.type);
    await act(async () => publish(delayed));
    expect(receipts()).toEqual([]);
    expect(result.current.chain.report).toMatchObject({
      targetRef: sign,
      rows: [{ ref: sign }],
    });
    expect(result.current.chain.report?.rows[0]?.receipt).toBeUndefined();
    expect(result.current.chain.busy).toBe(true);
    expect(focusEntity).not.toHaveBeenCalled();
    expect(timeline).toEqual(secondRun);

    purchaseResponse(responses[1]!, 'new-order', 201);
    await waitFor(() => {
      expect(result.current.chain.busy).toBe(false);
      expect(receipts()).toEqual([
        expect.objectContaining({
          name: sign,
          status: 201,
          passed: true,
          body: expect.objectContaining({ id: 'new-order' }),
        }),
      ]);
    });
    expect(result.current.chainReport?.rows[0]?.receipt).toEqual(
      receipts()?.[0],
    );
    expect(focusEntity).not.toHaveBeenCalled();
    hook.unmount();
    await waitFor(() =>
      expect(timeline).toEqual([
        ...secondRun,
        ['stop', secondId],
        ['stopped', secondId],
      ]),
    );
    expect(listeners.size).toBe(1);
  },
);
