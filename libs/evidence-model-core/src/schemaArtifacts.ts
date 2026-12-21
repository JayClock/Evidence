import { contractSchemaArtifacts } from '@evidence/schema';
import { generateSemanticResultSchema } from './model/semanticResult.js';
import {
  generateModelCheckEvaluationSchema,
  generateModelCheckSchema,
} from './validation/fmCheckSchema.js';

export const generateSchemaArtifacts = () =>
  contractSchemaArtifacts(
    generateModelCheckSchema(),
    generateModelCheckEvaluationSchema(),
    generateSemanticResultSchema(),
  );
