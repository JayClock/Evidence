import { z } from 'zod';
import { implementationOccurrenceKey } from '@evidence/acceptance-compiler';
import {
  contractDigestSchema,
  contractSourceSchema,
  equalJsonData,
  freezeContractData,
  generateContractSchema,
  readContract,
  type ContractSource,
} from '@evidence/schema';

const id = z.string().min(1);
const jsonPointer = z.string().regex(/^(?:\/(?:[^~]|~[01])*)?$/);
const locator = z.union([
  z.strictObject({ testId: id }),
  z.strictObject({ label: id }),
]);
const nullableLocator = locator.nullable();

const buildIdentitySchema = z.strictObject({
  id,
  version: id,
  digest: contractDigestSchema,
});
const inputBindingSchema = z.strictObject({
  pointer: jsonPointer,
  locator: nullableLocator,
});
const observationBindingSchema = z.strictObject({
  pointer: jsonPointer,
  locator: nullableLocator,
  interpretation: z.enum(['integer', 'decimal-minor', 'text']).nullable(),
});
const interactionBindingSchema = z.strictObject({
  interactionId: id,
  flowId: id,
  occurrenceId: id,
  implementationTaskRef: id,
  clientObligationIds: z.array(id),
  action: nullableLocator,
  inputs: z.array(inputBindingSchema),
  observations: z.array(observationBindingSchema),
});
const bindingDataSchema = z.strictObject({
  specificationDigest: contractDigestSchema,
  platform: z.literal('web').nullable(),
  build: buildIdentitySchema.nullable(),
  ready: nullableLocator,
  identity: nullableLocator,
  bindings: z.array(interactionBindingSchema),
  emptyReason: id.optional(),
});

export const clientBindingSchema = z.strictObject({
  kind: z.literal('ClientBinding'),
  source: contractSourceSchema,
  data: bindingDataSchema,
});

const templateInteractionBindingSchema = z.strictObject({
  interactionId: id,
  flowId: id,
  occurrenceId: id,
  implementationTaskRef: id,
  clientObligationIds: z.array(id),
  action: z.null(),
  inputs: z.array(z.strictObject({ pointer: jsonPointer, locator: z.null() })),
  observations: z.array(
    z.strictObject({
      pointer: jsonPointer,
      locator: z.null(),
      interpretation: z.null(),
    }),
  ),
});
const templateDataSchema = z.strictObject({
  specificationDigest: contractDigestSchema,
  platform: z.null(),
  build: z.null(),
  ready: z.null(),
  identity: z.null(),
  bindings: z.array(templateInteractionBindingSchema),
  emptyReason: id.optional(),
});

export const clientBindingTemplateSchema = z.strictObject({
  kind: z.literal('ClientBindingTemplate'),
  source: contractSourceSchema,
  data: templateDataSchema,
});

export type ClientBinding = z.infer<typeof clientBindingSchema>;
export type ClientBindingTemplate = z.infer<typeof clientBindingTemplateSchema>;
export type ClientBindingSource = ContractSource;
export type ClientBindingBuildIdentity = z.infer<typeof buildIdentitySchema>;
export type ClientBindingLocator = z.infer<typeof locator>;
export type ClientInteractionBinding = z.infer<typeof interactionBindingSchema>;

export const generateClientBindingSchema = () =>
  generateContractSchema('client-binding', clientBindingSchema);
export const generateClientBindingTemplateSchema = () =>
  generateContractSchema(
    'client-binding-template',
    clientBindingTemplateSchema,
  );

export function readClientBinding(input: unknown): ClientBinding {
  return freezeContractData(
    readContract(clientBindingSchema, input, 'CLIENT_BINDING_SHAPE'),
  );
}

export function readClientBindingTemplate(
  input: unknown,
): ClientBindingTemplate {
  return freezeContractData(
    readContract(
      clientBindingTemplateSchema,
      input,
      'CLIENT_BINDING_TEMPLATE_SHAPE',
    ),
  );
}

export type ClientBindingDiagnosticCode =
  | 'TEMPLATE_NOT_EXECUTABLE'
  | 'MISSING_PLATFORM'
  | 'MISSING_BUILD'
  | 'MISSING_READY_LOCATOR'
  | 'MISSING_IDENTITY_LOCATOR'
  | 'MISSING_ACTION_LOCATOR'
  | 'MISSING_INPUT_LOCATOR'
  | 'MISSING_OBSERVATION_LOCATOR'
  | 'MISSING_OBSERVATION_INTERPRETATION'
  | 'MISSING_BINDING'
  | 'SPECIFICATION_MISMATCH'
  | 'BUILD_MISMATCH'
  | 'DUPLICATE_IDENTITY'
  | 'UNKNOWN_INTERACTION'
  | 'UNKNOWN_TASK'
  | 'UNKNOWN_OBLIGATION'
  | 'UNKNOWN_POINTER';

