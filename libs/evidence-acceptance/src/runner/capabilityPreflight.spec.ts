import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, it, vi } from 'vitest';
import {
  acceptanceTiers,
  createExtensionRegistry,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';
import { DEFAULT_WORKSPACE_CONFIG } from '@evidence/schema';
import { acceptanceExtensionConformance } from '../extensionConformance.js';
import { nativeAcceptanceValidator } from './acceptanceValidationReport.js';
import { prepareAcceptanceSuite, runAcceptanceSuite } from '../index.js';

vi.mock(import('../extensions.js'), async (original) => {
  const extensions = await original();
  const { descriptor } = nativeAcceptanceValidator;
  // The production inventory rejects a reduced validator at composition. Use a
  // separate registry here to exercise the runner's capability failure report.
  const acceptanceExtensionRegistry = createExtensionRegistry({
    projectors: [],
    validators: [
      {
        ...nativeAcceptanceValidator,
        descriptor: {
          ...descriptor,
          capabilities: descriptor.capabilities.filter(
            (id) => id !== 'response.json.equal',
          ),
          capabilityEvidence: descriptor.capabilityEvidence.filter(
            ({ capability }) => capability !== 'response.json.equal',
          ),
        },
      },
    ],
    conformance: acceptanceExtensionConformance.filter(
      ({ extensionId }) => extensionId === descriptor.id,
    ),
  });
  return { ...extensions, acceptanceExtensionRegistry };
});

vi.mock(import('./playwright/runSuite.js'), () => {
  throw Error(
    'Playwright must not load when the selected plan lacks a supported capability',
  );
});

const defaults = DEFAULT_WORKSPACE_CONFIG;
const suite: SuiteProjection = {
  modelId: 'capability-fixture',
  execution: {
    auth: { ...defaults.delivery.auth, scheme: 'none' },
    acceptance: defaults.acceptance,
  },
  stages: acceptanceTiers.map((tier) => ({ tier, bailOnFailure: false })),
  flows: [
    {
      id: 'purchase',
      origin: 'authored',
      storyKind: 'primary',
      tier: 'happy',
      tags: ['dod'],
      domainSeeds: [],
      steps: [
        {
          ref: 'sign',
          contextRef: 'purchase',
          navigation: { kind: 'entry', path: '/orders' },
          dependencies: [],
          requiredLinkRels: [],
          route: { method: 'POST', path: '/orders' },
          asOf: '2026-01-01T00:00:00Z',
          actingRoleRef: 'buyer',
          status: 200,
          inputs: {},
          assertions: { '$.amount': 4500 },
          parameters: {},
          captures: {},
        },
      ],
    },
  ],
};

it.each(['prepared', 'direct'] as const)(
  'blocks a %s public suite run on missing plan capability before any HTTP request',
  async (entrypoint) => {
    const request = vi.fn();
    const server = createServer((_req, res) => {
      request();
      res.end();
    }).listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const targetUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const preflight = vi.fn(async () => {
        await fetch(targetUrl);
      });
      const options = {
        suitePath: 'test manifest',
        current: { suite },
        targetUrl,
        gate: 'dod',
        allowPending: true,
        preflight,
      } as const;
      const report =
        entrypoint === 'prepared'
          ? await (await prepareAcceptanceSuite(options)).execute()
          : await runAcceptanceSuite(options);
      expect(report).toMatchObject({
        passed: false,
        steps: [],
        validation: {
          data: {
            validatorId: 'acceptance.playwright',
            conclusion: 'incomplete',
            coverage: { required: 2, executed: 0, passed: 0 },
            disposition: { allowContinue: false },
            evidence: [],
            items: [
              {
                obligationId: 'purchase/sign/status',
                observation: 'missing',
                code: 'ACCEPTANCE_PREFLIGHT_BLOCKED',
              },
              {
                obligationId: 'purchase/sign/json-equal/%24.amount',
                observation: 'missing',
                code: 'EXTENSION_CAPABILITY',
                reason: expect.stringContaining('response.json.equal'),
              },
            ],
          },
        },
      });
      expect(preflight).not.toHaveBeenCalled();
      expect(request).not.toHaveBeenCalled();
    } finally {
      await server[Symbol.asyncDispose]();
    }
  },
);
