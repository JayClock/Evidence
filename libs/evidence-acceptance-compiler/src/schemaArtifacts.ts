import { generateImplementationPlanSchema } from './implementation/implementationPlan.js';
import { generateInteractionSpecSchema } from './implementation/interactionSpec.js';
import { prettyCanonicalJson, contractSchemaArtifacts } from '@evidence/schema';
import { generateAcceptancePlanSchema } from './acceptancePlanSchema.js';
import { generateImplementationSliceSchema } from './implementation/implementationSliceSchema.js';
import { generateVerificationPlanSchema } from './verification/verificationPlan.js';
import { generateValidationReportSchema } from './verification/validationReport.js';
import { generateExtensionDescriptorSchema } from './extensionRegistry.js';
import {
  defaultProductInventory,
  generateDefaultProductInventorySchema,
} from './products/defaultProducts.js';

export const generateSchemaArtifacts = () => ({
  ...contractSchemaArtifacts(
    generateImplementationPlanSchema(),
    generateInteractionSpecSchema(),
    generateAcceptancePlanSchema(),
    generateImplementationSliceSchema(),
    generateVerificationPlanSchema(),
    generateValidationReportSchema(),
    generateExtensionDescriptorSchema(),
    generateDefaultProductInventorySchema(),
  ),
  'default-product-inventory.json': prettyCanonicalJson(
    defaultProductInventory,
  ),
});
