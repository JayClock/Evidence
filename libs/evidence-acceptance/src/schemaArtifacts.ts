import { contractSchemaArtifacts } from '@evidence/schema';
import {
  generateBrunoToolBindingSchema,
  generateImplementationDomainResourcesSchema,
  generateImplementationManifestSchema,
  generateImplementationProtocolSchema,
  generateImplementationTriageSchema,
  generateProjectionResultSchema,
} from './implementationContracts.js';

export const generateSchemaArtifacts = () =>
  contractSchemaArtifacts(
    generateBrunoToolBindingSchema(),
    generateImplementationDomainResourcesSchema(),
    generateImplementationManifestSchema(),
    generateImplementationProtocolSchema(),
    generateImplementationTriageSchema(),
    generateProjectionResultSchema(),
  );
