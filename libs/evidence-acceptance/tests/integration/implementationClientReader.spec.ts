import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  acceptancePlanDigest,
  buildAcceptancePlan,
  implementationSemanticDigest,
  projectAcceptanceTests,
  projectCompiledExample,
  validateAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanStep,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler';
import { buildDeliveryWithExamples, createHttpDispatcher } from '@evidence/api';
import {
  allowedCallerRoleRefs,
  type EvidenceApiSnapshot,
} from '@evidence/api/delivery';
import { createAcceptanceModel } from '@evidence/api/testing';
import type { DomainModelDocument } from '@evidence/schema';
import { createFulfillmentRuntime } from '@evidence/fulfillment';
import { afterAll, beforeAll, expect, it, onTestFinished, vi } from 'vitest';
import {
  implementationByteDigest,
  projectImplementationArtifacts,
  readPublishedImplementation,
  type ImplementationArtifacts,
} from '../../src/index.js';
import { implementationVerificationDigest } from '../../src/implementationManifest.js';
import { loadExample } from '../support/fulfillmentExamples.js';

const readerPath = fileURLToPath(
  new URL('../support/read_implementation_sample.py', import.meta.url),
);
const amountField = 'total_amount_minor';

function writeJson(root: string, file: string, value: unknown) {
  writeBytes(root, file, JSON.stringify(value, null, 2) + '\n');
}

function writeBytes(root: string, file: string, bytes: string) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
}

async function sample(root: string, example: string) {
  return publishSample(join(root, example), await loadExample(example));
}

function publishSample(
  directory: string,
  {
    document,
    snapshot,
    projection,
    deliveryPolicy,
  }: {
    document: DomainModelDocument;
    snapshot: EvidenceApiSnapshot;
    projection: Parameters<typeof buildAcceptancePlan>[1];
    deliveryPolicy?: Parameters<typeof buildAcceptancePlan>[3];
  },
): Sample {
  const planBytes = JSON.stringify(
    buildAcceptancePlan(
      document,
      projection,
      { kind: 'workspace' },
      deliveryPolicy,
    ),
  );
  const plan = validateAcceptancePlan(JSON.parse(planBytes));
  const output = projectImplementationArtifacts({
    model: document,
    delivery: snapshot,
    plan,
  });
  expect(acceptancePlanDigest(plan)).toBe(output.manifest.data.planDigest);
  writeBytes(directory, 'acceptance-plan.json', planBytes);
  writeBytes(directory, 'manifest.json', output.files['manifest.json']!);
  for (const { file } of output.manifest.data.slices)
    writeBytes(directory, file, output.files[file]!);
  return { directory, plan, document, snapshot, output };
}

interface Sample {
  directory: string;
  plan: AcceptancePlan;
  document: DomainModelDocument;
  snapshot: EvidenceApiSnapshot;
  output: ImplementationArtifacts;
}

function instance(sample: Sample, flowId: string, occurrenceId: string) {
  const card = readPublishedImplementation(
    {
      readImplementation: (file) => sample.output.files[file],
    },
    { flowId, occurrenceId },
  );
  const occurrence = card.data.cases.find(
    (item) => item.flowId === flowId && item.occurrenceId === occurrenceId,
  )!;
  const operation = card.data.operations.find(
    ({ routeId }) => routeId === occurrence.step.route.id,
  )!;
  const flow = sample.plan.data.flows.find(({ id }) => id === flowId)!;
  expect(occurrence.step).toEqual(
    flow.steps.find((step) => step.occurrenceId === occurrenceId),
  );
  return { card, occurrence, operation, steps: flow.steps };
}

function signing(sample: Sample, flowId: string) {
  const occurrenceId = `${flowId}#sign`;
  const { card, occurrence, operation, steps } = instance(
    sample,
    flowId,
    occurrenceId,
  );
  const { step, obligations, dependsOn } = occurrence;
  const field = step.fields![amountField]!;
  const amount = obligations.find(
    ({ assertion }) => assertion.target === `$["${amountField}"]`,
  )!;
  const { path, pointer, method, allowedRoles, contract } = operation;
  const negative = card.data.cases.find(
    (item) =>
      item.negativeOf?.flowId === flowId &&
      item.negativeOf.occurrenceId === occurrenceId &&
      item.derivation?.rule === 'input.forbidden_field' &&
      item.derivation.distinguishingKey === amountField,
  )!;
  const detailRoute = card.data.supportingReads.find(
    ({ routeId }) => routeId === operation.canonicalReadRouteId,
  )!;
  const detail = steps.find(
    (item) =>
      item.route.id === detailRoute.routeId &&
      item.navigation.kind === 'follow-location' &&
      item.navigation.fromStepRef === occurrenceId,
  )!;
  expect(allowedRoles).toContain(step.actingRoleRef);
  expect(allowedRoles).toContain(negative.step.actingRoleRef);
  expect(negative.step).toEqual(
    sample.plan.data.flows
      .find(({ id }) => id === negative.flowId)!
      .steps.find(({ occurrenceId }) => occurrenceId === negative.occurrenceId),
  );
  expect(detailRoute.allowedRoles).toContain(detail.actingRoleRef);
  const request = operation.operation.requestBody as {
    content: { 'application/json': { schema: object } };
  };
  return {
    sliceKey: card.data.sliceKey,
    flowId,
    occurrenceId,
    status: step.status,
    operation: operation.operationId,
    path,
    pointer,
    method,
    parameters: step.parameters,
    navigation: step.navigation,
    roles: allowedRoles,
    actingRoleRef: step.actingRoleRef,
    body: step.inputs,
    schema: request.content['application/json'].schema,
    forbidden: Object.fromEntries(
      contract.forbiddenFields.map(({ name, reason }) => [name, reason]),
    ),
    guards: contract.ruleRefs.guards,
    channelBasis: contract.channelBasisRef ?? null,
    prerequisites: step.dependencies.map(
      (ref) =>
        steps.find((item) => item.occurrenceId === ref)!.route.operationId,
    ),
    dependsOn,
    amount,
    detail: detail.occurrenceId,
    detailPath: detailRoute.path,
    detailActor: detail.actingRoleRef,
    cache: detailRoute.contract.cacheContract,
    fieldSource: sample.output.manifest.data.entities
      .find(({ id }) => id === field.entityRef)!
      .fields.find(({ id }) => id === amountField)!.source,
    rule: card.data.rules.find(({ id }) => id === field.ruleRef),
    negative,
  };
}

