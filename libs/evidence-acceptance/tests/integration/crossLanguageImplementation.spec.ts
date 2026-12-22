import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { buildAcceptancePlan } from '@evidence/acceptance-compiler';
import { pointerTarget } from '@evidence/api/delivery';
import { WORKSPACE_RELATIVE_PATHS } from '@evidence/model-io';
import { expect, it } from 'vitest';
import {
  implementationByteDigest,
  projectImplementationArtifacts,
  readPublishedImplementation,
  renderAcceptanceManifest,
  suiteManifest,
  type ImplementationArtifacts,
} from '../../src/index.js';
import { exampleRoot, loadExample } from '../support/fulfillmentExamples.js';

const run = promisify(execFile);
const reader = fileURLToPath(
  new URL('./read_implementation.py', import.meta.url),
);
const field = 'total_amount_minor';
const totalPath = '$["total_amount_minor"]';
const problemType = 'https://evidence.local/problems/input.forbiddenField';
const { acceptanceDir, implementationDir, modelDir, releaseDir } =
  WORKSPACE_RELATIVE_PATHS;

async function publishFixture(name: string, root: string) {
  const { document, snapshot, projection, deliveryPolicy } =
    await loadExample(name);
  const plan = buildAcceptancePlan(
    document,
    projection,
    { kind: 'workspace' },
    deliveryPolicy,
  );
  const publication = projectImplementationArtifacts({
    model: document,
    delivery: snapshot,
    plan,
  });
  const { openApiBase, openApi } = publication.manifest.data;
  if (openApiBase !== 'release-root')
    throw Error('Expected a released OpenAPI artifact');
  const implementation = join(root, implementationDir);
  const acceptance = join(root, acceptanceDir);
  const release = join(root, releaseDir);
  await Promise.all([
    mkdir(join(implementation, 'slices'), { recursive: true }),
    mkdir(acceptance, { recursive: true }),
    mkdir(release, { recursive: true }),
  ]);
  await Promise.all([
    ...Object.entries(publication.files).map(([file, bytes]) =>
      writeFile(join(implementation, file), bytes),
    ),
    writeFile(join(acceptance, suiteManifest), renderAcceptanceManifest(plan)),
    writeFile(join(release, openApi.file), publication.openApi),
  ]);
  return publication;
}

function nativeSigning(publication: ImplementationArtifacts, flowId: string) {
  const identity = { flowId, occurrenceId: `${flowId}#sign` };
  const reader = {
    readImplementation: (file: string) =>
      file === 'manifest.json' || file.startsWith('slices/')
        ? publication.files[file]
        : undefined,
  };
  const card = readPublishedImplementation(reader, identity);
  const occurrence = card.data.cases.find(
    (row) =>
      row.flowId === flowId && row.occurrenceId === identity.occurrenceId,
  )!;
  const amount = occurrence.obligations.find(
    ({ assertion }) =>
      assertion.kind === 'json-equal' && assertion.target === totalPath,
  )!;
  const negativeFlow = `${flowId}__neg__sign__input-forbidden-field-total_amount_minor`;
  const negativeTarget = {
    flowId: negativeFlow,
    occurrenceId: `${negativeFlow}#reject`,
  };
  const negative = readPublishedImplementation(
    reader,
    negativeTarget,
  ).data.cases.find((row) => row.occurrenceId === negativeTarget.occurrenceId)!;
  return {
    identity,
    sliceKey: card.data.sliceKey,
    request: occurrence.step.inputs,
    totalResponsibility: occurrence.step.fields?.[field]?.reason,
    total: amount.assertion.expected,
    obligationId: amount.obligationId,
    dependsOn: occurrence.dependsOn,
    dependencies: occurrence.step.dependencies,
    problem: {
      status: negative.step.status,
      code: negative.step.assertions['$.code'],
      type: negative.step.assertions['$.type'],
      pointer: negative.step.assertions['$.errors[0].pointer'],
      source: negative.negativeOf,
    },
  };
}

