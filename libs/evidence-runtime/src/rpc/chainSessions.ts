import type { ChainDebugSession } from '@evidence/acceptance/chainSession';
import { startChainDebug } from '../chainDebugService.js';

type ChainInput = Parameters<typeof startChainDebug>[0];
type Chain = {
  controller: AbortController;
  revision: number;
  session: ChainDebugSession;
};

export class ChainSessions {
  private readonly chains = new Map<string, Chain>();

  constructor(
    private readonly resolveProfiles: () => Parameters<
      typeof startChainDebug
    >[2],
  ) {}

  get(id: string) {
    return this.chains.get(id);
  }

  async start(input: ChainInput, revision: number, signal?: AbortSignal) {
    if (this.chains.has(input.id) || this.chains.size >= 8)
      throw Error('CHAIN_LIMIT');
    const controller = new AbortController();
    const chainSignal = signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal;
    const session = await startChainDebug(
      input,
      chainSignal,
      this.resolveProfiles(),
    );
    if (chainSignal.aborted) {
      await session.close();
      chainSignal.throwIfAborted();
    }
    this.chains.set(input.id, { session, controller, revision });
    return session.snapshot();
  }

  async stop(id: string) {
    const chain = this.chains.get(id);
    if (!chain) return;
    this.chains.delete(id);
    chain.controller.abort();
    await chain.session.close();
  }

  async close() {
    for (const id of this.chains.keys()) await this.stop(id);
  }

  async run(input: ChainInput, signal: AbortSignal) {
    const chain = await startChainDebug(input, signal, this.resolveProfiles());
    try {
      return { snapshot: chain.snapshot() };
    } finally {
      await chain.close();
    }
  }
}
