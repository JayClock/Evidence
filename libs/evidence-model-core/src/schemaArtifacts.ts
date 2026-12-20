import { versionedSchemaArtifacts } from '@evidence/schema';
import { generateSemanticResultSchema } from './model/semanticResult.js';
import {
  generateModelCheckEvaluationSchema,
  generateModelCheckSchema,
} from './validation/fmCheckSchema.js';

export const generateSchemaArtifacts = () =>
  versionedSchemaArtifacts(
    generateModelCheckSchema(),
    generateModelCheckEvaluationSchema(),
    generateSemanticResultSchema(),
  );
