import { z } from 'zod';
import {
  contractDigestSchema,
  equalJsonData,
  freezeContractData,
  generateContractSchema,
  readVersionedContract,
} from '@evidence/schema';
import {
  readValidationReport,
  type ValidationReport,
} from './validationReport.js';
import {
  requireVerifiedPlan,
  verificationPlanDigest,
  type VerificationPlan,
} from './verificationPlan.js';

const id = z.string().min(1);
const version = z.string().min(1);
export const extensionInputIdentitySchema = z.strictObject({
  kind: id,
  version,
  digest: contractDigestSchema,
});
export const extensionProvenanceSchema = z.strictObject({
  sourceDigest: contractDigestSchema,
  modelId: id.optional(),
  planDigest: contractDigestSchema.optional(),
  sourceKind: id.optional(),
});
const environmentRequirementSchema = z.strictObject({
  kind: id,
  versions: z.array(version).min(1),
  capabilities: z.array(id),
});
const capabilityEvidenceSchema = z.strictObject({
  capability: id,
  fixtureId: id,
  fixtureVersion: version,
});

export const extensionDescriptorSchema = z.strictObject({
  kind: z.enum(['projector', 'validator']),
  id,
  implementationVersion: version,
  input: z.strictObject({ kind: id, versions: z.array(version).min(1) }),
  output: z.strictObject({ kind: id, version }),
  capabilities: z.array(id),
  capabilityEvidence: z.array(capabilityEvidenceSchema),
  dependencies: z.array(id),
  outputPaths: z.array(id),
  stateGroups: z.array(id),
  environments: z.array(environmentRequirementSchema),
  requiresAuthorization: z.boolean(),
});
export type ExtensionDescriptor = z.infer<typeof extensionDescriptorSchema>;
export type ExtensionKind = ExtensionDescriptor['kind'];

/** Conformance results supplied by the host, independently of registrations. */
export interface ExtensionConformance {
  readonly extensionId: string;
  readonly implementationVersion: string;
  readonly fixtureId: string;
  readonly fixtureVersion: string;
  readonly capabilities: readonly string[];
}
export type ExtensionInputIdentity = z.infer<
  typeof extensionInputIdentitySchema
>;
export type ExtensionProvenance = z.infer<typeof extensionProvenanceSchema>;
export type ExtensionEnvironment = {
  kind: string;
  version: string;
  capabilities: readonly string[];
};
export type ExtensionAuthorization = {
  allowed: boolean;
  reason?: string;
  scope?: string;
};

export interface ExtensionStage {
  readonly files: ReadonlyMap<string, string | Uint8Array>;
  write(path: string, bytes: string | Uint8Array): void;
}

export interface ExtensionRunContext {
  readonly signal: AbortSignal;
  readonly input: Readonly<ExtensionInputIdentity>;
  readonly provenance: Readonly<ExtensionProvenance>;
  readonly stage: ExtensionStage;
  readonly environment?: ExtensionEnvironment;
  readonly authorization?: Readonly<ExtensionAuthorization>;
}

export interface ExtensionRunOptions {
  readonly input: ExtensionInputIdentity;
  readonly provenance: ExtensionProvenance;
  readonly requiredCapabilities?: readonly string[];
  readonly authorization?: ExtensionAuthorization;
  readonly environment?: ExtensionEnvironment;
  readonly signal?: AbortSignal;
  readonly createStage?: () => Promise<ExtensionStage> | ExtensionStage;
}

export interface ValidationObligation extends CoverageRequirement {
  readonly requires: readonly string[];
}

export interface ExtensionValidationRun {
  readonly plan: VerificationPlan;
  readonly runId: string;
  readonly obligations: readonly ValidationObligation[];
}

export interface ExtensionValidationOptions extends ExtensionRunOptions {
  readonly verification: ExtensionValidationRun;
}

export interface Projector<Input, Output> {
  readonly descriptor: ExtensionDescriptor & { readonly kind: 'projector' };
  project(
    input: Input,
    context: ExtensionRunContext,
  ): Promise<ExtensionProjection<Output>> | ExtensionProjection<Output>;
}

export interface Validator<Input> {
  readonly descriptor: ExtensionDescriptor & { readonly kind: 'validator' };
  validate(
    input: Input,
    context: ExtensionRunContext,
    run: ExtensionValidationRun,
  ): Promise<ValidationReport> | ValidationReport;
}

