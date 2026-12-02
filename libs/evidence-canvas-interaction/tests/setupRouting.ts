/// <reference lib="dom" />

import { readFile } from 'node:fs/promises';
import { initCanvasRoutingRuntime } from '../src/engine/routerRuntime.js';

// In jsdom the browser loader is selected, but WASM lives on the test runner's disk.
const bytes = await readFile(
  new URL(import.meta.resolve('libavoid-js/libavoid.wasm')),
);
await initCanvasRoutingRuntime(await WebAssembly.compile(bytes));