function asynchronous(
  sample: Sample,
  flowId = 'standard-test-report',
  occurrenceId = 'standard-test-report#run',
) {
  const { card, occurrence, operation, steps } = instance(
    sample,
    flowId,
    occurrenceId,
  );
  const poll = occurrence.step.asyncPoll!;
  const detail = card.data.supportingReads.find(
    ({ routeId }) => routeId === operation.canonicalReadRouteId,
  )!;
  const result = poll.results[0]!;
  const edge = card.data.navigation.find(
    (edge) =>
      edge.sourceRouteId === detail.routeId &&
      edge.kind === 'link' &&
      edge.rel === 'ev:result' &&
      edge.name === result.name,
  )!;
  const target = sample.output.manifest.data.slices
    .find(({ sliceKey }) => sliceKey === edge.targetSliceKey)!
    .operations.find(({ routeId }) => routeId === edge.targetRouteId);
  const lifecycle = card.data.requestLifecycles.find(
    ({ requestRef }) => requestRef === detail.entityRef,
  )!;
  const confirmationStep = steps.find(
    ({ occurrenceId }) => occurrenceId === result.afterStepRef,
  )!;
  const confirmationOperation = sample.output.manifest.data.slices
    .flatMap(({ operations }) => operations)
    .find(({ routeId }) => routeId === confirmationStep.route.id)!;
  expect(operation.allowedRoles).toContain(occurrence.step.actingRoleRef);
  expect(detail.allowedRoles).toContain(occurrence.step.actingRoleRef);
  expect(confirmationOperation.allowedRoles).toContain(
    confirmationStep.actingRoleRef,
  );
  expect(target?.allowedRoles).toContain(result.readerRoleRef);
  expect(target?.routeId).toBe(confirmationOperation.canonicalReadRouteId);
  const responses = operation.operation.responses as {
    '202': { headers: { Location: object } };
  };
  const detailResponses = detail.operation.responses as {
    '200': {
      content: { 'application/hal+json': { schema: { $ref: string } } };
    };
  };
  const ref =
    detailResponses['200'].content['application/hal+json'].schema.$ref;
  const schema = detail.references[ref] as {
    properties: Record<string, unknown>;
  };
  return {
    sliceKey: card.data.sliceKey,
    flowId,
    occurrenceId: occurrence.occurrenceId,
    accepted: occurrence.step.status,
    location: responses['202'].headers.Location,
    read: detail.operationId,
    readMethod: detail.method,
    readPath: detail.path,
    poll,
    edge,
    target,
    lifecycle,
    state: schema.properties[lifecycle.stateField],
    confirmation: confirmationStep.route.operationId,
    confirmationActor: confirmationStep.actingRoleRef,
    pollActor: occurrence.step.actingRoleRef,
    pollObligations: occurrence.obligations.filter(
      ({ assertion }) => assertion.kind === 'poll',
    ),
  };
}

interface LabActorFacts {
  flowId: string;
  occurrenceId: string;
  read: string;
  readPath: string;
  poll: NonNullable<AcceptancePlanStep['asyncPoll']>;
  edge: { rel: string };
  confirmation: string;
  confirmationActor: string;
  pollActor: string;
  target: { operationId: string; allowedRoles: string[] } | undefined;
}

