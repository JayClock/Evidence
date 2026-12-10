import { describe, expect, it } from 'vitest';
import {
  findCanonicalDetailRoute,
  routeLifecycleStageOf,
  routeRequestRefs,
} from './routeHelpers.js';

describe('delivery route helpers', () => {
  it('prefers explicit shared request refs, including an empty list', () => {
    expect(
      routeRequestRefs({ requestRef: 'single', requestRefs: ['a', 'b'] }),
    ).toEqual(['a', 'b']);
    expect(routeRequestRefs({ requestRef: 'single', requestRefs: [] })).toEqual(
      [],
    );
    expect(routeRequestRefs({ requestRef: 'single' })).toEqual(['single']);
    expect(routeRequestRefs({ requestRef: null })).toEqual([]);
  });

  it('finds the item GET at the canonical address for the requested entity', () => {
    const detail = {
      id: 'route.read.evidence',
      entityRef: 'evidence',
      method: 'GET',
      path: '/items/{id}',
      itemPath: '/items/{id}',
      responseShape: 'item',
    } as const;
    const routes = [
      { ...detail, entityRef: 'other' },
      { ...detail, method: 'POST' },
      { ...detail, path: '/items' },
      { ...detail, responseShape: 'collection' },
      { ...detail, id: 'route.read-from-parent.evidence' },
      detail,
    ] as const;
    expect(findCanonicalDetailRoute(routes, 'evidence')).toBe(detail);
    expect(findCanonicalDetailRoute(routes, 'missing')).toBeUndefined();
  });

  it('uses evidence kind to group reads with their lifecycle stage', () => {
    expect(routeLifecycleStageOf({ purpose: 'read' }, 'rfp')).toBe(
      'pre_contract',
    );
    expect(routeLifecycleStageOf({ purpose: 'propose' })).toBe('pre_contract');
    expect(routeLifecycleStageOf({ purpose: 'read' }, 'contract')).toBe(
      'signing',
    );
    expect(routeLifecycleStageOf({ purpose: 'sign' })).toBe('signing');
    expect(routeLifecycleStageOf({ purpose: 'confirm' })).toBe('fulfillment');
  });
});
