import { describe, expect, it, vi } from 'vitest';
import { digestOf } from '@evidence/model-core';
import {
  buildValidationReport,
  type ValidationReport,
} from './verification/validationReport.js';
import {
  buildVerificationPlan,
  verificationPlanDigest,
} from './verification/verificationPlan.js';
import {
  createExtensionRegistry as createRegistry,
  createExtensionStage,
  freezeCoverage,
  type ExtensionDescriptor,
  type ExtensionProjection,
  type ExtensionValidationOptions,
  type Projector,
  type Validator,
} from './extensionRegistry.js';

const input = {
  kind: 'FixtureInput',
  digest: digestOf('fixture'),
} as const;
const provenance = { sourceDigest: digestOf('source') } as const;

const fixtureConformance = [
  ...['fixture-projector', 'same', 'known', 'a', 'b', 'gated'].map(
    (extensionId) => ({
      extensionId,
      implementationVersion: '1',
      fixtureId: 'fixture-projector',
      fixtureVersion: '1',
      capabilities: ['fixture.project'],
    }),
  ),
  ...['fixture-validator', 'same'].map((extensionId) => ({
    extensionId,
    implementationVersion: '1',
    fixtureId: 'fixture-validator',
    fixtureVersion: '1',
    capabilities: ['fixture.validate'],
  })),
];

function createExtensionRegistry(
  registrations: Omit<Parameters<typeof createRegistry>[0], 'conformance'>,
) {
  return createRegistry({ ...registrations, conformance: fixtureConformance });
}

function projector(
  id: string,
  overrides: Omit<Partial<ExtensionDescriptor>, 'kind'> = {},
) {
  return {
    descriptor: {
      id,
      implementationVersion: '1',
      input: { kind: input.kind },
      output: { kind: 'FixtureOutput' },
      capabilities: ['fixture.project'],
      capabilityEvidence: [
        {
          capability: 'fixture.project',
          fixtureId: 'fixture-projector',
          fixtureVersion: '1',
        },
      ],
      dependencies: [],
      outputPaths: [`${id}.json`],
      stateGroups: [`${id}.state`],
      environments: [],
      requiresAuthorization: false,
      ...overrides,
      kind: 'projector',
    },
    project(_input, context): ExtensionProjection<{ readonly value: string }> {
      context.stage.write(`${id}.json`, id);
      return {
        kind: 'ExtensionProjection',
        descriptor: {
          id,
          implementationVersion: '1',
          output: { kind: 'FixtureOutput' },
        },
        input: context.input,
        provenance: context.provenance,
        output: { value: id },
        diagnostics: [],
      };
    },
  } satisfies Projector<unknown, { readonly value: string }>;
}

function validator(
  id: string,
  overrides: Omit<Partial<ExtensionDescriptor>, 'kind'> = {},
): Validator<unknown> {
  return {
    descriptor: {
      id,
      implementationVersion: '1',
      input: { kind: input.kind },
      output: { kind: 'ValidationReport' },
      capabilities: ['fixture.validate'],
      capabilityEvidence: [
        {
          capability: 'fixture.validate',
          fixtureId: 'fixture-validator',
          fixtureVersion: '1',
        },
      ],
      dependencies: [],
      outputPaths: [],
      stateGroups: [`${id}.state`],
      environments: [],
      requiresAuthorization: true,
      ...overrides,
      kind: 'validator',
    },
    validate(_input, context, { plan, runId }) {
      context.signal.throwIfAborted();
      const taskId = 'acceptance';
      const occurrence = { flowId: 'fixture', occurrenceId: 'receipt' };
      const evidence = {
        evidenceId: 'fixture-evidence',
        obligationId: 'fixture/receipt/status',
        taskId,
        observation: 'passed',
        occurrence,
      } as const;
      const now = '2026-12-21T12:00:00.000Z';
      return buildValidationReport(plan, {
        validatorId: id,
        implementationVersion: '1',
        runId,
        startedAt: now,
        endedAt: now,
        completion: 'complete',
        items: [{ ...evidence, code: 'ASSERTION_PASSED' }],
        evidence: [
          {
            ...evidence,
            planDigest: context.input.digest,
            runId,
            executedSide: 'candidate',
          },
        ],
        findings: [],
        disposition: {
          allowContinue: true,
          reason: 'Observed the required assertion',
        },
      });
    },
  };
}

