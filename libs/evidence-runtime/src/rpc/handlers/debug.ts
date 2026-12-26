import { randomUUID } from 'node:crypto';
import type { SessionHandlers, WorkspaceCall } from '../request.js';

function requireChain(call: WorkspaceCall, chainId: string) {
  const chain = call.session.chains.get(chainId);
  if (!chain || chain.revision !== call.snapshot.revision)
    throw Error('CHAIN_EXPIRED');
  return chain;
}

export const debugHandlers = {
  'debug.start': async (call, { params: { chainId, flowId, target } }) =>
    call.view(
      await call.session.chains.start(
        {
          rootPath: call.root,
          document: call.snapshot.document,
          id: chainId,
          flowId,
          target,
        },
        call.snapshot.revision,
        call.signal,
      ),
    ),
  'debug.stop': async (call, { params }) => {
    await call.session.chains.stop(params.chainId);
    return call.view({});
  },
  'debug.reset': async (call, { params }) =>
    call.view(await requireChain(call, params.chainId).session.reset()),
  'debug.invoke': (call, { params }) => {
    const { chainId, taskId, stepRef, roleRef, caseId, prerequisite } = params;
    const chain = requireChain(call, chainId);
    const { session, editor } = call;
    const { revision } = call.snapshot;
    return session.startTask(taskId, call.signal, async (signal) => {
      const result = await chain.session.invoke(
        { stepRef, roleRef, caseId, prerequisite },
        signal,
      );
      if (
        session.chains.get(chainId) !== chain ||
        editor.state().revision !== revision
      )
        throw Error('CHAIN_EXPIRED');
      return result;
    });
  },
  'debug.run': (call, { params: { taskId, flowId, target } }) =>
    call.session.startTask(taskId, call.signal, (signal) =>
      call.session.chains.run(
        {
          rootPath: call.root,
          document: call.snapshot.document,
          id: randomUUID(),
          flowId,
          target: target
            ? { mode: 'backend', baseUrl: target }
            : { mode: 'stub' },
        },
        signal,
      ),
    ),
} satisfies Partial<SessionHandlers>;