export interface ClientBindingDiagnostic {
  readonly code: ClientBindingDiagnosticCode;
  readonly path: string;
  readonly message: string;
}

export interface ClientBindingPreflightReport {
  readonly status: 'ready' | 'incomplete' | 'error';
  readonly diagnostics: readonly ClientBindingDiagnostic[];
}

export interface ClientBindingPreflightOptions {
  readonly build?: ClientBindingBuildIdentity;
  readonly selected?: ReadonlySet<string>;
}

function diagnostic(
  code: ClientBindingDiagnosticCode,
  path: string,
  message: string,
): ClientBindingDiagnostic {
  return { code, path, message };
}

function referenceKey(
  interactionId: string,
  flowId: string,
  occurrenceId: string,
): string {
  return JSON.stringify([interactionId, flowId, occurrenceId]);
}

function checkReferences(
  diagnostics: ClientBindingDiagnostic[],
  path: string,
  actual: readonly string[],
  expected: readonly string[],
  code: 'UNKNOWN_OBLIGATION' | 'UNKNOWN_POINTER',
) {
  const required = new Set(expected);
  if (new Set(actual).size !== actual.length)
    diagnostics.push(
      diagnostic('DUPLICATE_IDENTITY', path, 'duplicate binding reference'),
    );
  if (actual.some((value) => !required.has(value)))
    diagnostics.push(
      diagnostic(code, path, 'binding reference does not match the template'),
    );
  else if (actual.length < required.size)
    diagnostics.push(
      diagnostic(
        'MISSING_BINDING',
        path,
        'required binding reference is missing',
      ),
    );
}

function pushMissingEntryDiagnostics(
  diagnostics: ClientBindingDiagnostic[],
  binding: ClientBinding['data']['bindings'][number],
  index: number,
): void {
  const path = `/data/bindings/${index}`;
  if (binding.action === null)
    diagnostics.push(
      diagnostic(
        'MISSING_ACTION_LOCATOR',
        `${path}/action`,
        'action locator is missing',
      ),
    );
  binding.inputs.forEach((input, inputIndex) => {
    if (input.locator === null)
      diagnostics.push(
        diagnostic(
          'MISSING_INPUT_LOCATOR',
          `${path}/inputs/${inputIndex}/locator`,
          'input locator is missing',
        ),
      );
  });
  binding.observations.forEach((observation, observationIndex) => {
    if (observation.locator === null)
      diagnostics.push(
        diagnostic(
          'MISSING_OBSERVATION_LOCATOR',
          `${path}/observations/${observationIndex}/locator`,
          'observation locator is missing',
        ),
      );
    if (observation.interpretation === null)
      diagnostics.push(
        diagnostic(
          'MISSING_OBSERVATION_INTERPRETATION',
          `${path}/observations/${observationIndex}/interpretation`,
          'observation interpretation is missing',
        ),
      );
  });
}

/**
 * Preflights a client binding against its generated, stack-independent template.
 * The function only reads its inputs and never starts a client or changes data.
 */