const runOptions = {
  input,
  provenance,
  authorization: { allowed: true },
} as const;

const target = 'http://localhost:8310';
const candidate = {
  source: {
    kind: 'workspace',
    modelId: 'fixture-model',
    modelDigest: digestOf('fixture model'),
    policyDigest: digestOf('fixture policy'),
  },
  inputDigest: digestOf('fixture input'),
} as const;
const plan = buildVerificationPlan(
  {
    stage: 'acceptance',
    candidate,
    baselineRequired: false,
    target,
    scope: { selectionDigest: digestOf('fixture selection') },
    policy: { allowPending: false, strictDrift: true, concurrency: 1 },
  },
  {
    candidate,
    authorizedTargets: new Set([target]),
    acceptanceObligations: ['fixture/receipt/status'],
  },
);
const planDigest = verificationPlanDigest(plan);
const validationOptions: ExtensionValidationOptions = {
  input: { ...input, digest: planDigest },
  provenance: {
    sourceDigest: candidate.source.modelDigest,
    modelId: candidate.source.modelId,
    sourceKind: candidate.source.kind,
    planDigest,
  },
  authorization: { allowed: true, scope: target },
  verification: {
    plan,
    runId: 'test-run',
    obligations: [
      {
        id: 'fixture/receipt/status',
        ownerId: 'fixture-validator',
        stateGroup: 'fixture-validator.state',
        requires: ['fixture.validate'],
      },
    ],
  },
};

it('rejects a missing required input before invoking a validator', async () => {
  const blockedPlan = buildVerificationPlan(
    {
      stage: 'dod',
      candidate,
      baselineRequired: false,
      target,
      scope: { selectionDigest: digestOf('blocked selection') },
      policy: { allowPending: false, strictDrift: true, concurrency: 1 },
    },
    {
      candidate,
      authorizedTargets: new Set([target]),
      acceptanceObligations: ['fixture/receipt/status'],
      executionIdentity: 'missing',
    },
  );
  const observed = vi.fn();
  const registered = validator('fixture-validator');
  const validate = registered.validate;
  registered.validate = (value, context, options) => {
    observed();
    return validate(value, context, options);
  };
  const registry = createExtensionRegistry({
    projectors: [],
    validators: [registered],
  });
  const digest = verificationPlanDigest(blockedPlan);
  await expect(
    registry.validate(
      'fixture-validator',
      {},
      {
        input: { ...input, digest },
        provenance: {
          sourceDigest: candidate.source.modelDigest,
          modelId: candidate.source.modelId,
          planDigest: digest,
          sourceKind: candidate.source.kind,
        },
        authorization: { allowed: true, scope: target },
        verification: {
          plan: blockedPlan,
          runId: 'blocked-run',
          obligations: [
            {
              id: 'fixture/receipt/status',
              ownerId: 'fixture-validator',
              stateGroup: 'fixture-validator.state',
              requires: ['fixture.validate'],
            },
          ],
        },
      },
    ),
  ).rejects.toThrow('EXTENSION_REQUIRED_INPUT: acceptance');
  expect(observed).not.toHaveBeenCalled();
});

