import {
  AgentTurnFocusSchema,
  CanvasSelectionSchema,
  FollowUpsSchema,
  ReviewProposalSchema,
  StoryAnswerSourceSchema,
} from './agent.js';
import { z } from 'zod';
import {
  businessCounterexampleName,
  businessExpectationSchema,
} from './storyCounterexamples.js';
import {
  implementationQuerySchema,
  workspaceConfigSchema,
} from '@evidence/delivery-contracts';

export {
  businessCounterexampleSchema,
  businessRegressionSetSchema,
  type BusinessCounterexample,
  type BusinessExpectation,
  type BusinessRegressionResult,
  type SaveBusinessCounterexample,
} from './storyCounterexamples.js';

export const VERSION = { major: 3, minor: 0 } as const;
export const MAX_FRAME_BYTES = 4 * 1024 * 1024;
export const MAX_HEADER_BYTES = 1024;
export const HANDSHAKE_TIMEOUT_MS = 5000;
export const MAX_CHUNKS = 128;
export const CHUNK_BYTES = 1024 * 1024;
const id = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => value === value.trim());
const counter = z.int().nonnegative();
const jsonObject = z.record(z.string(), z.json());
const version = z.strictObject({ major: counter, minor: counter });
export const isCurrentVersion = (value: z.infer<typeof version>) =>
  value.major === VERSION.major && value.minor === VERSION.minor;
const session = { sessionId: id };
const mutation = { ...session, expectedRevision: counter, operationId: id };
const query = {
  ...session,
  revision: counter,
  asOf: z.iso.datetime().optional(),
};
const flow = { ...query, flowId: id };
const empty = z.strictObject({});
const task = { ...session, taskId: id };
const path = z
  .string()
  .min(1)
  .max(32768)
  .refine((s) => !s.includes('\0'));
// Debugging also targets loopback, private IPs and service names without a public suffix.
const target = z
  .string()
  .max(2048)
  .refine((value) => {
    if (
      value !== value.trim() ||
      value.includes('?') ||
      value.includes('#') ||
      value.includes(String.fromCharCode(92)) ||
      !/^https?:[/][/]/i.test(value)
    )
      return false;
    try {
      const url = new URL(value);
      return !!url.hostname && !url.username && !url.password;
    } catch {
      return false;
    }
  }, 'Expected an HTTP(S) service URL without credentials, query or fragment');
