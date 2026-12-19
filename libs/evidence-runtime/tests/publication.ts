import { vi } from 'vitest';
import { parseRequest, type Method } from '@evidence/protocol';
import { createRuntimeHost } from '../src/host.js';
import { Publication } from '../src/workspaceOwner.js';

export function fixture() {
  const notify = vi.fn<Parameters<typeof createRuntimeHost>[0]>();
  const host = createRuntimeHost(notify, { automated: true });
  let id = 0;
  const call = (method: Method, params: unknown) =>
    host.handle(
      parseRequest({ jsonrpc: '2.0', method, params, id: ++id }),
    ) as Promise<Record<string, unknown>>;
  return { notify, host, call };
}
export function pausePublication(inside = false) {
  const pause = Promise.withResolvers<void>();
  const reached = Promise.withResolvers<void>();
  const original = Publication.prototype.publish;
  vi.spyOn(Publication.prototype, 'publish').mockImplementationOnce(
    async function (this: Publication, commit) {
      const barrier = async () => {
        reached.resolve();
        await pause.promise;
      };
      if (inside)
        return original.call(this, async () => {
          await barrier();
          return commit();
        });
      await barrier();
      return original.call(this, commit);
    },
  );
  return { reached: reached.promise, resume: () => pause.resolve() };
}