export function preflightClientBinding(
  binding: ClientBinding | ClientBindingTemplate,
  template: ClientBindingTemplate,
  options: ClientBindingPreflightOptions = {},
): ClientBindingPreflightReport {
  const diagnostics: ClientBindingDiagnostic[] = [];
  if (binding.kind === 'ClientBindingTemplate') {
    diagnostics.push(
      diagnostic(
        'TEMPLATE_NOT_EXECUTABLE',
        '/kind',
        'ClientBindingTemplate cannot be executed',
      ),
    );
  }
  if (
    binding.data.specificationDigest !== template.data.specificationDigest ||
    !equalJsonData(binding.source, template.source)
  )
    diagnostics.push(
      diagnostic(
        'SPECIFICATION_MISMATCH',
        '/source',
        'binding does not belong to the authoritative interaction specification',
      ),
    );
  if (binding.data.platform === null && binding.kind === 'ClientBinding')
    diagnostics.push(
      diagnostic(
        'MISSING_PLATFORM',
        '/data/platform',
        'client platform is missing',
      ),
    );
  if (
    options.build &&
    binding.data.build !== null &&
    !equalJsonData(binding.data.build, options.build)
  )
    diagnostics.push(
      diagnostic(
        'BUILD_MISMATCH',
        '/data/build',
        'application build identity does not match',
      ),
    );
  if (binding.data.build === null && binding.kind === 'ClientBinding')
    diagnostics.push(
      diagnostic(
        'MISSING_BUILD',
        '/data/build',
        'application build identity is missing',
      ),
    );
  if (binding.data.ready === null)
    diagnostics.push(
      diagnostic(
        'MISSING_READY_LOCATOR',
        '/data/ready',
        'ready locator is missing',
      ),
    );
  if (binding.data.identity === null)
    diagnostics.push(
      diagnostic(
        'MISSING_IDENTITY_LOCATOR',
        '/data/identity',
        'identity locator is missing',
      ),
    );

  const expectedByKey = new Map<string, ClientInteractionBinding>();
  template.data.bindings.forEach((entry, index) => {
    const key = referenceKey(
      entry.interactionId,
      entry.flowId,
      entry.occurrenceId,
    );
    if (expectedByKey.has(key))
      diagnostics.push(
        diagnostic(
          'DUPLICATE_IDENTITY',
          `/data/bindings/${index}`,
          'template identity is repeated',
        ),
      );
    expectedByKey.set(key, entry);
  });
  const actualByKey = new Map<string, ClientInteractionBinding>();
  binding.data.bindings.forEach((entry, index) => {
    const path = `/data/bindings/${index}`;
    const key = referenceKey(
      entry.interactionId,
      entry.flowId,
      entry.occurrenceId,
    );
    if (actualByKey.has(key))
      diagnostics.push(
        diagnostic('DUPLICATE_IDENTITY', path, 'binding identity is repeated'),
      );
    actualByKey.set(key, entry);
    const expected = expectedByKey.get(key);
    if (!expected) {
      diagnostics.push(
        diagnostic(
          'UNKNOWN_INTERACTION',
          path,
          'binding identity is absent from the template',
        ),
      );
      return;
    }
    if (entry.implementationTaskRef !== expected.implementationTaskRef)
      diagnostics.push(
        diagnostic(
          'UNKNOWN_TASK',
          `${path}/implementationTaskRef`,
          'implementation task does not match',
        ),
      );
    checkReferences(
      diagnostics,
      `${path}/clientObligationIds`,
      entry.clientObligationIds,
      expected.clientObligationIds,
      'UNKNOWN_OBLIGATION',
    );
    for (const key of ['inputs', 'observations'] as const)
      checkReferences(
        diagnostics,
        `${path}/${key}`,
        entry[key].map(({ pointer }) => pointer),
        expected[key].map(({ pointer }) => pointer),
        'UNKNOWN_POINTER',
      );
    pushMissingEntryDiagnostics(diagnostics, entry, index);
  });
  expectedByKey.forEach((expected, key) => {
    if (
      options.selected &&
      !options.selected.has(implementationOccurrenceKey(expected))
    )
      return;
    if (!actualByKey.has(key))
      diagnostics.push(
        diagnostic(
          'MISSING_BINDING',
          '/data/bindings',
          `binding for ${expected.interactionId}/${expected.flowId}/${expected.occurrenceId} is missing`,
        ),
      );
  });
  if (binding.kind === 'ClientBinding' && expectedByKey.size === 0)
    diagnostics.push(
      diagnostic(
        'MISSING_BINDING',
        '/data/bindings',
        binding.data.emptyReason ??
          'the template contains no executable client scenario',
      ),
    );

  const errorCodes = new Set<ClientBindingDiagnosticCode>([
    'TEMPLATE_NOT_EXECUTABLE',
    'SPECIFICATION_MISMATCH',
    'BUILD_MISMATCH',
    'DUPLICATE_IDENTITY',
    'UNKNOWN_INTERACTION',
    'UNKNOWN_TASK',
    'UNKNOWN_OBLIGATION',
    'UNKNOWN_POINTER',
  ]);
  if (diagnostics.some(({ code }) => errorCodes.has(code)))
    return { status: 'error', diagnostics };
  if (diagnostics.length) return { status: 'incomplete', diagnostics };
  return { status: 'ready', diagnostics: [] };
}

export const clientBindingPointerSchema = jsonPointer;
export const clientBindingLocatorSchema = locator;
export const clientBindingBuildIdentitySchema = buildIdentitySchema;
export const clientBindingInteractionSchema = interactionBindingSchema;
