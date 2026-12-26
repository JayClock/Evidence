/** Browser-safe wire contracts for implementation manifest, cards and Bruno bindings. */
export { validateImplementationSlice } from '@evidence/acceptance-compiler/implementation';
export {
  generateProjectionResultSchema,
  projectionResultSchema,
  readProjectionResult,
  type ProjectionResult,
} from './renderers/bruno/projectionResult.js';
export {
  brunoToolBindingSchema,
  generateBrunoToolBindingSchema,
  type BrunoToolBinding,
} from './renderers/bruno/packedBrunoBindings.js';
export {
  generateImplementationManifestSchema,
  implementationManifestSchema,
  lookupImplementationSlices,
  type ImplementationLookup,
  validateImplementationManifest,
  type ImplementationManifest,
} from './implementationManifest.js';
export {
  generateImplementationProtocolSchema,
  generateImplementationDomainResourcesSchema,
  generateImplementationTriageSchema,
} from './implementationSharedSchemas.js';
