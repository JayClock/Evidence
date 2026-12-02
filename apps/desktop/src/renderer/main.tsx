import { initCanvasRoutingRuntime } from '@evidence-poc/evidence-canvas-interaction';
import libavoidWasmUrl from 'libavoid-js/libavoid.wasm?url';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App';
import './styles.css';

const container = document.getElementById('root');

if (container === null) {
  throw new Error('Renderer root element is missing.');
}

await initCanvasRoutingRuntime(libavoidWasmUrl);

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