export const parameters = {
  initialize: z.strictObject({ version, buildId: id.optional() }),
  shutdown: empty,
  'workspace.open': z.strictObject({
    root: path,
    readOnly: z.boolean().optional(),
    deferInitialArtifacts: z.boolean().optional(),
  }),
  'workspace.create': z.strictObject({
    root: path.optional(),
    name: id,
    modelId: id.optional(),
    createDirectory: z.boolean().optional(),
    templateId: id.optional(),
  }),
  'workspace.saveCopy': z.strictObject({ ...mutation, destination: path }),
  'workspace.saveDraft': z.strictObject({ ...mutation, destination: path }),
  'workspace.settings': z.strictObject(session),
  'workspace.configure': z.strictObject({
    ...mutation,
    configRevision: id,
    config: workspaceConfigSchema,
  }),
  'workspace.status': z.strictObject(session),
  'workspace.regenerate': z.strictObject(mutation),
  'mcp.read': z.strictObject({ ...session, request: jsonObject }),
  'mcp.write': z.strictObject({
    ...mutation,
    request: jsonObject,
    mcpOperationId: z.uuid().optional(),
    trackOperation: z.literal(true).optional(),
  }),
  'sensors.run': z.strictObject({ ...query, scope: z.array(id).optional() }),
  'sensors.latest': z.strictObject(session),
  'agent.state': z.strictObject(session),
  'agent.warm': z.strictObject(session),
  'agent.reset': z.strictObject(session),
  'agent.configure': z.strictObject({
    ...session,
    configId: id,
    value: z.union([id, z.boolean()]),
  }),
  'agent.selection': z.strictObject({
    ...session,
    selection: CanvasSelectionSchema,
  }),
  'workspace.snapshot': z.strictObject(session),
  'workspace.flush': z.strictObject(session),
  'workspace.detach': z.strictObject({
    ...session,
    discard: z.boolean().optional(),
  }),
  'workspace.close': z.strictObject({
    ...session,
    discard: z.boolean().optional(),
  }),
  'model.apply': z.strictObject({
    ...mutation,
    operator: id,
    input: jsonObject,
  }),
  'model.undo': z.strictObject(mutation),
  'model.redo': z.strictObject(mutation),
  'checkpoint.create': z.strictObject(mutation),
  'checkpoint.restore': z.strictObject({
    ...mutation,
    checkpointId: id,
    position: z.enum(['before', 'after']).optional(),
  }),
  'assumption.resolve': z.strictObject({ ...mutation, input: jsonObject }),
  'check.run': z.strictObject({
    ...query,
    scope: z.array(id).optional(),
    strict: z.boolean().optional(),
  }),
  'model.compile': z.strictObject(query),
  'model.inspect': z.strictObject(query),
  'model.lineage': z.strictObject(query),
  'story.compare': z.strictObject({
    ...flow,
    variantId: id.optional(),
    checkpointId: id.optional(),
  }),
  'story.reviewChanges': z.strictObject({
    ...query,
    baseline: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('opening') }),
      z.strictObject({ kind: z.literal('published') }),
      z.strictObject({
        kind: z.literal('checkpoint'),
        checkpointId: id,
        position: z.enum(['before', 'after']),
      }),
    ]),
  }),
  'story.deleteImpact': z.strictObject({
    ...query,
    storyId: id,
    recycleDomainRefs: z.array(id).optional(),
    deleteJourneys: z.boolean().optional(),
    cascade: z.boolean().optional(),
  }),
  'story.step': z.strictObject({ ...flow, stepRef: id }),
  'story.read': z.strictObject({ ...session, revision: counter, flowId: id }),
  'story.syncReads': z.strictObject(mutation),
  'story.simulate': z.strictObject({ ...flow, changes: jsonObject }),
  'story.counterexamples': z.strictObject(query),
  'story.saveCounterexample': z.strictObject({
    ...flow,
    stepRef: id,
    triggerId: id,
    name: businessCounterexampleName,
    expected: businessExpectationSchema,
  }),
  'story.runCounterexamples': z.strictObject({
    ...query,
    id: z.uuid().optional(),
  }),
  'journey.run': z.strictObject(flow),
  'delivery.preview': z.strictObject(query),
  'delivery.context': z.strictObject({
    ...query,
    ...implementationQuerySchema.shape,
  }),
  'delivery.verify': z.strictObject({
    ...query,
    strict: z.boolean().optional(),
  }),
  'delivery.export': z.strictObject({
    ...mutation,
    confirmRemoval: id.optional(),
  }),
  'delivery.diff': z.strictObject(query),
  'acceptance.run': z.strictObject({
    ...query,
    ...task,
    target,
    scope: id.optional(),
  }),
  'debug.start': z.strictObject({
    ...flow,
    chainId: z.uuid(),
    target: z.discriminatedUnion('mode', [
      z.strictObject({ mode: z.literal('stub') }),
      z.strictObject({
        mode: z.literal('backend'),
        baseUrl: target,
        stubMap: z.record(z.uuid(), target.nullable()).optional(),
      }),
    ]),
  }),
  'debug.invoke': z.strictObject({
    ...query,
    ...task,
    chainId: z.uuid(),
    stepRef: id,
    roleRef: id.optional(),
    caseId: id.optional(),
    prerequisite: z.literal(true).optional(),
  }),
  'debug.reset': z.strictObject({ ...query, chainId: z.uuid() }),
  'debug.stop': z.strictObject({ ...session, chainId: z.uuid() }),
  'debug.run': z.strictObject({ ...flow, ...task, target: target.optional() }),
  'agent.start': z.strictObject({
    ...mutation,
    ...task,
    prompt: z.string().min(1),
    retryOfTurnId: z.uuid().optional(),
    focus: AgentTurnFocusSchema.optional(),
  }),
  'agent.reply': z.strictObject({
    ...mutation,
    ...task,
    message: z.string().min(1),
    focus: AgentTurnFocusSchema.optional(),
  }),
  'agent.cancel': z.strictObject(task),
  'agent.reviewDiscard': z.strictObject({ ...session, previewId: z.uuid() }),
  'task.cancel': z.strictObject(task),
  'approval.resolve': z.strictObject({
    ...task,
    ...mutation,
    approvalId: id,
    allow: z.boolean(),
  }),
  'events.resume': z.strictObject({ ...session, after: counter }),
};
export type Method = keyof typeof parameters;
export type Params<M extends Method> = z.infer<(typeof parameters)[M]>;
export const methods = Object.keys(parameters) as Method[];
const method = z.enum(methods);
const rpc = z.literal('2.0');
export const requestId = z.union([counter, id]);
export type Request = {
  [M in Method]: { method: M; params: Params<M> };
}[Method];
export function parseRequest(methodName: string, params: unknown): Request {
  const name = method.parse(methodName);
  return { method: name, params: parameters[name].parse(params) } as Request;
}
export const handshake = z.strictObject({
  version,
  buildId: id,
  capabilities: z.array(method),
  maxFrameBytes: z.int().positive().max(MAX_FRAME_BYTES),
});
export const state = z
  .strictObject({
    ...session,
    revision: counter,
    persistedRevision: counter,
    sourceDigest: id,
    readOnly: z.boolean(),
  })
  .refine((v) => v.persistedRevision <= v.revision);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const identity = {
  sourceDigest: z.string().regex(/^sha256:[0-9a-f]{64}$/),
  configDigest: digest,
  suiteDigest: digest,
};
const acceptanceSide = z.discriminatedUnion('contractMode', [
  z.strictObject({
    ...identity,
    contractMode: z.literal('published'),
    contractDigest: digest,
  }),
  z.strictObject({ ...identity, contractMode: z.literal('manifest') }),
]);
export const acceptanceIdentity = z
  .strictObject({
    version: z.literal(1),
    current: acceptanceSide,
    baseline: acceptanceSide.optional(),
    executedSide: z.enum(['current', 'baseline']),
    selectionDigest: digest,
  })
  .refine((v) => v.executedSide === 'current' || !!v.baseline);