export interface ExtensionProjection<Output> {
  readonly kind: 'ExtensionProjection';
  readonly schemaVersion: 1;
  readonly descriptor: Pick<
    ExtensionDescriptor,
    'id' | 'implementationVersion' | 'output'
  >;
  readonly input: ExtensionInputIdentity;
  readonly provenance: ExtensionProvenance;
  readonly output: Output;
  readonly diagnostics: readonly {
    readonly code: string;
    readonly message: string;
  }[];
}

export interface CoverageRequirement {
  readonly id: string;
  readonly ownerId: string;
  readonly stateGroup: string;
}

export interface CoverageResult extends CoverageRequirement {
  readonly observation: 'passed' | 'failed' | 'error' | 'skipped' | 'missing';
}

export interface FrozenCoverage {
  readonly required: readonly CoverageRequirement[];
  readonly results: readonly CoverageResult[];
  readonly summary: {
    readonly required: number;
    readonly executed: number;
    readonly passed: number;
  };
}

const extensionDescriptorContractSchema = z.strictObject({
  kind: z.literal('ExtensionDescriptor'),
  schemaVersion: z.literal(1),
  data: extensionDescriptorSchema,
});

export const generateExtensionDescriptorSchema = () =>
  generateContractSchema(
    'extension-descriptor',
    extensionDescriptorContractSchema,
  );

type Registration = Projector<unknown, unknown> | Validator<unknown>;

export interface ExtensionRegistry {
  readonly descriptors: readonly ExtensionDescriptor[];
  preflight(
    id: string,
    options: ExtensionRunOptions | ExtensionValidationOptions,
  ): void;
  project<Output>(
    id: string,
    input: unknown,
    options: ExtensionRunOptions,
  ): Promise<ExtensionProjection<Output>>;
  projectSync<Output>(
    id: string,
    input: unknown,
    options: ExtensionRunOptions,
  ): ExtensionProjection<Output>;
  validate(
    id: string,
    input: unknown,
    options: ExtensionValidationOptions,
  ): Promise<ValidationReport>;
  validateSync(
    id: string,
    input: unknown,
    options: ExtensionValidationOptions,
  ): ValidationReport;
}

function relativePath(path: string): boolean {
  return (
    !path.startsWith('/') &&
    !path.includes('\\') &&
    !/^[A-Za-z]:/.test(path) &&
    path.split('/').every((part) => part && part !== '.' && part !== '..')
  );
}

class MemoryExtensionStage implements ExtensionStage {
  readonly files = new Map<string, string | Uint8Array>();

  write(path: string, bytes: string | Uint8Array) {
    if (!relativePath(path))
      throw new Error(`EXTENSION_STAGE_PATH: invalid staged path ${path}`);
    const key = path.toLowerCase();
    const existing = this.files.get(key);
    if (existing !== undefined && existing !== bytes)
      throw new Error(`EXTENSION_STAGE_PATH: conflicting staged path ${path}`);
    this.files.set(key, bytes);
  }
}

export function createExtensionStage(): ExtensionStage {
  return new MemoryExtensionStage();
}

function unique(values: readonly string[], label: string, idValue: string) {
  if (new Set(values).size !== values.length)
    throw new Error(
      `EXTENSION_REGISTRY_${label}: duplicate value in ${idValue}`,
    );
}

function readDescriptor<K extends ExtensionKind>(
  descriptor: ExtensionDescriptor,
  kind: K,
) {
  const parsed = readVersionedContract(
    extensionDescriptorSchema,
    descriptor,
    'EXTENSION_REGISTRY_DESCRIPTOR',
  );
  if (parsed.kind !== kind)
    throw new Error(`EXTENSION_REGISTRY_KIND: ${parsed.id}`);
  return freezeContractData({ ...parsed, kind });
}

