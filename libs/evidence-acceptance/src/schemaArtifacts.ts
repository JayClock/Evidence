import {
  generateClientBindingTemplateSchema,
  generateClientBindingSchema,
} from './clientBinding.js';
import { contractSchemaArtifacts } from '@evidence/schema';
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
  contractSchemaArtifacts(
    generateClientBindingTemplateSchema(),
    generateClientBindingSchema(),
    generateBrunoToolBindingSchema(),
    generateImplementationDomainResourcesSchema(),
    generateImplementationManifestSchema(),
    generateImplementationProtocolSchema(),
    generateImplementationTriageSchema(),
    generateProjectionResultSchema(),
    generatePublishedImplementationSliceSchema(),
  );
