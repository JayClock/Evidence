import { AvoidLib, type Avoid } from 'libavoid-js';

export class CanvasRoutingRuntimeNotInitializedError extends Error {
  constructor() {
    super(
      'Initialize canvas routing with await initCanvasRoutingRuntime() before computing a layout.',
    );
    this.name = 'CanvasRoutingRuntimeNotInitializedError';
  }
}

let runtime: Avoid | undefined;
let initialization: Promise<void> | undefined;

/** Loads the routing WASM once, from a path, URL or precompiled module. */
export function initCanvasRoutingRuntime(
  wasm?: Parameters<typeof AvoidLib.load>[0],
): Promise<void> {
  initialization ??= (
    AvoidLib.avoidLib ? Promise.resolve() : AvoidLib.load(wasm)
  )
    .then(() => {
      runtime = AvoidLib.getInstance();
    })
    .catch((error: unknown) => {
      initialization = undefined;
      throw error;
    });
  return initialization;
}

export function isCanvasRoutingRuntimeReady(): boolean {
  return runtime !== undefined;
}

export function getAvoidInstance(): Avoid {
  if (!runtime) throw new CanvasRoutingRuntimeNotInitializedError();
  return runtime;
}