function validateDescriptors(
  registrations: readonly Registration[],
  conformance: readonly ExtensionConformance[],
) {
  const byId = new Map<string, Registration>();
  const outputPaths = new Map<string, string>();
  const stateGroups = new Map<string, string>();
  for (const extension of registrations) {
    const descriptor = extension.descriptor;
    if (byId.has(descriptor.id))
      throw new Error(`EXTENSION_REGISTRY_DUPLICATE: ${descriptor.id}`);
    if (
      descriptor.kind === 'validator' &&
      (descriptor.output.kind !== 'ValidationReport' ||
        descriptor.output.version !== '1')
    )
      throw new Error(
        `EXTENSION_REGISTRY_OUTPUT: ${descriptor.id} must produce ValidationReport@1`,
      );
    unique(descriptor.input.versions, 'INPUT_VERSION', descriptor.id);
    unique(descriptor.capabilities, 'CAPABILITY', descriptor.id);
    unique(descriptor.dependencies, 'DEPENDENCY', descriptor.id);
    unique(descriptor.stateGroups, 'STATE_GROUP', descriptor.id);
    const evidence = descriptor.capabilityEvidence.map(
      ({ capability }) => capability,
    );
    unique(evidence, 'CAPABILITY_EVIDENCE', descriptor.id);
    if (
      evidence.some(
        (capability) => !descriptor.capabilities.includes(capability),
      )
    )
      throw new Error(
        `EXTENSION_REGISTRY_FIXTURE: ${descriptor.id} has undeclared capability evidence`,
      );
    const verifiedFixtures = conformance.filter(
      ({ extensionId, implementationVersion }) =>
        extensionId === descriptor.id &&
        implementationVersion === descriptor.implementationVersion,
    );
    for (const capability of descriptor.capabilities) {
      const claim = descriptor.capabilityEvidence.find(
        (item) => item.capability === capability,
      );
      if (!claim)
        throw new Error(
          `EXTENSION_REGISTRY_FIXTURE: ${descriptor.id} lacks evidence for ${capability}`,
        );
      if (
        !verifiedFixtures.some(
          ({ fixtureId, fixtureVersion, capabilities }) =>
            fixtureId === claim.fixtureId &&
            fixtureVersion === claim.fixtureVersion &&
            capabilities.includes(capability),
        )
      )
        throw new Error(
          `EXTENSION_REGISTRY_FIXTURE: ${descriptor.id}@${descriptor.implementationVersion} has no conformance result for ${capability} from ${claim.fixtureId}@${claim.fixtureVersion}`,
        );
    }
    for (const path of descriptor.outputPaths) {
      if (!relativePath(path))
        throw new Error(`EXTENSION_REGISTRY_PATH: invalid path ${path}`);
      const key = path.toLowerCase();
      for (const [other, owner] of outputPaths) {
        if (
          other === key ||
          other.startsWith(`${key}/`) ||
          key.startsWith(`${other}/`)
        )
          throw new Error(
            `EXTENSION_REGISTRY_PATH: ${path} conflicts with ${other} owned by ${owner}`,
          );
      }
      outputPaths.set(key, descriptor.id);
    }
    for (const group of descriptor.stateGroups) {
      const previous = stateGroups.get(group);
      if (previous)
        throw new Error(
          `EXTENSION_REGISTRY_STATE_GROUP: ${group} owned by ${previous}`,
        );
      stateGroups.set(group, descriptor.id);
    }
    byId.set(descriptor.id, extension);
  }
  for (const { descriptor } of registrations)
    for (const dependency of descriptor.dependencies)
      if (!byId.has(dependency))
        throw new Error(
          `EXTENSION_REGISTRY_DEPENDENCY: ${descriptor.id} requires unknown ${dependency}`,
        );
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (idValue: string) => {
    if (visited.has(idValue)) return;
    if (visiting.has(idValue))
      throw new Error(`EXTENSION_REGISTRY_CYCLE: ${idValue}`);
    visiting.add(idValue);
    for (const dependency of byId.get(idValue)!.descriptor.dependencies)
      visit(dependency);
    visiting.delete(idValue);
    visited.add(idValue);
  };
  for (const { descriptor } of registrations) visit(descriptor.id);
  return byId;
}

export function checkExtensionCapabilities(
  descriptor: ExtensionDescriptor,
  required: readonly string[],
): {
  readonly missing: readonly string[];
  readonly evidenced: readonly string[];
} {
  unique(required, 'REQUIRED_CAPABILITY', descriptor.id);
  const declared = new Set(descriptor.capabilities);
  const evidence = new Set(
    descriptor.capabilityEvidence.map(({ capability }) => capability),
  );
  const missing: string[] = [];
  const evidenced: string[] = [];
  for (const capability of required)
    (declared.has(capability) && evidence.has(capability)
      ? evidenced
      : missing
    ).push(capability);
  return { missing, evidenced };
}

export class ExtensionCapabilityError extends Error {
  constructor(
    extensionId: string,
    readonly missingCapabilities: readonly string[],
    readonly affectedObligationIds: readonly string[],
  ) {
    super(
      `EXTENSION_CAPABILITY: ${extensionId} is missing ${missingCapabilities.join(', ')}` +
        (affectedObligationIds.length
          ? ` for obligations ${affectedObligationIds.join(', ')}`
          : ''),
    );
  }
}