function observeLabActors(
  { document, snapshot, plan }: Sample,
  facts: LabActorFacts,
) {
  const steps = plan.data.flows.find(({ id }) => id === facts.flowId)!.steps;
  const result = facts.poll.results[0]!;
  const confirmation = steps.find(
    ({ occurrenceId }) => occurrenceId === result.afterStepRef,
  )!;
  const controlled = [
    facts.read,
    facts.confirmation,
    facts.target!.operationId,
  ];
  const eligible = new Set(
    snapshot.routes
      .filter(({ operationId }) => controlled.includes(operationId))
      .flatMap(allowedCallerRoleRefs),
  );
  const foreignActor = steps.find(
    ({ actingRoleRef }) => !eligible.has(actingRoleRef),
  )!.actingRoleRef;
  let current = steps[0]!;
  const runtime = createFulfillmentRuntime(document, {
    clock: () => current.asOf,
    idGenerator: (key, index) => `${key}-${index}`,
    capabilities: {
      invoke: ({ roleKey, operation }) =>
        current.capabilityResults![`${roleKey}.${operation}`]!,
    },
  });
  const { handle } = createHttpDispatcher({
    document,
    runtime,
    routes: snapshot.routes,
    hypermedia: {
      links: snapshot.hypermedia,
      affordances: snapshot.affordances,
    },
  });
  const ids = new Map<string, string>();
  const captures = new Map<string, string>();
  const call = (step: AcceptancePlanStep, role: string) =>
    handle({
      method: step.route.method,
      path: step.route.path.replace(/\{([^}]+)\}/g, (_template, name: string) =>
        encodeURIComponent(captures.get(step.parameters[name]!)!),
      ),
      headers: { 'x-evidence-role': role },
      body: step.inputs,
      asOf: step.asOf,
      injectedInstanceId:
        typeof step.assertions['$["id"]'] === 'string'
          ? step.assertions['$["id"]']
          : undefined,
      parentInstanceIds: step.dependencies.flatMap((ref) => ids.get(ref) ?? []),
    });
  const remember = (step: AcceptancePlanStep, body: unknown) => {
    expect(body).toMatchObject({ id: expect.any(String) });
    const { id } = body as { id: string };
    ids.set(step.occurrenceId, id);
    for (const [capture, pointer] of Object.entries(step.captures)) {
      expect(pointer).toBe('$.id');
      captures.set(capture, id);
    }
  };
  const get = (path: string, role: string) =>
    handle({ method: 'GET', path, headers: { 'x-evidence-role': role } });
  for (const step of steps) {
    if (step === confirmation) break;
    if (step.route.method !== 'POST') continue;
    current = step;
    const response = call(step, step.actingRoleRef);
    expect(response.status, step.occurrenceId).toBe(step.status);
    remember(step, response.body);
  }
  const pollPath = facts.readPath.replace(
    /\{[^}]+\}/,
    ids.get(facts.occurrenceId)!,
  );
  const rejectedPoll = get(pollPath, foreignActor);
  expect(rejectedPoll).toMatchObject({
    status: 403,
    body: { code: 'role.forbidden' },
  });
  const pending = get(pollPath, facts.pollActor);
  expect(pending).toMatchObject({
    status: 200,
    body: { requestState: 'open' },
  });
  expect(pending.body).not.toHaveProperty(['_links', facts.edge.rel]);
  current = confirmation;
  const rejectedConfirmation = call(confirmation, facts.pollActor);
  expect(rejectedConfirmation).toMatchObject({
    status: 403,
    body: { code: 'role.forbidden' },
  });
  const confirmed = call(confirmation, facts.confirmationActor);
  expect(confirmed.status).toBe(201);
  const completed = get(pollPath, facts.pollActor);
  const resultPath = confirmed.headers['Location']!;
  expect(completed).toMatchObject({
    status: 200,
    body: {
      requestState: 'completed',
      _links: {
        [facts.edge.rel]: { name: result.name, href: resultPath },
      },
    },
  });
  const resultRead = get(resultPath, result.readerRoleRef);
  expect(resultRead.status).toBe(200);
  const rejectedResult = get(resultPath, foreignActor);
  expect(rejectedResult).toMatchObject({
    status: 403,
    body: { code: 'role.forbidden' },
  });
  return {
    pollActor: facts.pollActor,
    confirmationActor: facts.confirmationActor,
    resultActor: result.readerRoleRef,
    foreignActor,
    pending: pending.status,
    rejectedPoll: rejectedPoll.status,
    rejectedConfirmation: rejectedConfirmation.status,
    confirmed: confirmed.status,
    completed: completed.status,
    resultRead: resultRead.status,
    rejectedResult: rejectedResult.status,
  };
}

const existingEvidence = process.env['P12_EVIDENCE'];
let root: string;
let commodity: Sample;
let lab: Sample;

beforeAll(async () => {
  root =
    existingEvidence ?? mkdtempSync(join(tmpdir(), 'evidence-client-reader-'));
  commodity = await sample(root, 'commodity-rfp');
  lab = await sample(root, 'lab-testing-commission');
}, 15_000);

afterAll(() => {
  if (!existingEvidence) rmSync(root, { recursive: true });
});

