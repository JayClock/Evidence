import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// Editor integration tests wait for debounced story and delivery projections.
configure({ asyncUtilTimeout: 3_000 });

// Use the desktop reference viewport when jsdom cannot measure the workspace.
window.innerWidth = 1440;

class ResizeObserverStub {
  constructor(private readonly callback: (entries: unknown[]) => void) {}

  observe(target: Element): void {
    this.callback([{ target, contentRect: { width: 1200, height: 640 } }]);
  }

  unobserve(): void {
    return undefined;
  }

  disconnect(): void {
    return undefined;
  }
}

if (!('ResizeObserver' in globalThis)) {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    value: ResizeObserverStub,
    configurable: true,
    writable: true,
  });
}