it('reads signing handoff, rejection, HAL and polling evidence offline in Python', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'implementation-python-'));
  try {
    const commodityRoot = join(temporary, 'commodity');
    const labRoot = join(temporary, 'lab');
    const [commodity] = await Promise.all([
      publishFixture('commodity-rfp', commodityRoot),
      publishFixture('lab-testing-commission', labRoot),
    ]);
    const python = process.env.PYTHON ?? 'python3';
    const args = [
      '-I',
      '-B',
      reader,
      fileURLToPath(
        new URL('../support/read_implementation_sample.py', import.meta.url),
      ),
      commodityRoot,
      labRoot,
    ];
    const { stdout } = await run(python, args);
    const evidence = JSON.parse(stdout);
    const direct = nativeSigning(commodity, 'direct-order');
    const quoted = nativeSigning(commodity, 'order-from-quotation');
    expect(evidence.signing).toMatchObject([direct, quoted]);
    // Resolve the reader's published pointers here so the Python process needs no model.
    const model = join(exampleRoot('commodity-rfp'), modelDir);
    const sourceNode = async ({
      file,
      pointer,
    }: {
      file: string;
      pointer: string;
    }) => {
      const document = JSON.parse(await readFile(join(model, file), 'utf8'));
      return pointer === '#' ? document : pointerTarget(document, pointer);
    };
    const card = commodity.context.slices.find(
      ({ data }) => data.sliceKey === direct.sliceKey,
    )!;
    const rule = card.data.rules.find(({ id }) => id === 'rule.order-total')!;
    const [signing] = evidence.signing;
    expect(await sourceNode(signing.ruleSource)).toEqual(rule.definition);
    expect(await sourceNode(signing.fieldSource)).toMatchObject({
      name: field,
      derivedByRuleRef: rule.id,
    });
    expect(evidence.source).toEqual({
      kind: 'publication',
      modelId: commodity.manifest.source.modelId,
      modelDigest: commodity.manifest.source.modelDigest,
      policyDigest: commodity.manifest.source.policyDigest,
      planDigest: commodity.manifest.data.planDigest,
    });
    const quotePrerequisite = commodity.manifest.data.slices.find(
      ({ operations }) =>
        operations.some(
          ({ method, path }) =>
            method === 'POST' && path === '/inquiries/{inquiryId}/quotation',
        ),
    )!;
    expect(quoted.sliceKey).toBe(direct.sliceKey);
    expect(quoted.obligationId).not.toBe(direct.obligationId);
    expect(evidence.signing).toEqual([
      expect.objectContaining({
        operationPointer: '#/paths/~1commodity-orders/post',
        request: { sku: 'cotton-01', quantity: 3, unit_price_minor: 1500 },
        total: 4500,
        dependsOn: [],
        dependencies: [],
        problem: {
          status: 422,
          code: 'input.forbiddenField',
          type: problemType,
          pointer: '/total_amount_minor',
          source: direct.identity,
        },
      }),
      expect.objectContaining({
        operationPointer:
          '#/paths/~1inquiries~1%7BinquiryId%7D~1quotation~1commodity-orders/post',
        request: { sku: 'cotton-01', quantity: 12, unit_price_minor: 1250 },
        total: 15000,
        dependsOn: expect.arrayContaining([quotePrerequisite.sliceKey]),
        dependencies: expect.arrayContaining([
          'order-from-quotation-procurement-negotiation#quote',
          'order-from-quotation#sign#discover',
        ]),
        problem: {
          status: 422,
          code: 'input.forbiddenField',
          type: problemType,
          pointer: '/total_amount_minor',
          source: quoted.identity,
        },
      }),
    ]);
    const [directHandoff, quotedHandoff] = evidence.signing.map(
      (row: { handoff: Record<string, unknown> }) => row.handoff,
    );
    expect(directHandoff).toMatchObject({ prerequisites: [] });
    expect(quotedHandoff).toMatchObject({
      prerequisites: [
        {
          flowId: 'order-from-quotation',
          occurrenceId: 'order-from-quotation-procurement-negotiation#quote',
        },
        {
          flowId: 'order-from-quotation',
          occurrenceId: 'order-from-quotation#sign#discover',
        },
      ],
      batchId: directHandoff.batchId,
      clientTaskId: directHandoff.clientTaskId,
      serviceTaskId: directHandoff.serviceTaskId,
      verificationTaskId: directHandoff.verificationTaskId,
    });
    expect(directHandoff.interactionId).not.toBe(quotedHandoff.interactionId);
    for (const row of evidence.signing) {
      expect(row).toMatchObject({
        required: ['quantity', 'sku', 'unit_price_minor'],
        totalResponsibility: 'derived',
        successStatus: 201,
        detailPointer: '#/paths/~1commodity-orders~1%7BcontractId%7D/get',
        fieldSource: {
          file: 'entities/evidence-contract--commodity-order.json',
          pointer: '#/attributes/5',
        },
        ruleSource: { file: 'rules/rule--order-total.json', pointer: '#' },
        rejectedInput: 'forbidden request field',
        handoff: {
          inputFields: ['quantity', 'sku', 'unit_price_minor'],
          forbidden: {
            id: 'service-id',
            signed_at: 'service-time',
            total_amount_minor: 'derived',
          },
        },
      });
    }
    expect(evidence.wholeProblem).toEqual({
      status: 403,
      type: 'https://evidence.local/problems/role.forbidden',
      code: 'role.forbidden',
      pointer: null,
      source: direct.identity,
    });
    expect(evidence.hal).toEqual({
      rel: 'ev:request-payment',
      method: 'POST',
      path: '/commodity-orders/{contractId}/payment',
      present: true,
      removed: false,
      otherRole: false,
    });
    expect(evidence.async).toEqual({
      status: 202,
      readMethod: 'GET',
      readPointer: '#/paths/~1lab-test-requests~1%7BlabTestRequestId%7D/get',
      maxAttempts: 20,
      intervalMs: 250,
      resultName: 'confirmation.lab-test',
      afterStepRef: 'standard-test-report#report',
      resultPath: '/lab-test-confirmations/{labTestConfirmationId}',
      resultWithoutLink: null,
      completionObservation: {
        occurrenceId:
          'standard-test-report#report#completed-standard-test-report#run',
        target: '$.requestState',
        expected: 'completed',
      },
      // The business completion assertion is on the separate GET occurrence.
      pollFields: ['intervalMs', 'maxAttempts', 'requiredLinkRels', 'results'],
    });
    expect(evidence.rejections).toEqual([
      'occurrence reference',
      'obligation owner',
      'negative source reference',
      'publication source',
      'file bytes',
    ]);
    const implementation = join(commodityRoot, implementationDir);
    const manifestPath = join(implementation, 'manifest.json');
    const planPath = join(implementation, 'plan.json');
    const reboundPlan = structuredClone(commodity.context.implementationPlan);
    const verification = reboundPlan.data.tasks.find(
      ({ taskId }) => taskId === directHandoff.verificationTaskId,
    )!;
    verification.requires.push(directHandoff.clientTaskId);
    const reboundBytes = JSON.stringify(reboundPlan);
    await writeFile(planPath, reboundBytes);
    await expect(run(python, args)).rejects.toThrow('file bytes');

    const reboundManifest = structuredClone(commodity.manifest);
    const product = reboundManifest.data.products['implementation.plan']!;
    product.files['plan.json'] = implementationByteDigest(reboundBytes);
    await writeFile(manifestPath, JSON.stringify(reboundManifest));
    await expect(run(python, args)).rejects.toThrow(
      'verification dependencies',
    );

    delete product.files['plan.json'];
    await writeFile(manifestPath, JSON.stringify(reboundManifest));
    await expect(run(python, args)).rejects.toThrow(
      'product reference for plan.json',
    );

    const manifest = structuredClone(commodity.manifest);
    const entry = manifest.data.slices.find(
      ({ sliceKey }) => sliceKey === direct.sliceKey,
    )!;
    const legacy = JSON.parse(commodity.files[entry.file]!);
    legacy.bindings = { bruno: {} };
    const cardBytes = JSON.stringify(legacy);
    entry.byteDigest = implementationByteDigest(cardBytes);
    const manifestBytes = JSON.stringify(manifest);
    expect(() =>
      readPublishedImplementation(
        {
          readImplementation: (file) =>
            file === 'manifest.json' ? manifestBytes : cardBytes,
        },
        direct.identity,
      ),
    ).toThrow('SLICE_SHAPE');
    await Promise.all([
      writeFile(join(implementation, entry.file), cardBytes),
      writeFile(manifestPath, manifestBytes),
      writeFile(planPath, commodity.files['plan.json']!),
    ]);
    await expect(run(python, args)).rejects.toThrow('card identity');
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}, 60_000);
