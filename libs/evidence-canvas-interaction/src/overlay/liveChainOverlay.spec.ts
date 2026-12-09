import { expect, it, vi } from 'vitest';
import type { DomainGraph } from '@evidence/model-core';
import {
  liveChainStatus,
  projectLiveChainOverlay,
} from './liveChainOverlay.js';
import type { LiveChainStepState } from './types.js';

it('projects runnable transitions by step, without unlocking edges from the static network', () => {
  const graph = { getEntity: vi.fn<DomainGraph['getEntity']>() };
  graph.getEntity.mockImplementation((id) =>
    id === 'absent'
      ? undefined
      : ({ id } as ReturnType<DomainGraph['getEntity']>),
  );
  const entry: LiveChainStepState = {
    ref: 'sign',
    entityId: 'agreement',
    routeId: 'sign',
    navigation: { kind: 'entry' },
    caseIds: [],
  };
  const action: LiveChainStepState = {
    ref: 'remedy',
    entityId: 'remedy',
    routeId: 'submit-remedy',
    navigation: { kind: 'follow-template', fromStepRef: 'sign', key: 'remedy' },
    caseIds: ['denied'],
  };
  const network = {
    edges: [
      {
        sourceEntityRef: 'agreement',
        targetId: 'submit-remedy',
        rel: 'ev:remedy',
        layer: 'breach',
        brokenByOverlay: false,
      },
    ],
  };
  const before = projectLiveChainOverlay(graph, network, {
    steps: [entry, action],
    caseReceipts: {},
  });
  expect(before.nodes.get('remedy')).toEqual([
    { ref: 'remedy', status: 'locked' },
  ]);
  expect(before.edges).toMatchObject([
    { label: '_templates.remedy', breach: true, available: false },
  ]);
  const open = { ...action, url: 'http://backend.test/remedy' };
  const after = projectLiveChainOverlay(graph, network, {
    steps: [entry, open, { ...action, ref: 'missing', entityId: 'absent' }],
    caseReceipts: {},
  });
  expect(after.edges).toMatchObject([
    { label: '_templates.remedy', available: true },
  ]);
  expect(after.nodes.get('remedy')).toEqual([
    { ref: 'remedy', status: 'ready' },
  ]);
  expect(after.nodes.has('absent')).toBe(false);
  expect(
    liveChainStatus({ ...open, receipt: { status: 202, passed: true } }, {}),
  ).toBe('async');
  expect(liveChainStatus(open, { denied: { status: 403, passed: true } })).toBe(
    'guard',
  );
});
