import { z } from 'zod';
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

  revision: z.int().nonnegative(),
  flowId: ref,
  target: ChainTargetSchema,
});
export const ChainInvokeSchema = z.strictObject({
  id: ChainSessionIdSchema,
  stepRef: ref,
  caseId: ref.optional(),
  roleRef: ref.optional(),
  prerequisite: z.literal(true).optional(),
});
export type ChainStartInput = z.infer<typeof ChainStartSchema>;
export type ChainTarget = z.infer<typeof ChainTargetSchema>;
export interface EvidenceChainDebugApi {
  startSession(input: ChainStartInput): Promise<ChainSnapshot>;
  invoke(
    input: z.infer<typeof ChainInvokeSchema>,
  ): Promise<{ receipt: CallReceipt; snapshot: ChainSnapshot }>;
  resetSession(id: string): Promise<ChainSnapshot>;
  stopSession(id: string): Promise<void>;
}

/** Opens a step in the drawer. Invocations remain a separate user action. */
export type ChainStepOpenIntent = {
  stepRef: string;
  sequence: number;
  routeId: string;
} & ({ mode: 'sample' | 'positive' } | { mode: 'negative'; caseId: string });
