import { versionedSchemaArtifacts } from '@evidence/schema';
import {
  generateBrunoToolBindingSchema,
  generateImplementationDomainResourcesSchema,
  generateImplementationManifestSchema,
  generateImplementationProtocolSchema,
  generateImplementationTriageSchema,
  generateProjectionResultSchema,
  generatePublishedImplementationSliceSchema,
} from './implementationContracts.js';

export const generateSchemaArtifacts = () =>
  versionedSchemaArtifacts(
    generateBrunoToolBindingSchema(),
    generateImplementationDomainResourcesSchema(),
    generateImplementationManifestSchema(),
    generateImplementationProtocolSchema(),
    generateImplementationTriageSchema(),
    generateProjectionResultSchema(),
    generatePublishedImplementationSliceSchema(),
  );
