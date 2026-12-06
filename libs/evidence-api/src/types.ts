import type { ModelDelivery } from './projection/modelDelivery.js';
import type { Diagnostic } from './diagnostics.js';

/** One model-driven contract for previews, exports and downstream consumers. */
export interface EvidenceApiSnapshot extends ModelDelivery {
  schemaVersion: '14.0';
  apiId: string;
  diagnostics: readonly Diagnostic[];
  digests: {
    model: string;
    checkReport?: string;
  };
  /** A projection is an authoring artifact, never a claim of release readiness. */
  mode: 'draft';
}