export type AcceptanceIdentity = z.infer<typeof acceptanceIdentity>;
export type DevelopmentStatus =
  | { error: string }
  | {
      types: readonly string[];
      mock: readonly string[];
      flows: readonly string[];
      unsupported: readonly {
        flowId: string;
        occurrenceId: string;
        reason: string;
      }[];
      stale: boolean;
    };
export const acceptanceInputCode = z.enum([
  'ACCEPTANCE_INPUT_STALE',
  'ACCEPTANCE_INPUT_INVALID',
  'ACCEPTANCE_INPUT_CHANGED',
  'ACCEPTANCE_INPUT_MISSING',
]);
export type AcceptanceInputCode = z.infer<typeof acceptanceInputCode>;
export const event = z
  .strictObject({
    jsonrpc: rpc,
    method: z.literal('event'),
    params: z.strictObject({
      ...session,
      seq: z.int().positive(),
      revision: counter,
      taskId: id.optional(),
      type: z.enum([
        'applied',
        'artifacts',
        'persistence',
        'agentState',
        'persisted',
        'delivered',
        'conflict',
        'progress',
        'approval',
        'completed',
        'cancelled',
        'failed',
      ]),
      data: jsonObject,
    }),
  })
  .refine(({ params: { type, data, taskId, revision } }) => {
    if ('followUps' in data) {
      const group = FollowUpsSchema.safeParse(data.followUps);
      if (
        type !== 'completed' ||
        !group.success ||
        group.data.requestId !== taskId ||
        group.data.revision !== revision ||
        'storyAnswerSource' in data === 'reviewProposal' in data ||
        'proofOutcome' in data ||
        'checkpointId' in data
      )
        return false;
    }
    if ('storyAnswerSource' in data) {
      const source = StoryAnswerSourceSchema.safeParse(data.storyAnswerSource);
      if (
        type !== 'completed' ||
        !taskId ||
        !source.success ||
        source.data.revision !== revision
      )
        return false;
    }
    if ('reviewProposal' in data) {
      const proposal = ReviewProposalSchema.safeParse(data.reviewProposal);
      if (
        type !== 'completed' ||
        !proposal.success ||
        ('followUps' in data &&
          (proposal.data.preview ||
            !['clarify', 'explain'].includes(proposal.data.suggestion.kind))) ||
        proposal.data.requestId !== taskId ||
        proposal.data.revision !== revision
      )
        return false;
    }
    if (type === 'completed' && 'suites' in data && 'input' in data)
      return !!taskId && acceptanceIdentity.safeParse(data.input).success;
    if (
      type === 'failed' &&
      typeof data.code === 'string' &&
      data.code.startsWith('ACCEPTANCE_INPUT_')
    )
      return !!taskId && acceptanceInputCode.safeParse(data.code).success;
    return true;
  });
