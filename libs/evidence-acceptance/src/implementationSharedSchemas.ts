import { z } from 'zod';
import {
  contractDigestSchema,
  generateContractSchema,
  implementationOccurrenceSchema,
  implementationSeedSchema,
  implementationSliceKeySchema,
} from '@evidence/acceptance-compiler';

const name = z.string().min(1);
const names = z.array(name);
const status = z.union([z.int(), z.array(z.int())]);
const origin = z.strictObject({
  kind: z.literal('publication'),
  modelId: name,
  modelDigest: contractDigestSchema,
  policyDigest: contractDigestSchema,
  planDigest: contractDigestSchema,
});
export const protocolSchema = z.strictObject({
  kind: z.literal('ImplementationProtocol'),
  schemaVersion: z.literal(1),
  source: origin,
  data: z.strictObject({
    readOnlyPaths: names,
    avoidLoadingFullFiles: names,
    requestContextHeaders: z.strictObject({
      scheme: name,
      auth: names,
      asOf: z.string().nullable(),
    }),
    nativeOnlyChecks: names,
    credentials: name,
    problemDetails: z.strictObject({
      mediaType: name,
      fields: names,
      fieldErrors: name,
    }),
    pipelineOrder: z.array(
      z.strictObject({
        step: z.int().positive(),
        check: name,
        status,
        code: name.optional(),
        codes: names.optional(),
      }),
    ),
    hypermedia: z.strictObject({
      mediaType: name,
      actionContainer: name,
      curie: z.strictObject({ name, href: name, templated: z.boolean() }),
      invariants: names,
    }),
    backend: z.strictObject({
      immutability: name,
      instanceOwnership: name,
      exactArithmetic: name,
      monotonicClock: name,
      atomicity: name,
      contextBoundaries: name,
      httpCaching: name,
      flowIsolation: name,
    }),
  }),
});
export const domainResourcesSchema = z.strictObject({
  kind: z.literal('ImplementationDomainResources'),
  schemaVersion: z.literal(1),
  source: origin,
  data: z.strictObject({
    seeds: z.array(implementationSeedSchema),
    reset: name,
    bindingIndex: name,
    reads: z.array(
      z.strictObject({
        routeId: name,
        operationId: name,
        pointer: name,
        allowedRoles: names,
        sliceKey: implementationSliceKeySchema,
        occurrences: z.array(implementationOccurrenceSchema),
        derivedChecks: z.array(implementationOccurrenceSchema),
        navigation: z.array(
          z.strictObject({
            sourceRouteId: name,
            targetRouteId: name,
            rel: name,
            hrefTemplate: name.optional(),
            targetSliceKey: implementationSliceKeySchema.optional(),
          }),
        ),
      }),
    ),
  }),
});
export const triageSchema = z.strictObject({
  kind: z.literal('ImplementationTriage'),
  schemaVersion: z.literal(1),
  source: origin,
  data: z.strictObject({
    cases: z.array(
      z.strictObject({
        id: name,
        symptom: name,
        cause: name,
        fix: name,
        retest: name,
      }),
    ),
    lookup: name,
  }),
});

export const generateImplementationProtocolSchema = () =>
  generateContractSchema('implementation-protocol', protocolSchema);
export const generateImplementationDomainResourcesSchema = () =>
  generateContractSchema(
    'implementation-domain-resources',
    domainResourcesSchema,
  );
export const generateImplementationTriageSchema = () =>
  generateContractSchema('implementation-triage', triageSchema);