function python(...args: string[]) {
  return JSON.parse(
    execFileSync('python3', ['-B', readerPath, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  );
}

it('reads the same procurement and asynchronous JSON independently through Python and TypeScript', () => {
  const direct = signing(commodity, 'direct-order');
  const fromQuote = signing(commodity, 'order-from-quotation');
  const signingFacts = [direct, fromQuote];
  const asyncFacts = asynchronous(lab);
  const { snapshot, document } = commodity;
  const runtime = createFulfillmentRuntime(document, {
    clock: () => '2026-07-05T12:00:00Z',
    idGenerator: () => 'p12-order',
  });
  const { handle } = createHttpDispatcher({
    document,
    runtime,
    routes: snapshot.routes,
    hypermedia: {
      links: snapshot.hypermedia,
      affordances: snapshot.affordances,
    },
  });
  const write = {
    method: direct.method,
    path: direct.path,
    headers: { 'x-evidence-role': direct.actingRoleRef },
  };
  const rejected = handle({
    ...write,
    headers: { 'x-evidence-role': direct.negative.step.actingRoleRef },
    body: direct.negative.step.inputs,
  });
  expect(rejected).toMatchObject({
    status: 422,
    body: {
      code: direct.negative.step.assertions['$.code'],
      type: direct.negative.step.assertions['$.type'],
      errors: [
        { pointer: direct.negative.step.assertions['$.errors[0].pointer'] },
      ],
    },
  });
  const wrongRole = handle({
    ...write,
    headers: { 'x-evidence-role': fromQuote.actingRoleRef },
    body: direct.body,
  });
  expect(wrongRole).toMatchObject({
    status: 403,
    body: { code: 'role.forbidden' },
  });
  const created = handle({ ...write, body: direct.body });
  expect(created).toMatchObject({ status: 201, body: { [amountField]: 4500 } });
  const payment = commodity.plan.data.flows
    .find(({ id }) => id === direct.flowId)!
    .steps.find(({ occurrenceId }) => occurrenceId === 'direct-order#bill')!;
  const detail = handle({
    method: 'GET',
    path: created.headers['Location']!,
    headers: { 'x-evidence-role': direct.detailActor },
  });
  expect(detail.status).toBe(200);
  expect(direct.detailActor).toBe(payment.actingRoleRef);
  expect(direct.actingRoleRef).not.toBe(payment.actingRoleRef);
  const labActors = observeLabActors(lab, asyncFacts);
  const action = payment.navigation;
  if (action.kind !== 'follow-hal')
    throw new Error('Expected payment affordance');
  writeJson(root, 'observed-hal.json', {
    relation: action.rel,
    body: detail.body,
  });

  expect(direct.sliceKey).toBe(fromQuote.sliceKey);
  expect(direct.dependsOn).toEqual([]);
  expect(fromQuote.dependsOn).not.toEqual([]);
  expect(direct.guards).toContain('rule.quoted-price');
  expect(fromQuote.guards).toContain('rule.quoted-price');
  expect(direct.channelBasis).toBeNull();
  expect(fromQuote.channelBasis).toBeTruthy();
  expect(signingFacts.map(({ amount }) => amount.assertion.expected)).toEqual([
    4500, 15000,
  ]);
  expect(signingFacts.map(({ detail }) => detail)).toEqual([
    'direct-order#bill#discover',
    'order-from-quotation#bill#discover',
  ]);
  expect(
    signingFacts.map(
      ({ negative }) => negative.step.assertions['$.errors[0].pointer'],
    ),
  ).toEqual(['/total_amount_minor', '/total_amount_minor']);
  expect(asyncFacts).toMatchObject({
    accepted: 202,
    readMethod: 'GET',
    edge: { kind: 'link', name: 'confirmation.lab-test' },
    lifecycle: {
      terminalStates: ['completed', 'breached'],
      transitions: [
        {
          ruleRef: 'rule.report-issued',
          to: 'completed',
          event: 'on_emit',
          operationIds: [asyncFacts.confirmation],
        },
      ],
    },
  });
  const requestOnly = join(root, 'request-only');
  const directFile = commodity.output.manifest.data.slices.find(
    ({ sliceKey }) => sliceKey === direct.sliceKey,
  )!.file;
  for (const file of ['manifest.json', directFile])
    writeBytes(requestOnly, file, commodity.output.files[file]!);
  const audit = `
import json, os, runpy, sys
reader, root = sys.argv[1:]
reads, sockets = [], []
def watch(event, args):
    if event.startswith('socket.'):
        sockets.append(event)
        raise RuntimeError('D1 attempted network I/O')
    if event == 'open' and isinstance(args[0], str) and args[0].startswith(root + os.sep):
        reads.append(os.path.relpath(args[0], root))
sys.addaudithook(watch)
sys.argv = [reader, root, '--direct-request']
runpy.run_path(reader, run_name='__main__')
print(json.dumps({'reads': reads, 'socketEvents': sockets}))
`;
  const [evidence, access] = execFileSync(
    'python3',
    ['-B', '-c', audit, readerPath, requestOnly],
    { encoding: 'utf8' },
  )
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  expect([...new Set(access.reads)]).toEqual(['manifest.json', directFile]);
  expect(access.socketEvents).toEqual([]);
  const tsReads: string[] = [];
  const connects = vi.spyOn(Socket.prototype, 'connect');
  onTestFinished(() => connects.mockRestore());
  const directCard = readPublishedImplementation(
    {
      readImplementation(file) {
        tsReads.push(file);
        return readFileSync(join(requestOnly, file), 'utf8');
      },
    },
    direct,
  );
  const tsSocketAttempts = connects.mock.calls.length;
  connects.mockRestore();
  expect(tsSocketAttempts).toBe(0);
  expect(tsReads).toEqual(['manifest.json', directFile]);
  const conflict = directCard.data.cases.find(
    ({ derivation, negativeOf }) =>
      negativeOf?.flowId === direct.flowId &&
      negativeOf.occurrenceId === direct.occurrenceId &&
      derivation?.rule === 'idempotency.conflict',
  )!;
  const signingOperation = directCard.data.operations.find(
    ({ operationId }) => operationId === direct.operation,
  )!;
  const detailOperation = directCard.data.supportingReads.find(
    ({ routeId }) => routeId === signingOperation.canonicalReadRouteId,
  )!;
  const positive = signingOperation.operation.responses as {
    '201': { headers: { Location: unknown } };
  };
  expect(evidence).toEqual({
    path: direct.path,
    method: direct.method,
    body: direct.body,
    schema: direct.schema,
    forbidden: direct.forbidden,
    actingRoleRef: direct.actingRoleRef,
    status: 201,
    location: positive['201'].headers.Location,
    detail: {
      method: 'GET',
      path: direct.detailPath,
      operationId: detailOperation.operationId,
    },
    problems: {
      forbiddenField: {
        status: 422,
        code: 'input.forbiddenField',
        type: direct.negative.step.assertions['$.type'],
        pointer: '/total_amount_minor',
        actingRoleRef: direct.negative.step.actingRoleRef,
      },
      idempotencyConflict: {
        status: 422,
        code: 'idempotency.conflict',
        type: conflict.step.assertions['$.type'],
        actingRoleRef: conflict.step.actingRoleRef,
      },
    },
  });
  const rawDirect = JSON.parse(
    commodity.output.files[directFile]!,
  ) as ImplementationSlice;
  const requestCase = rawDirect.data.cases.find(
    ({ flowId, occurrenceId }) =>
      flowId === direct.flowId && occurrenceId === direct.occurrenceId,
  )!;
  const conflictCase = rawDirect.data.cases.find(
    ({ flowId, occurrenceId }) =>
      flowId === conflict.flowId && occurrenceId === conflict.occurrenceId,
  )!;
  function rejectDirectEvidence(reason: string) {
    const manifest = structuredClone(commodity.output.manifest);
    const entry = manifest.data.slices.find(({ file }) => file === directFile)!;
    entry.semanticDigest = rawDirect.source.contentDigest =
      implementationSemanticDigest(
        rawDirect.data,
        rawDirect.source.policyDigest,
      );
    const bytes = JSON.stringify(rawDirect);
    entry.byteDigest = implementationByteDigest(bytes);
    entry.verificationDigest = implementationVerificationDigest(rawDirect);
    writeBytes(requestOnly, directFile, bytes);
    writeJson(requestOnly, 'manifest.json', manifest);
    try {
      expect(() => python(requestOnly, '--direct-request')).toThrow(reason);
    } finally {
      writeBytes(requestOnly, directFile, commodity.output.files[directFile]!);
      writeBytes(
        requestOnly,
        'manifest.json',
        commodity.output.files['manifest.json']!,
      );
    }
  }
  requestCase.step.inputs[amountField] = 4500;
  rejectDirectEvidence('request schema');
  delete requestCase.step.inputs[amountField];
  conflictCase.step.assertions['$.errors[0].pointer'] = '/total_amount_minor';
  rejectDirectEvidence('wrong problem scope');
  const result = python(root);
  const typescript = JSON.parse(
    JSON.stringify({ signing: signingFacts, async: asyncFacts }),
  );
  expect({ signing: result.signing, async: result.async }).toEqual(typescript);
  expect(result.hal.available).toMatch(
    /^\/commodity-orders\/p12-order\/payment$/,
  );
  expect(result.hal.withoutRelation).toBeNull();
  expect(result.pollOutcomes).toEqual({
    pending: 'read-again',
    namedResult: 'read-result',
    foreignResult: 'read-again',
    forbidden: 'http-failure',
    notFound: 'retry-policy-undeclared',
    breached: 'breached',
    completionWithoutLink: 'completion-evidence-missing',
    exhausted: 'attempts-exhausted',
  });
  if (existingEvidence) {
    writeJson(root, 'typescript-facts.json', typescript);
    writeJson(root, 'python-facts.json', result);
    writeJson(root, 'd1-facts.json', {
      evidence,
      access,
      tsReads,
      tsSocketAttempts,
    });
    writeJson(root, 'dispatcher-actors.json', {
      signing: direct.actingRoleRef,
      forbidden: direct.negative.step.actingRoleRef,
      detail: direct.detailActor,
      rejected: rejected.status,
      rejectedActor: wrongRole.status,
      created: created.status,
      lab: labActors,
    });
  }
});

function rejectsMutation(
  sample: Sample,
  target: { sliceKey: string; flowId: string; occurrenceId: string },
  mutate: ((data: ImplementationSlice['data']) => void) | undefined,
  typescriptError: string,
  pythonError: string,
  mutateManifest?: (manifest: ImplementationArtifacts['manifest']) => void,
) {
  const manifest = structuredClone(sample.output.manifest);
  const entry = manifest.data.slices.find(
    ({ sliceKey }) => sliceKey === target.sliceKey,
  )!;
  const file = entry.file;
  const raw = JSON.parse(sample.output.files[file]!) as ImplementationSlice;
  mutate?.(raw.data);
  raw.source.contentDigest = implementationSemanticDigest(
    raw.data,
    raw.source.policyDigest,
  );
  entry.semanticDigest = raw.source.contentDigest;
  const bytes = JSON.stringify(raw);
  entry.byteDigest = implementationByteDigest(bytes);
  entry.verificationDigest = implementationVerificationDigest(raw);
  mutateManifest?.(manifest);
  expect(() =>
    readPublishedImplementation(
      {
        readImplementation: (path) =>
          path === file ? bytes : JSON.stringify(manifest),
      },
      target,
    ),
  ).toThrow(typescriptError);
  writeBytes(sample.directory, file, bytes);
  writeJson(sample.directory, 'manifest.json', manifest);
  try {
    const args = sample.plan.data.flows
      .find(({ id }) => id === target.flowId)
      ?.steps.some(
        ({ occurrenceId, asyncPoll }) =>
          occurrenceId === target.occurrenceId && asyncPoll,
      )
      ? ['--polling', target.flowId, target.occurrenceId]
      : ['--procurement', target.flowId];
    expect(() => python(sample.directory, ...args)).toThrow(pythonError);
  } finally {
    writeBytes(sample.directory, file, sample.output.files[file]!);
    writeBytes(
      sample.directory,
      'manifest.json',
      sample.output.files['manifest.json']!,
    );
  }
}

it('rejects rebound procurement obligations, negatives, and rule categories', () => {
  const direct = signing(commodity, 'direct-order');
  const fromQuote = signing(commodity, 'order-from-quotation');
  rejectsMutation(
    commodity,
    direct,
    (data) => {
      data.cases.find(
        ({ flowId }) => flowId === direct.flowId,
      )!.obligations[0]!.obligationId += '-forged';
    },
    'SLICE_OBLIGATION',
    'obligation index',
  );
  rejectsMutation(
    commodity,
    direct,
    (data) => {
      data.cases.find(
        ({ flowId }) => flowId === direct.negative.flowId,
      )!.negativeOf = {
        flowId: fromQuote.flowId,
        occurrenceId: fromQuote.occurrenceId,
      };
    },
    'SLICE_NEGATIVE_SOURCE',
    'negative source',
  );
  rejectsMutation(
    commodity,
    direct,
    (data) => {
      data.operations.find(
        ({ operationId }) => operationId === direct.operation,
      )!.contract.ruleRefs.guards = [];
    },
    'SLICE_RULE',
    'operation rule binding',
  );
  rejectsMutation(
    commodity,
    direct,
    (data) => {
      data.operations.find(
        ({ operationId }) => operationId === direct.operation,
      )!.contract.ruleRefs.guards = ['rule.order-total'];
    },
    'SLICE_RULE',
    'operation rule binding',
  );
});

it('rejects a renamed polling result relation in both readers', () => {
  const asyncFacts = asynchronous(lab);
  rejectsMutation(
    lab,
    asyncFacts,
    (data) => {
      const edge = data.navigation.find(
        (item) =>
          item.sourceRouteId === asyncFacts.edge.sourceRouteId &&
          item.rel === 'ev:result' &&
          item.kind === 'link',
      );
      if (edge?.kind !== 'link') throw new Error('Expected result relation');
      edge.name = 'wrong-result';
    },
    'SLICE_POLL',
    'missing named polling result',
  );
});

it('rejects a missing lifecycle completion proof in both readers', () => {
  rejectsMutation(
    lab,
    asynchronous(lab),
    (data) => {
      data.requestLifecycles[0]!.transitions = [];
    },
    'SLICE_LIFECYCLE',
    'completion proof missing',
  );
});

it.each([
  { operationIds: [] },
  { operationIds: ['readRequestLabTest'] },
  { operationIds: ['confirmConfirmationRetest'] },
])(
  'rejects lifecycle operations $operationIds in both readers',
  ({ operationIds }) => {
    rejectsMutation(
      lab,
      asynchronous(lab),
      (data) => {
        data.requestLifecycles[0]!.transitions[0]!.operationIds = operationIds;
      },
      'SLICE_LIFECYCLE',
      'lifecycle operation binding',
    );
  },
);

it('rejects a rebound request completion rule in both readers', () => {
  rejectsMutation(
    lab,
    asynchronous(lab),
    (data) => {
      const request = data.operations.find(
        ({ purpose }) => purpose === 'request',
      )!;
      request.contract.ruleRefs.completions = ['rule.report-issued'];
    },
    'SLICE_RULE',
    'operation rule binding',
  );
});

it('rejects a polling result reader with a foreign role in both readers', () => {
  const asyncFacts = asynchronous(lab);
  rejectsMutation(
    lab,
    asyncFacts,
    (data) => {
      const step = data.cases.find(
        ({ flowId, occurrenceId }) =>
          flowId === asyncFacts.flowId &&
          occurrenceId === asyncFacts.occurrenceId,
      )!.step;
      step.asyncPoll!.results[0]!.readerRoleRef = lab.plan.data.flows
        .find(({ id }) => id === asyncFacts.flowId)!
        .steps.find(
          ({ actingRoleRef }) =>
            !asyncFacts.target!.allowedRoles.includes(actingRoleRef),
        )!.actingRoleRef;
    },
    'SLICE_POLL',
    'rebound occurrence',
  );
});

it('requires manifest rule ownership and declared request decisions with refreshed digests', () => {
  const facts = asynchronous(lab);
  const ruleRef = 'rule.report-issued';
  const removeCompletion = (data: ImplementationSlice['data']) => {
    data.rules = data.rules.filter(({ id }) => id !== ruleRef);
    const lifecycle = data.requestLifecycles.find(
      ({ requestRef }) => requestRef === facts.lifecycle.requestRef,
    )!;
    lifecycle.transitions = lifecycle.transitions.filter(
      (change) => change.ruleRef !== ruleRef,
    );
  };
  const removeOwnership = (manifest: ImplementationArtifacts['manifest']) => {
    const rule = manifest.data.rules.find(({ id }) => id === ruleRef)!;
    expect(rule.sliceKeys).toContain(facts.sliceKey);
    rule.sliceKeys = rule.sliceKeys.filter((key) => key !== facts.sliceKey);
  };
  rejectsMutation(
    lab,
    facts,
    removeCompletion,
    'IMPLEMENTATION_ASSET_RULES',
    'slice rule ownership',
  );
  rejectsMutation(
    lab,
    facts,
    undefined,
    'IMPLEMENTATION_ASSET_RULES',
    'slice rule ownership',
    removeOwnership,
  );
  rejectsMutation(
    lab,
    facts,
    removeCompletion,
    'IMPLEMENTATION_ASSET_LIFECYCLE',
    'request decisions differ',
    removeOwnership,
  );
});

it.each(['nonterminal', 'violation-only', 'completion-and-deadline'] as const)(
  'reads the authored asynchronous payment result with %s decisions in both readers',
  (scenario) => {
    const document = createAcceptanceModel();
    const { primaryContextRef: contextRef, steps } = document.stories[0]!;
    const requestRef = steps[1]!.workObjectRef;
    const confirmationRef = steps[2]!.workObjectRef;
    const request = document.entities.find(({ id }) => id === requestRef);
    if (request?.category !== 'evidence') throw new Error('Missing request');
    request.asyncAcceptance = true;
    const onEmit = {
      event: 'on_emit',
      subjectRef: confirmationRef,
      requestRef,
    } as const;
    const onDeadline = {
      event: 'on_deadline',
      subjectRef: requestRef,
    } as const;
    const rule = {
      type: 'rule',
      contextRef,
      bindings: {},
      resultType: 'bool',
      expression: 'true',
    } as const;
    const completion = 'rule.payment-completed';
    const deadline = 'rule.payment-overdue';
    const violation = 'rule.invalid-payment';
    if (scenario === 'violation-only')
      document.rules.push({
        ...rule,
        id: violation,
        kind: 'breach',
        label: 'Nonpositive receipt amount',
        description:
          'A receipt with a nonpositive amount breaches the request.',
        trigger: onEmit,
        bindings: { receipt: { ref: confirmationRef } },
        expression: 'receipt.total_amount <= 0.0',
      });
    if (scenario === 'completion-and-deadline')
      document.rules.push(
        {
          ...rule,
          id: completion,
          kind: 'completion',
          label: 'Payment confirmed',
          description: 'A payment confirmation completes the request.',
          trigger: onEmit,
        },
        {
          ...rule,
          id: deadline,
          kind: 'breach',
          label: 'Payment overdue',
          description: 'The payment request breaches when its deadline passes.',
          trigger: onDeadline,
        },
      );
    const { delivery: snapshot, value: projection } = buildDeliveryWithExamples(
      document,
      {},
      (candidate) => {
        const value = projectAcceptanceTests(
          document,
          candidate.routes,
          undefined,
          candidate.openapi,
          {
            delivery: candidate,
          },
        );
        return { value, includeExample: projectCompiledExample(value) };
      },
    );
    expect(
      snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    const payment = publishSample(join(root, `payment-${scenario}`), {
      document,
      snapshot,
      projection,
    });
    const facts = asynchronous(payment, 'payment', 'payment#requested');
    expect(facts).toMatchObject({
      accepted: 202,
      readMethod: 'GET',
      poll: {
        results: [
          { name: 'confirmation.payment', afterStepRef: 'payment#confirmed' },
        ],
      },
      edge: { kind: 'link', rel: 'ev:result', name: 'confirmation.payment' },
      target: { method: 'GET' },
      lifecycle: { requestRef, initialState: 'open' },
    });
    const expectedTransitions = {
      nonterminal: [],
      'violation-only': [
        {
          ruleRef: violation,
          event: 'on_emit',
          to: 'breached',
          operationIds: [facts.confirmation],
        },
      ],
      'completion-and-deadline': [
        {
          ruleRef: completion,
          event: 'on_emit',
          to: 'completed',
          operationIds: [facts.confirmation],
        },
        {
          ruleRef: deadline,
          event: 'on_deadline',
          to: 'breached',
          operationIds: [],
        },
      ],
    }[scenario];
    expect(facts.lifecycle.transitions).toEqual(
      expectedTransitions.map((change) => ({ from: 'open', ...change })),
    );
    const fromPython = python(
      payment.directory,
      '--polling',
      facts.flowId,
      facts.occurrenceId,
    );
    expect(fromPython).toEqual(facts);
    if (existingEvidence)
      writeJson(payment.directory, 'reader-facts.json', {
        typescript: facts,
        python: fromPython,
      });
    if (scenario === 'completion-and-deadline')
      rejectsMutation(
        payment,
        facts,
        (data) => {
          data.rules = data.rules.filter(({ id }) => id !== completion);
          for (const life of data.requestLifecycles)
            life.transitions = life.transitions.filter(
              ({ ruleRef }) => ruleRef !== completion,
            );
        },
        'IMPLEMENTATION_ASSET_LIFECYCLE',
        'request decisions differ',
        (manifest) => {
          manifest.data.rules = manifest.data.rules.filter(
            ({ id }) => id !== completion,
          );
        },
      );
  },
);

it('reads a terminal deadline with no triggering operation in both readers', async () => {
  const { output, directory } = await sample(
    root,
    'venue-booking-cancellation',
  );
  const ruleRef = 'rule.oversold-slot';
  const rule = output.manifest.data.rules.find(({ id }) => id === ruleRef)!;
  const entry = output.manifest.data.slices.find(({ sliceKey }) =>
    rule.sliceKeys.includes(sliceKey),
  )!;
  const reader = { readImplementation: (file: string) => output.files[file] };
  const { data } = readPublishedImplementation(reader, {
    sliceKey: entry.sliceKey,
  });
  const transition = data.requestLifecycles
    .flatMap(({ transitions }) => transitions)
    .find((change) => change.ruleRef === ruleRef);
  expect(transition).toMatchObject({
    event: 'on_deadline',
    to: 'breached',
    operationIds: [],
  });
  const { flowId, occurrenceId } = data.cases[0]!;
  const pythonTransition = execFileSync(
    'python3',
    [
      '-B',
      '-c',
      `import json, runpy, sys
from pathlib import Path
reader, root, flow, occurrence, rule = sys.argv[1:]
publication = runpy.run_path(reader)['Publication'](Path(root))
data, _, _ = publication.case(flow, occurrence)
print(json.dumps(next(change for life in data['requestLifecycles']
                      for change in life['transitions'] if change['ruleRef'] == rule)))`,
      readerPath,
      directory,
      flowId,
      occurrenceId,
      ruleRef,
    ],
    { encoding: 'utf8' },
  );
  expect(JSON.parse(pythonTransition)).toEqual(transition);
});

it('rejects polling links rebound to real GET and POST operations with refreshed digests', () => {
  const facts = asynchronous(lab);
  const operations = lab.output.manifest.data.slices.flatMap(
    ({ sliceKey, operations }) =>
      operations.map((operation) => ({ ...operation, sliceKey })),
  );
  const request = operations.find(
    ({ operationId }) => operationId === 'requestRequestLabTest',
  )!;
  const attempts = [
    {
      operationId: 'readRequestLabTest',
      source: facts.edge.sourceRouteId,
      updatePath: false,
    },
    {
      operationId: 'readRequestLabTest',
      source: facts.edge.sourceRouteId,
      updatePath: true,
    },
    {
      operationId: 'readConfirmationSampleHandoff',
      source: facts.edge.sourceRouteId,
      updatePath: true,
    },
    {
      operationId: 'readRequestLabTest',
      source: request.routeId,
      updatePath: true,
    },
    {
      operationId: 'confirmConfirmationLabTest',
      source: facts.edge.sourceRouteId,
      updatePath: true,
    },
  ];
  for (const { operationId, source, updatePath } of attempts) {
    const target = operations.find(
      (operation) => operation.operationId === operationId,
    )!;
    const wrongAddress = !updatePath || target.method !== 'GET';
    rejectsMutation(
      lab,
      facts,
      (data) => {
        const edge = data.navigation.find(
          ({ sourceRouteId, rel }) =>
            sourceRouteId === source && rel === 'ev:result',
        )!;
        edge.targetRouteId = target.routeId;
        edge.targetSliceKey = target.sliceKey;
        if (updatePath) edge.hrefTemplate = target.path;
      },
      wrongAddress ? 'SLICE_NAVIGATION' : 'SLICE_POLL',
      wrongAddress ? 'target method or path' : 'confirmation result operation',
    );
  }
}, 15_000);

it('rejects changes to an indirectly referenced quotation prerequisite before following it', () => {
  const plan = structuredClone(commodity.plan);
  const flow = plan.data.flows.find(({ id }) => id === 'order-from-quotation')!;
  const signStep = flow.steps.find(
    ({ occurrenceId }) => occurrenceId === 'order-from-quotation#sign',
  )!;
  flow.steps.find(
    ({ occurrenceId }) => occurrenceId === signStep.dependencies[0],
  )!.route.operationId = 'differentQuotationOperation';
  const original = JSON.stringify(commodity.plan);
  writeJson(commodity.directory, 'acceptance-plan.json', plan);
  try {
    expect(() => python(commodity.directory, '--procurement', flow.id)).toThrow(
      'acceptance plan digest',
    );
  } finally {
    writeBytes(commodity.directory, 'acceptance-plan.json', original);
  }
});
