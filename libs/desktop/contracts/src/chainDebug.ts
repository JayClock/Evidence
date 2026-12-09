import { z } from 'zod';
import {
  isDomainModelDocumentShape,
  type DomainModelDocument,
} from '@evidence/schema';
import type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/acceptance/chainSession';
export type {
  CallReceipt,
  ChainSnapshot,
} from '@evidence/acceptance/chainSession';

const ref = z.string().min(1).max(512);
export const ChainSessionIdSchema = z.uuid();
export const ChainTargetSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('stub') }),
  z.strictObject({
    mode: z.literal('backend'),
    baseUrl: z.string().min(1).max(2048),
    stubMap: z
      .record(z.uuid(), z.string().min(1).max(2048).nullable())
      .optional(),
  }),
]);
export const ChainStartSchema = z.strictObject({
  id: ChainSessionIdSchema,
  rootPath: z.string().min(1),
  document: z.custom<DomainModelDocument>(isDomainModelDocumentShape),
  flowId: ref,
  format: z.enum(['hal', 'hal-forms']),
  target: ChainTargetSchema,
});
export const ChainInvokeSchema = z.strictObject({
  id: ChainSessionIdSchema,
  stepRef: ref,
  caseId: ref.optional(),
  roleRef: ref.optional(),
});
export type ChainStartInput = z.infer<typeof ChainStartSchema>;
export type ChainTarget = z.infer<typeof ChainTargetSchema>;
export const ChainExportSchema = z.strictObject({
  id: ChainSessionIdSchema,
  format: z.enum(['bruno', 'arazzo']),
  save: z.boolean().optional(),
});
export type ChainExportInput = z.infer<typeof ChainExportSchema>;
export interface ChainExportResult {
  files: Readonly<Record<string, string>>;
  directory?: string;
}
export interface EvidenceChainDebugApi {
  exportSuite(input: ChainExportInput): Promise<ChainExportResult>;
  startSession(input: ChainStartInput): Promise<ChainSnapshot>;
  invoke(
    input: z.infer<typeof ChainInvokeSchema>,
  ): Promise<{ receipt: CallReceipt; snapshot: ChainSnapshot }>;
  resetSession(id: string): Promise<ChainSnapshot>;
  stopSession(id: string): Promise<void>;
}
