import {
  prettyCanonicalJson,
  versionedSchemaArtifacts,
} from '@evidence/schema';
import { generateAcceptancePlanSchema } from './acceptancePlanSchema.js';
import { generateImplementationSliceSchema } from './implementationSliceSchema.js';
import { generateVerificationPlanSchema } from './verificationPlan.js';
import { generateValidationReportSchema } from './validationReport.js';
import { generateExtensionDescriptorSchema } from './extensionRegistry.js';
import {
  defaultProductInventory,
  generateDefaultProductInventorySchema,
} from './defaultProducts.js';

export const generateSchemaArtifacts = () => ({
  ...versionedSchemaArtifacts(
    generateAcceptancePlanSchema(),
    generateImplementationSliceSchema(),
    generateVerificationPlanSchema(),
    generateValidationReportSchema(),
    generateExtensionDescriptorSchema(),
    generateDefaultProductInventorySchema(),
  ),
  'default-product-inventory.v1.json': prettyCanonicalJson(
    defaultProductInventory,
  ),
});