describe('static extension registry', () => {
  it('accepts a replacement projector and validator without compiler changes', async () => {
    const registry = createExtensionRegistry({
      projectors: [projector('fixture-projector')],
      validators: [
        validator('fixture-validator', { dependencies: ['fixture-projector'] }),
      ],
    });
    const projected = await registry.project<{ readonly value: string }>(
      'fixture-projector',
      { value: 'input' },
      runOptions,
    );
    expect(projected.output).toEqual({ value: 'fixture-projector' });
    expect(projected.provenance).toEqual(provenance);
    const report = await registry.validate(
      'fixture-validator',
      {},
      validationOptions,
    );
    expect(report.data).toMatchObject({
      validatorId: 'fixture-validator',
      runId: 'test-run',
      target,
      conclusion: 'passed',
      coverage: { required: 1, executed: 1, passed: 1 },
    });
    expect(Object.isFrozen(report.data.evidence[0])).toBe(true);
  });

  it.each([
    ['unknown fixture', { fixtureId: 'missing' }, '1'],
    ['untested fixture version', { fixtureVersion: '999' }, '1'],
    [
      'fixture from another implementation',
      { fixtureId: 'fixture-validator' },
      '1',
    ],
    ['untested implementation version', {}, '999'],
  ] as const)(
    'rejects %s as capability evidence during registration',
    (_label, change, implementationVersion) => {
      const fixture = projector('fixture-projector');
      const project = vi.spyOn(fixture, 'project');
      expect(() =>
        createExtensionRegistry({
          projectors: [
            {
              ...fixture,
              descriptor: {
                ...fixture.descriptor,
                implementationVersion,
                capabilityEvidence: fixture.descriptor.capabilityEvidence.map(
                  (item) => ({ ...item, ...change }),
                ),
              },
            },
          ],
          validators: [],
        }),
      ).toThrow('EXTENSION_REGISTRY_FIXTURE');
      expect(project).not.toHaveBeenCalled();
    },
  );

  it('requires an independent conformance result for the claimed capability', () => {
    const fixture = projector('fixture-projector');
    const conformance = fixtureConformance
      .filter(({ extensionId }) => extensionId === 'fixture-projector')
      .map((entry) => ({ ...entry, capabilities: ['fixture.validate'] }));
    expect(() =>
      createRegistry({ projectors: [fixture], validators: [], conformance }),
    ).toThrow('EXTENSION_REGISTRY_FIXTURE');
  });

  it('rejects duplicate IDs, unknown dependencies, cycles and conflicting output paths', () => {
    expect(() =>
      createExtensionRegistry({
        projectors: [projector('same')],
        validators: [validator('same')],
      }),
    ).toThrow('EXTENSION_REGISTRY_DUPLICATE');
    expect(() =>
      createExtensionRegistry({
        projectors: [projector('known', { dependencies: ['missing'] })],
        validators: [],
      }),
    ).toThrow('EXTENSION_REGISTRY_DEPENDENCY');
    expect(() =>
      createExtensionRegistry({
        projectors: [
          projector('a', { dependencies: ['b'] }),
          projector('b', { dependencies: ['a'] }),
        ],
        validators: [],
      }),
    ).toThrow('EXTENSION_REGISTRY_CYCLE');
    expect(() =>
      createExtensionRegistry({
        projectors: [
          projector('a', { outputPaths: ['same.json'] }),
          projector('b', { outputPaths: ['SAME.JSON'] }),
        ],
        validators: [],
      }),
    ).toThrow('EXTENSION_REGISTRY_PATH');
  });

  it('parses strict descriptors and owns an immutable snapshot of each registration', () => {
    const fixture = projector('fixture-projector');
    for (const extra of [
      { injected: true },
      { schemaVersion: 1 },
      { input: { ...fixture.descriptor.input, versions: ['1'] } },
      { output: { ...fixture.descriptor.output, version: '1' } },
    ]) {
      expect(() =>
        createExtensionRegistry({
          projectors: [
            { ...fixture, descriptor: { ...fixture.descriptor, ...extra } },
          ],
          validators: [],
        }),
      ).toThrow('EXTENSION_REGISTRY_DESCRIPTOR');
    }
    expect(() =>
      createExtensionRegistry({
        projectors: [
          projector('duplicate-evidence', {
            capabilityEvidence: [
              ...fixture.descriptor.capabilityEvidence,
              ...fixture.descriptor.capabilityEvidence,
            ],
          }),
        ],
        validators: [],
      }),
    ).toThrow('EXTENSION_REGISTRY_CAPABILITY_EVIDENCE');
    const registry = createExtensionRegistry({
      projectors: [fixture],
      validators: [],
    });
    fixture.descriptor.capabilities.length = 0;
    fixture.descriptor.input.kind = 'ChangedInput';
    fixture.project = () => {
      throw Error('replacement bypass');
    };
    expect(
      registry.projectSync(
        'fixture-projector',
        {},
        {
          ...runOptions,
          requiredCapabilities: ['fixture.project'],
        },
      ).output,
    ).toEqual({ value: 'fixture-projector' });
    expect(() => {
      registry.descriptors[0]!.output.kind = 'ChangedOutput';
    }).toThrow(TypeError);
    expect(registry).not.toHaveProperty('projector');
    expect(registry).not.toHaveProperty('validator');
  });

  it.each([
    [
      'output kind',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        descriptor: {
          ...report.descriptor,
          output: { kind: 'OtherOutput' },
        },
      }),
    ],
    [
      'legacy output version',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        descriptor: {
          ...report.descriptor,
          output: { ...report.descriptor.output, version: '1' },
        },
      }),
    ],
    [
      'legacy schema version',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        schemaVersion: 1,
      }),
    ],
    [
      'an unknown field',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        unexpected: true,
      }),
    ],
    [
      'source provenance',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        provenance: {
          ...report.provenance,
          sourceDigest: digestOf('different-source'),
        },
      }),
    ],
    [
      'model provenance',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        provenance: { ...report.provenance, modelId: 'different-model' },
      }),
    ],
    [
      'plan provenance',
      (report: ExtensionProjection<unknown>) => ({
        ...report,
        provenance: {
          ...report.provenance,
          planDigest: digestOf('different-plan'),
        },
      }),
    ],
  ] as const)(
    'rejects a projection with invalid metadata (%s)',
    async (_description, mutate) => {
      const fixture = projector('fixture-projector');
      const registry = createExtensionRegistry({
        projectors: [
          {
            ...fixture,
            project(input, context) {
              return mutate(fixture.project(input, context));
            },
          },
        ],
        validators: [],
      });
      expect(() =>
        registry.projectSync('fixture-projector', {}, runOptions),
      ).toThrow('EXTENSION_PROJECTION_IDENTITY');
      await expect(
        registry.project('fixture-projector', {}, runOptions),
      ).rejects.toThrow('EXTENSION_PROJECTION_IDENTITY');
    },
  );

  it.each([
    [
      'legacy report schema version',
      'VALIDATION_REPORT_SHAPE',
      (value: ValidationReport) => {
        Object.assign(value, { schemaVersion: 1 });
      },
    ],
    [
      'wrong validator',
      'EXTENSION_VALIDATION_IDENTITY',
      (value: ValidationReport) => {
        value.data.validatorId = 'alien';
      },
    ],
    [
      'wrong validator version',
      'EXTENSION_VALIDATION_IDENTITY',
      (value: ValidationReport) => {
        value.data.implementationVersion = '2';
      },
    ],
    [
      'wrong run',
      'EXTENSION_VALIDATION_IDENTITY',
      (value: ValidationReport) => {
        value.data.runId = 'a-completely-different-run';
        value.data.evidence[0]!.runId = value.data.runId;
      },
    ],
    [
      'wrong target',
      'VALIDATION_REPORT_PLAN',
      (value: ValidationReport) => {
        value.data.target = 'http://localhost:9999';
      },
    ],
    [
      'wrong plan',
      'VALIDATION_REPORT_PLAN',
      (value: ValidationReport) => {
        value.data.planDigest = digestOf('other plan');
      },
    ],
    [
      'an HTTP result and receipt from another occurrence',
      'VALIDATION_REPORT_OCCURRENCE',
      (value: ValidationReport) => {
        const occurrence = { flowId: 'other', occurrenceId: 'receipt' };
        value.data.items[0]!.occurrence = occurrence;
        value.data.evidence[0]!.occurrence = occurrence;
      },
    ],
    [
      'unobserved success',
      'VALIDATION_REPORT_EVIDENCE',
      (value: ValidationReport) => {
        value.data.evidence = [];
      },
    ],
    [
      'unsupported evidence',
      'VALIDATION_REPORT_EVIDENCE',
      (value: ValidationReport) => {
        value.data.evidence.push({
          ...value.data.evidence[0]!,
          evidenceId: 'unsupported',
          obligationId: 'fixture/receipt/schema',
        });
      },
    ],
  ] as const)(
    'rejects a forged success with %s in both registry entrypoints',
    async (_description, code, forge) => {
      const fixture = validator('fixture-validator');
      const registry = createExtensionRegistry({
        projectors: [],
        validators: [
          {
            ...fixture,
            validate(input, context, run) {
              const report = structuredClone(
                fixture.validate(input, context, run) as ValidationReport,
              );
              forge(report);
              return report;
            },
          },
        ],
      });
      expect(() =>
        registry.validateSync('fixture-validator', {}, validationOptions),
      ).toThrow(code);
      await expect(
        registry.validate('fixture-validator', {}, validationOptions),
      ).rejects.toThrow(code);
    },
  );

  it('blocks missing capabilities, wrong plan binding and absent or wrong authorization before a validator runs', async () => {
    const fixture = validator('fixture-validator', {
      capabilities: [],
      capabilityEvidence: [],
    });
    const validate = vi.spyOn(fixture, 'validate');
    const registry = createExtensionRegistry({
      projectors: [],
      validators: [fixture],
    });
    const createStage = vi.fn(createExtensionStage);
    for (const authorization of [
      undefined,
      { allowed: true, scope: 'http://localhost:9999' },
    ]) {
      await expect(
        registry.validate(
          'fixture-validator',
          {},
          { ...validationOptions, authorization, createStage },
        ),
      ).rejects.toThrow('EXTENSION_AUTHORIZATION');
    }
    expect(() =>
      registry.validateSync(
        'fixture-validator',
        {},
        {
          ...validationOptions,
          input: { ...input, digest: digestOf('different-plan') },
          createStage,
        },
      ),
    ).toThrow('EXTENSION_VALIDATION_RUN');
    expect(() =>
      registry.validateSync(
        'fixture-validator',
        {},
        {
          ...validationOptions,
          verification: {
            ...validationOptions.verification,
            plan: structuredClone(plan),
          },
          createStage,
        },
      ),
    ).toThrow('VERIFICATION_PLAN_UNCHECKED');
    await expect(
      registry.validate(
        'fixture-validator',
        {},
        { ...validationOptions, createStage },
      ),
    ).rejects.toMatchObject({
      missingCapabilities: ['fixture.validate'],
      affectedObligationIds: ['fixture/receipt/status'],
    });
    expect(createStage).not.toHaveBeenCalled();
    expect(validate).not.toHaveBeenCalled();
  });

  it('rejects invalid input identity and missing capability evidence before staging', async () => {
    const registry = createExtensionRegistry({
      projectors: [projector('fixture-projector')],
      validators: [],
    });
    let staged = 0;
    const createStage = () => {
      staged++;
      return createExtensionStage();
    };
    for (const badInput of [
      { ...input, digest: '' },
      { ...input, version: '1' },
      { ...input, schemaVersion: 1 },
      { ...input, unexpected: 'key' },
    ]) {
      expect(() =>
        registry.projectSync(
          'fixture-projector',
          {},
          { ...runOptions, input: badInput, createStage },
        ),
      ).toThrow('EXTENSION_INPUT_IDENTITY');
      await expect(
        registry.project(
          'fixture-projector',
          {},
          { ...runOptions, input: badInput, createStage },
        ),
      ).rejects.toThrow('EXTENSION_INPUT_IDENTITY');
    }
    await expect(
      registry.project(
        'fixture-projector',
        {},
        {
          ...runOptions,
          input: { ...input, kind: 'OtherInput' },
          createStage,
        },
      ),
    ).rejects.toThrow('EXTENSION_INPUT_KIND');
    await expect(
      registry.project(
        'fixture-projector',
        {},
        {
          ...runOptions,
          requiredCapabilities: ['missing.capability'],
          createStage,
        },
      ),
    ).rejects.toThrow('EXTENSION_CAPABILITY');
    await expect(
      registry.project(
        'fixture-projector',
        {},
        {
          ...runOptions,
          authorization: { allowed: false, reason: 'fixture denied' },
          createStage,
        },
      ),
    ).rejects.toThrow('EXTENSION_AUTHORIZATION');
    expect(staged).toBe(0);
  });

  it('enforces environment gates and cancellation around independent staged runs', async () => {
    const gated = projector('gated', {
      environments: [
        { kind: 'node', versions: ['22'], capabilities: ['bruno'] },
      ],
    });
    const registry = createExtensionRegistry({
      projectors: [gated],
      validators: [],
    });
    for (const environment of [
      { kind: 'browser', version: '1', capabilities: [] },
      { kind: 'node', version: '20', capabilities: ['bruno'] },
    ]) {
      await expect(
        registry.project('gated', {}, { ...runOptions, environment }),
      ).rejects.toThrow('EXTENSION_ENVIRONMENT');
    }
    const controller = new AbortController();
    controller.abort();
    await expect(
      registry.project(
        'gated',
        {},
        { ...runOptions, signal: controller.signal },
      ),
    ).rejects.toThrow();
    const results = await Promise.all([
      registry.project(
        'gated',
        {},
        {
          ...runOptions,
          environment: { kind: 'node', version: '22', capabilities: ['bruno'] },
        },
      ),
      registry.project(
        'gated',
        {},
        {
          ...runOptions,
          environment: { kind: 'node', version: '22', capabilities: ['bruno'] },
        },
      ),
    ]);
    expect(results.map(({ output }) => output)).toEqual([
      { value: 'gated' },
      { value: 'gated' },
    ]);
  });

  it('freezes coverage and assigns one owner to every dependency or state group', () => {
    const required = [
      { id: 'a', ownerId: 'owner', stateGroup: 'state' },
      { id: 'b', ownerId: 'owner', stateGroup: 'state' },
    ] as const;
    const coverage = freezeCoverage(required, [
      { ...required[0], observation: 'passed' },
      { ...required[1], observation: 'failed' },
    ]);
    expect(coverage.summary).toEqual({ required: 2, executed: 2, passed: 1 });
    expect(Object.isFrozen(coverage.results)).toBe(true);
    const pairs = [
      { id: 'a', ownerId: 'owner', stateGroup: 'first' },
      { id: 'b', ownerId: 'owner', stateGroup: 'second' },
    ] as const;
    expect(() =>
      freezeCoverage(pairs, [
        { ...pairs[0], stateGroup: 'second', observation: 'passed' },
        { ...pairs[1], stateGroup: 'first', observation: 'passed' },
      ]),
    ).toThrow('EXTENSION_COVERAGE');
    expect(() =>
      freezeCoverage(
        [
          { id: 'a', ownerId: 'one', stateGroup: 'shared' },
          { id: 'b', ownerId: 'two', stateGroup: 'shared' },
        ],
        [],
      ),
    ).toThrow('EXTENSION_COVERAGE_OWNER');
  });
});
