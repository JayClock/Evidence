import type { ExtensionConformance } from '@evidence/acceptance-compiler';

/** Versioned fixture inventory maintained alongside the acceptance conformance tests. */
export const acceptanceExtensionConformance = [
  {
    extensionId: 'implementation-slices',
    implementationVersion: '2',
    fixtureId: 'implementation-slices-v2',
    fixtureVersion: '2',
    capabilities: ['implementation.slice'],
  },
  {
    extensionId: 'bruno',
    implementationVersion: '1',
    fixtureId: 'bruno-collection-v1',
    fixtureVersion: '1',
    capabilities: ['bruno.collection'],
  },
  {
    extensionId: 'bruno',
    implementationVersion: '1',
    fixtureId: 'bruno-occurrence-binding-v1',
    fixtureVersion: '1',
    capabilities: ['bruno.occurrence-binding'],
  },
  {
    extensionId: 'bruno.plan',
    implementationVersion: '1',
    fixtureId: 'bruno-collection-v1',
    fixtureVersion: '1',
    capabilities: ['bruno.collection'],
  },
  {
    extensionId: 'implementation-assets',
    implementationVersion: '1',
    fixtureId: 'implementation-assets-integrity-v1',
    fixtureVersion: '1',
    capabilities: ['publication.integrity'],
  },
  {
    extensionId: 'acceptance.playwright',
    implementationVersion: '1',
    fixtureId: 'native-playwright-acceptance-v1',
    fixtureVersion: '1',
    capabilities: [
      'response.status',
      'response.json.equal',
      'response.hypermedia',
      'response.problem',
      'response.schema',
      'response.location',
      'response.identity',
      'response.allow',
      'response.etag',
      'request.if-match',
      'request.conditional-get',
      'request.idempotency',
      'request.concurrent',
      'response.poll',
    ],
  },
] as const satisfies readonly ExtensionConformance[];