function coverageRequirements<T extends CoverageRequirement>(
  required: readonly T[],
) {
  const requirements = new Map<string, T>();
  const owners = new Map<string, string>();
  for (const item of required) {
    if (requirements.has(item.id))
      throw new Error(`EXTENSION_COVERAGE: duplicate obligation ${item.id}`);
    requirements.set(item.id, item);
    const owner = owners.get(item.stateGroup);
    if (owner && owner !== item.ownerId)
      throw new Error(`EXTENSION_COVERAGE_OWNER: ${item.stateGroup}`);
    owners.set(item.stateGroup, item.ownerId);
  }
  return requirements;
}

function checkVerification(
  descriptor: ExtensionDescriptor,
  options: ExtensionRunOptions | ExtensionValidationOptions,
): ExtensionValidationRun {
  if (!('verification' in options))
    throw new Error(
      `EXTENSION_VALIDATION_RUN: ${descriptor.id} requires a plan and run ID`,
    );
  const { plan, runId, obligations } = options.verification;
  requireVerifiedPlan(plan);
  const planDigest = verificationPlanDigest(plan);
  const source = plan.source;
  if (
    !id.safeParse(runId).success ||
    options.input.digest !== planDigest ||
    options.provenance.planDigest !== planDigest ||
    options.provenance.modelId !== source.modelId ||
    options.provenance.sourceKind !== source.kind ||
    options.provenance.sourceDigest !==
      (source.kind === 'acceptance-suite'
        ? source.artifactDigest
        : source.modelDigest)
  )
    throw new Error(
      `EXTENSION_VALIDATION_RUN: ${descriptor.id} has a mismatched plan or run ID`,
    );
  if (
    plan.data.target &&
    (options.authorization?.allowed !== true ||
      options.authorization.scope !== plan.data.target)
  )
    throw new Error(
      `EXTENSION_AUTHORIZATION: ${descriptor.id} requires authorization for the selected target`,
    );
  const missing = plan.data.tasks.find(
    ({ required, applicability }) =>
      required && applicability === 'missing-input',
  );
  if (missing)
    throw new Error(
      `EXTENSION_REQUIRED_INPUT: ${missing.taskId}: ${missing.reason}`,
    );
  const assignments = coverageRequirements(obligations);
  for (const { id, ownerId, stateGroup } of obligations)
    if (
      ownerId !== descriptor.id ||
      !descriptor.stateGroups.includes(stateGroup)
    )
      throw new Error(
        `EXTENSION_COVERAGE_OWNER: ${id} is not assigned to ${descriptor.id}/${stateGroup}`,
      );
  const required = plan.data.tasks
    .filter(
      ({ required, applicability }) =>
        required && applicability !== 'not-applicable',
    )
    .flatMap(({ obligations }) => obligations);
  if (
    required.length !== assignments.size ||
    required.some((id) => !assignments.has(id))
  )
    throw new Error(
      'EXTENSION_COVERAGE: capability requirements must cover exactly the plan obligations',
    );
  return Object.freeze({ plan, runId, obligations });
}

function preflight(
  descriptor: ExtensionDescriptor,
  options: ExtensionRunOptions | ExtensionValidationOptions,
) {
  options.signal?.throwIfAborted();
  const input = readVersionedContract(
    extensionInputIdentitySchema,
    options.input,
    'EXTENSION_INPUT_IDENTITY',
  );
  const provenance = readVersionedContract(
    extensionProvenanceSchema,
    options.provenance,
    'EXTENSION_PROVENANCE',
  );
  if (
    descriptor.input.kind !== input.kind ||
    !descriptor.input.versions.includes(input.version)
  )
    throw new Error(
      `EXTENSION_INPUT_VERSION: ${descriptor.id} does not accept ${input.kind}@${input.version}`,
    );
  if (
    options.authorization
      ? options.authorization.allowed !== true
      : descriptor.requiresAuthorization
  )
    throw new Error(
      `EXTENSION_AUTHORIZATION: ${options.authorization?.reason ?? 'authorization required'}`,
    );
  const verification =
    descriptor.kind === 'validator'
      ? checkVerification(descriptor, options)
      : undefined;
  const obligations = verification?.obligations ?? [];
  const required = new Set(options.requiredCapabilities);
  for (const { requires } of obligations)
    for (const capability of requires) required.add(capability);
  const { missing } = checkExtensionCapabilities(descriptor, [...required]);
  if (missing.length) {
    const unsupported = new Set(missing);
    throw new ExtensionCapabilityError(
      descriptor.id,
      missing,
      obligations
        .filter(({ requires }) =>
          requires.some((capability) => unsupported.has(capability)),
        )
        .map(({ id }) => id),
    );
  }
  const { environment } = options;
  if (
    descriptor.environments.length &&
    (!environment ||
      !descriptor.environments.some(
        (requirement) =>
          requirement.kind === environment.kind &&
          requirement.versions.includes(environment.version) &&
          requirement.capabilities.every((capability) =>
            environment.capabilities.includes(capability),
          ),
      ))
  )
    throw new Error(
      `EXTENSION_ENVIRONMENT: ${descriptor.id} environment is not allowed`,
    );
  return {
    signal: options.signal ?? new AbortController().signal,
    input: Object.freeze(input),
    provenance: Object.freeze(provenance),
    environment,
    authorization:
      options.authorization && Object.freeze({ ...options.authorization }),
    verification,
  };
}

