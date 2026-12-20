import { versionedSchemaArtifacts } from '@evidence/schema';
import { generateAcceptancePlanSchema } from './acceptancePlanSchema.js';
import { generateImplementationSliceSchema } from './implementationSliceSchema.js';
import { generateVerificationPlanSchema } from './verificationPlan.js';
import { generateValidationReportSchema } from './validationReport.js';

export const generateSchemaArtifacts = () =>
  versionedSchemaArtifacts(
    generateAcceptancePlanSchema(),
    generateImplementationSliceSchema(),
    generateVerificationPlanSchema(),
    generateValidationReportSchema(),
  );
