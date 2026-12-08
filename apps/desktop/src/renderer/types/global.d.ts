import type { EvidenceDesktopApi } from '@evidence/desktop-contracts/ipc';

declare global {
  interface Window {
    evidenceAPI: EvidenceDesktopApi;
  }
}

export {};