const projectionIdentitySchema = z.strictObject({
  kind: z.literal('ExtensionProjection'),
  schemaVersion: z.literal(1),
  descriptor: extensionDescriptorSchema.pick({
    id: true,
    implementationVersion: true,
    output: true,
  }),
  input: extensionInputIdentitySchema,
  provenance: extensionProvenanceSchema,
});

function projectionIdentity(
  descriptor: ExtensionDescriptor,
  { input, provenance }: Pick<ExtensionRunContext, 'input' | 'provenance'>,
  result: ExtensionProjection<unknown>,
) {
  const checked = readVersionedContract(
    projectionIdentitySchema,
    {
      kind: result?.kind,
      schemaVersion: result?.schemaVersion,
      descriptor: result?.descriptor,
      input: result?.input,
      provenance: result?.provenance,
    },
    'EXTENSION_PROJECTION_IDENTITY',
  );
  if (
    checked.descriptor.id !== descriptor.id ||
    checked.descriptor.implementationVersion !==
      descriptor.implementationVersion ||
    !equalJsonData(checked.descriptor.output, descriptor.output) ||
    !equalJsonData(checked.input, input) ||
    !equalJsonData(checked.provenance, provenance)
  )
    throw new Error(`EXTENSION_PROJECTION_IDENTITY: ${descriptor.id}`);
  return Object.freeze({ ...result, ...freezeContractData(checked) });
}

function validationIdentity(
  descriptor: ExtensionDescriptor,
  plan: VerificationPlan,
  runId: string,
  planDigest: string,
  output: unknown,
) {
  const report = readValidationReport(output, plan);
  if (
    report.data.validatorId !== descriptor.id ||
    report.data.implementationVersion !== descriptor.implementationVersion ||
    report.data.runId !== runId ||
    report.data.planDigest !== planDigest
  )
    throw new Error(
      `EXTENSION_VALIDATION_IDENTITY: ${descriptor.id} report belongs to a different validator or run`,
    );
  return report;
}

export function freezeCoverage(
  required: readonly CoverageRequirement[],
  results: readonly CoverageResult[],
): FrozenCoverage {
  const assignments = coverageRequirements(required);
  const resultIds = new Set<string>();
  let executed = 0;
  let passed = 0;
  for (const item of results) {
    const expected = assignments.get(item.id);
    if (
      resultIds.has(item.id) ||
      expected?.ownerId !== item.ownerId ||
      expected.stateGroup !== item.stateGroup
    )
      throw new Error(
        `EXTENSION_COVERAGE: result is not in the frozen set ${item.id}`,
      );
    resultIds.add(item.id);
    if (item.observation !== 'skipped' && item.observation !== 'missing')
      executed++;
    if (item.observation === 'passed') passed++;
  }
  if (resultIds.size !== assignments.size)
    throw new Error('EXTENSION_COVERAGE: report omitted a frozen obligation');
  return freezeContractData({
    required: required.map((item) => ({ ...item })),
    results: results.map((item) => ({ ...item })),
    summary: { required: required.length, executed, passed },
  });
}

