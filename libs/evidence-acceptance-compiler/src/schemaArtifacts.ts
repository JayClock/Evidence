import { generateInteractionAcceptancePlanSchema } from './interactionAcceptancePlan.js';
import { generateImplementationPlanSchema } from './implementationPlan.js';
import { generateInteractionSpecSchema } from './interactionSpec.js';
import { prettyCanonicalJson, contractSchemaArtifacts } from '@evidence/schema';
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
  ...contractSchemaArtifacts(
    generateInteractionAcceptancePlanSchema(),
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
