import { describe, expect, it } from 'vitest';
import {
  candidateRoute,
  reviewRoute,
} from '@evidence/desktop-testing/liveDelivery';
import { resolveChainRoute } from './resolveChainRoute';

const targetEntityId = 'request';
const read = reviewRoute('read', 'read', { entityRef: targetEntityId });
const write = reviewRoute('write', 'request', { entityRef: targetEntityId });
const candidate = candidateRoute(
  reviewRoute('candidate', 'request', { entityRef: targetEntityId }),
  false,
);
const analysis = { reviewRoutes: [read, write], candidateRoutes: [candidate] };

describe('resolveChainRoute', () => {
  it('uses the executable step route before the story binding or entity', () => {
    expect(
      resolveChainRoute({
        analysis,
        step: { routeId: read.id },
        flowStepRoute: { routeId: write.id },
        targetEntityId,
        flowId: 'purchase',
      }),
    ).toEqual({
      route: read,
      selectedForExport: true,
      readinessKind: 'executable',
    });
  });

  it('prefers a bound candidate over a different reviewed route past the frontier', () => {
    expect(
      resolveChainRoute({
        analysis,
        flowStepRoute: { routeId: candidate.id },
        targetEntityId,
        flowId: 'purchase',
        readiness: { compiledPrefixLength: 1 },
      }),
    ).toEqual({
      route: candidate,
      selectedForExport: false,
      readinessKind: 'beyond_frontier',
    });
  });

  it('prefers the reviewed story binding even without an executable step', () => {
    expect(
      resolveChainRoute({
        analysis,
        flowStepRoute: { routeId: read.id },
        targetEntityId,
        flowId: 'purchase',
        readiness: { compiledPrefixLength: 0 },
      }),
    ).toEqual({
      route: read,
      selectedForExport: true,
      readinessKind: 'uncompiled_story',
    });
  });

  it('uses the candidate’s export selection when the route falls back by entity', () => {
    const selected = candidateRoute(candidate, false, true);
    expect(
      resolveChainRoute({
        analysis: { reviewRoutes: [], candidateRoutes: [selected] },
        targetEntityId,
      }),
    ).toMatchObject({ route: selected, selectedForExport: true });
  });

  it('prefers a reviewed write, then a reviewed read, then an entity candidate in structural walkthroughs', () => {
    for (const [reviewRoutes, route] of [
      [[read, write], write],
      [[read], read],
      [[], candidate],
    ] as const) {
      expect(
        resolveChainRoute({
          analysis: { ...analysis, reviewRoutes },
          targetEntityId,
        }),
      ).toEqual({
        route,
        selectedForExport: route !== candidate,
        readinessKind: 'structural_only',
      });
    }
    expect(
      resolveChainRoute({ analysis, targetEntityId: 'actor' }).route,
    ).toBeUndefined();
  });
});
