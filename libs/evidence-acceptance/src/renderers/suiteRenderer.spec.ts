import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { buildDelivery } from '@evidence-poc/evidence-api';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import { fingerprintFlow, selectAcceptanceFlows } from '../suite/selection.js';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import { projectAcceptanceTests } from '@evidence-poc/evidence-acceptance-compiler';
import { parseSuite, suiteManifest, suiteVersion } from '../suite/schema.js';
import { renderAcceptanceSuite } from './suiteRenderer.js';
import { renderBruno } from './bruno/brunoRenderer.js';

it('serializes ordered flows with shared response schemas and rejects invalid manifests', () => {
  const model = createAcceptanceModel();
  const primary = model.stories[0]!;
  model.stories.push(
    { ...primary, id: 'sign-only', steps: [primary.steps[0]!] },
    {
      ...primary,
      id: 'a-fork',
      kind: 'breach_branch',
      forkedFrom: { storyId: primary.id, stepId: 'requested' },
      steps: [{ ...primary.steps[2]!, basedOn: ['payment#requested'] }],
    },
  );
  const project = () =>
    projectAcceptanceTests(model, undefined, undefined, undefined, {
      includeDerivedNegative: false,
    });
  const projection = project();
  model.stories.reverse();
  expect(renderAcceptanceSuite(project(), { bruno: false })).toEqual(
    renderAcceptanceSuite(projection, { bruno: false }),
  );
  const parse = (flows: typeof projection.flows) =>
    parseSuite(
      JSON.stringify({
        version: suiteVersion,
        projection: { ...projection, flows },
      }),
    );
  const [smoke, parent, child] = projection.flows;
  const parsed = parse(projection.flows);
  const repeated = parsed.flows.map(({ steps }) => steps[0]);
  const key = repeated[0]!.responseSchemaRef!;
  expect(parsed.responseSchemas?.[key]).toEqual(expect.any(Object));
  for (const step of repeated) {
    expect(step).toMatchObject({
      responseSchemaRef: key,
      route: { operationId: expect.any(String) },
    });
    expect(step).not.toHaveProperty('responseSchema');
  }
  const missing = structuredClone(projection.flows);
  missing[0]!.steps[0]!.responseSchemaRef = 'missing';
  expect(() => parse(missing)).toThrow("Unknown response schema 'missing'");
  expect(parsed.stages[0]).toEqual({
    tier: 'smoke',
    bailOnFailure: true,
  });
  expect(() => parse([parent!, smoke!])).toThrow(
    'Invalid acceptance tier order',
  );
  expect(() => parse([smoke!, child!, parent!])).toThrow(
    "Parent flow 'payment' must precede 'a-fork'",
  );
  expect(() => parse([smoke!, child!])).toThrow(
    "Parent flow 'payment' must precede 'a-fork'",
  );
  expect(() => parse([smoke!, smoke!])).toThrow('Duplicate acceptance flow ID');
});

it('refuses template injection in literal example data', () => {
  const projection = projectAcceptanceTests(createAcceptanceModel());
  projection.flows[0]!.steps[0]!.inputs['id'] = '${{env.host}}';
  expect(() => renderBruno(projection)).toThrow('TEST_TEMPLATE_UNSUPPORTED');
});

it('round-trips derived rejections and selects them without running their parent flow', async () => {
  const { document } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../../examples/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const { routes, openapi } = buildDelivery(document);
  const projection = projectAcceptanceTests(
    document,
    routes,
    undefined,
    openapi,
  );
  const files = renderAcceptanceSuite(projection);
  const parsed = parseSuite(files[suiteManifest]!);
  const flows = selectAcceptanceFlows(parsed, {
    tiers: ['derived_negative'],
  }).flows;
  expect(flows.map(({ id }) => id)).toEqual(
    projection.flows
      .filter(({ tier }) => tier === 'derived_negative')
      .map(({ id }) => id),
  );
  expect(flows.length).toBeGreaterThan(0);
  for (const flow of flows) {
    expect(fingerprintFlow({ ...flow, origin: 'authored' })).not.toBe(
      fingerprintFlow(flow),
    );
  }
  expect(parsed.flows).toHaveLength(projection.flows.length);
  expect(() =>
    parseSuite(files[suiteManifest]!.replace('"version": 16', '"version": 15')),
  ).toThrow();
  expect(files['30-derived-neg/folder.bru']).toBeDefined();
  expect(
    files[`30-derived-neg/${encodeURIComponent(flows[0]!.id)}/folder.bru`],
  ).toBeDefined();
}, 15_000);
