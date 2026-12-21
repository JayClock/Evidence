import { z } from 'zod';
import { digestOf } from '@evidence/model-core';
import { contractDigestSchema } from '@evidence/schema';
import {
  implementationOccurrenceKey,
  implementationOccurrenceSchema,
  implementationSliceKeySchema,
  implementationSourceLocationSchema,
  type ImplementationOccurrence,
} from './implementationSliceSchema.js';
import { name } from './suiteProtocol.js';

export const interactionJsonPointerSchema = z
  .string()
  .regex(/^(?:\/(?:[^~]|~[01])*)?$/);

export const interactionSourceSummarySchema = z.strictObject({
  kind: z.enum(['model', 'story', 'acceptance', 'implementation']),
  ref: name,
  pointer: implementationSourceLocationSchema.shape.pointer.optional(),
  digest: contractDigestSchema.optional(),
});
export type InteractionSourceSummary = z.infer<
  typeof interactionSourceSummarySchema
>;

export const interactionIdSchema = z
  .string()
  .regex(/^interaction-[0-9a-f]{64}$/);
export const implementationTaskIdSchema = z
  .string()
  .regex(/^implementation-task-[0-9a-f]{64}$/);
export const clientObligationIdSchema = z
  .string()
  .regex(/^client-obligation-[0-9a-f]{64}$/);

export const interactionRefSchema = z.strictObject({
  interactionId: interactionIdSchema,
  sliceKey: implementationSliceKeySchema,
  occurrences: z.array(implementationOccurrenceSchema),
});
export type InteractionRef = z.infer<typeof interactionRefSchema>;
export type InteractionOccurrence = ImplementationOccurrence;

export const implementationResponsibilities = [
  'client',
  'service',
  'verification',
] as const;

export interface InteractionIdentity {
  sliceKey: string;
  action: string;
  roleRefs: readonly string[];
  branchRef?: string;
}

/** Adding an occurrence or editing its business values preserves the action identity. */
export function interactionId({
  sliceKey,
  action,
  roleRefs,
  branchRef,
}: InteractionIdentity): string {
  const digest = digestOf({
    sliceKey,
    action,
    roleRefs: [...roleRefs].sort(),
    ...(branchRef === undefined ? {} : { branchRef }),
  });
  return `interaction-${digest.slice('sha256:'.length)}`;
}

export interface ImplementationTaskIdentity {
  responsibility: (typeof implementationResponsibilities)[number];
  sliceKey: string;
  operationRefs: readonly string[];
  interactionRefs: readonly string[];
  occurrences: readonly ImplementationOccurrence[];
}

export function implementationTaskId({
  responsibility,
  sliceKey,
  operationRefs,
  interactionRefs,
  occurrences,
}: ImplementationTaskIdentity): string {
  const digest = digestOf({
    responsibility,
    sliceKey,
    operationRefs: [...operationRefs].sort(),
    interactionRefs: [...interactionRefs].sort(),
    occurrences: occurrences.map(implementationOccurrenceKey).sort(),
  });
  return `implementation-task-${digest.slice('sha256:'.length)}`;
}

export interface ClientObligationIdentity {
  interactionId: string;
  occurrence: ImplementationOccurrence;
  observer: string;
  observationRef: string;
}

export function clientObligationId({
  interactionId,
  occurrence: { flowId, occurrenceId },
  observer,
  observationRef,
}: ClientObligationIdentity): string {
  const digest = digestOf({
    interactionId,
    flowId,
    occurrenceId,
    observer,
    observationRef,
  });
  return `client-obligation-${digest.slice('sha256:'.length)}`;
}

export function indexByIdentity<T>(
  values: readonly T[],
  keyOf: (value: T) => string,
  code: string,
): Map<string, T> {
  const byId = new Map<string, T>();
  for (const value of values) {
    const key = keyOf(value);
    if (byId.has(key)) throw new Error(`${code}: duplicate ${key}`);
    byId.set(key, value);
  }
  return byId;
}

export function occurrenceKeys(
  occurrences: readonly ImplementationOccurrence[],
  code: string,
): Set<string> {
  const keys = new Set<string>();
  for (const occurrence of occurrences) {
    const key = implementationOccurrenceKey(occurrence);
    if (keys.has(key)) throw new Error(`${code}: duplicate occurrence ${key}`);
    keys.add(key);
  }
  return keys;
}

export function indexInteractionRefs(
  refs: readonly InteractionRef[],
  code: string,
) {
  const index = new Map<
    string,
    { sliceKey: string; occurrences: Set<string> }
  >();
  for (const { interactionId, sliceKey, occurrences } of refs) {
    if (index.has(interactionId))
      throw new Error(`${code}: duplicate ${interactionId}`);
    index.set(interactionId, {
      sliceKey,
      occurrences: occurrenceKeys(occurrences, code),
    });
  }
  return index;
}