export const errorData = z.strictObject({
  code: id,
  retryable: z.boolean(),
  correlationId: id,
  currentRevision: counter.optional(),
});
export const receipt = z.strictObject({
  ...session,
  revision: counter,
  operationId: id,
  checkpointId: id.optional(),
  data: jsonObject.optional(),
});
export const projection = z.strictObject({
  ...session,
  revision: counter,
  sourceDigest: id,
  data: jsonObject,
});
export const replay = z.strictObject({
  events: z.array(event),
  snapshotRequired: z.boolean(),
  seq: counter,
});
export const transferId = z.uuid();
export const transfer = z.strictObject({
  transferId,
  ...session,
  revision: counter,
  count: z.int().min(2).max(MAX_CHUNKS),
  sha256: digest,
});
export const chunk = transfer
  .extend({
    index: counter,
    content: z
      .base64()
      .min(4)
      .max(4 * Math.ceil(CHUNK_BYTES / 3)),
  })
  .refine((v) => v.index < v.count);
const taskReceipt = z.strictObject({ ...task, accepted: z.boolean() });
export type RpcResult = z.infer<typeof jsonObject>;
export function parseResult(input: unknown, request: Request) {
  const result = jsonObject.parse(input);
  if (request.method === 'initialize') {
    const hello = handshake.parse(result);
    if (!isCurrentVersion(hello.version))
      throw Error('PROTOCOL_VERSION_MISMATCH');
    if (request.params.buildId && hello.buildId !== request.params.buildId)
      throw Error('BUILD_MISMATCH');
  } else if (
    request.method === 'workspace.open' ||
    request.method === 'workspace.create' ||
    request.method === 'workspace.flush'
  ) {
    state.parse(result);
  } else if (
    request.method === 'shutdown' ||
    request.method === 'workspace.detach' ||
    request.method === 'workspace.close'
  ) {
    empty.parse(result);
  } else if (request.method === 'events.resume') {
    const resumed = replay.parse(result);
    if (
      resumed.events.some(
        (item) => item.params.sessionId !== request.params.sessionId,
      )
    )
      throw Error('Session ID mismatch');
  } else if ('operationId' in request.params) {
    const acknowledged = receipt.parse(result);
    if (acknowledged.operationId !== request.params.operationId)
      throw Error('Operation ID mismatch');
    if (
      'taskId' in request.params &&
      acknowledged.data?.taskId !== request.params.taskId
    )
      throw Error('Task ID mismatch');
  } else if ('taskId' in request.params) {
    if (taskReceipt.parse(result).taskId !== request.params.taskId)
      throw Error('Task ID mismatch');
  } else {
    const projected = projection.parse(result);
    if (
      'revision' in request.params &&
      projected.revision !== request.params.revision
    )
      throw Error('Revision mismatch');
  }
  if (
    'sessionId' in request.params &&
    'sessionId' in result &&
    result.sessionId !== request.params.sessionId
  )
    throw Error('Session ID mismatch');
  return result;
}