export function createExtensionRegistry({
  projectors,
  validators,
  conformance,
}: {
  readonly projectors: readonly Projector<never, unknown>[];
  readonly validators: readonly Validator<never>[];
  readonly conformance: readonly ExtensionConformance[];
}): ExtensionRegistry {
  const registeredProjectors = projectors.map(({ descriptor, project }) => {
    if (typeof project !== 'function')
      throw new Error(
        'EXTENSION_REGISTRY_IMPLEMENTATION: project must be a function',
      );
    return Object.freeze({
      descriptor: readDescriptor(descriptor, 'projector'),
      project,
    });
  });
  const registeredValidators = validators.map(({ descriptor, validate }) => {
    if (typeof validate !== 'function')
      throw new Error(
        'EXTENSION_REGISTRY_IMPLEMENTATION: validate must be a function',
      );
    return Object.freeze({
      descriptor: readDescriptor(descriptor, 'validator'),
      validate,
    });
  });
  const registrations = [
    ...registeredProjectors,
    ...registeredValidators,
  ] as Registration[];
  const byId = validateDescriptors(registrations, conformance);
  function find(idValue: string, kind?: ExtensionKind) {
    const extension = byId.get(idValue);
    if (
      !extension ||
      (kind !== undefined && extension.descriptor.kind !== kind)
    )
      throw new Error(`EXTENSION_REGISTRY_UNKNOWN: ${idValue}`);
    return extension;
  }
  function begin<Kind extends ExtensionKind>(
    idValue: string,
    kind: Kind,
    options: ExtensionRunOptions | ExtensionValidationOptions,
  ) {
    const extension = find(idValue, kind) as Kind extends 'projector'
      ? Projector<unknown, unknown>
      : Validator<unknown>;
    const context = preflight(extension.descriptor, options);
    return {
      extension,
      context,
      stage: options.createStage?.() ?? createExtensionStage(),
    };
  }
  function sync<T>(value: T | Promise<T>, code: string, idValue: string): T {
    if (value instanceof Promise) throw new Error(`${code}: ${idValue}`);
    return value;
  }
  return Object.freeze({
    descriptors: Object.freeze(
      registrations.map(({ descriptor }) => descriptor),
    ),
    preflight(idValue, options) {
      preflight(find(idValue).descriptor, options);
    },
    async project<Output>(
      idValue: string,
      input: unknown,
      options: ExtensionRunOptions,
    ) {
      const { extension, context, stage } = begin(
        idValue,
        'projector',
        options,
      );
      const runContext = { ...context, stage: await stage };
      context.signal.throwIfAborted();
      const output = await extension.project(input, runContext);
      context.signal.throwIfAborted();
      return projectionIdentity(
        extension.descriptor,
        context,
        output,
      ) as ExtensionProjection<Output>;
    },
    projectSync<Output>(
      idValue: string,
      input: unknown,
      options: ExtensionRunOptions,
    ) {
      const { extension, context, stage } = begin(
        idValue,
        'projector',
        options,
      );
      const runContext = {
        ...context,
        stage: sync(stage, 'EXTENSION_STAGE_ASYNC', idValue),
      };
      context.signal.throwIfAborted();
      const output = sync(
        extension.project(input, runContext),
        'EXTENSION_PROJECTOR_ASYNC',
        idValue,
      );
      context.signal.throwIfAborted();
      return projectionIdentity(
        extension.descriptor,
        context,
        output,
      ) as ExtensionProjection<Output>;
    },
    async validate(
      idValue: string,
      input: unknown,
      options: ExtensionValidationOptions,
    ) {
      const { extension, context, stage } = begin(
        idValue,
        'validator',
        options,
      );
      const { plan, runId } = context.verification!;
      const runContext = { ...context, stage: await stage };
      context.signal.throwIfAborted();
      const output = await extension.validate(
        input,
        runContext,
        context.verification!,
      );
      context.signal.throwIfAborted();
      return validationIdentity(
        extension.descriptor,
        plan,
        runId,
        context.input.digest,
        output,
      );
    },
    validateSync(
      idValue: string,
      input: unknown,
      options: ExtensionValidationOptions,
    ) {
      const { extension, context, stage } = begin(
        idValue,
        'validator',
        options,
      );
      const { plan, runId } = context.verification!;
      const runContext = {
        ...context,
        stage: sync(stage, 'EXTENSION_STAGE_ASYNC', idValue),
      };
      context.signal.throwIfAborted();
      const output = sync(
        extension.validate(input, runContext, context.verification!),
        'EXTENSION_VALIDATOR_ASYNC',
        idValue,
      );
      context.signal.throwIfAborted();
      return validationIdentity(
        extension.descriptor,
        plan,
        runId,
        context.input.digest,
        output,
      );
    },
  } satisfies ExtensionRegistry);
}
