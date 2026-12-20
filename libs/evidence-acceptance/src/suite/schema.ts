import { z } from 'zod';
import {
  suiteProjectionSchema,
  suiteStepSchema,
  validateSuiteReferences,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';

export const suiteManifest = 'evidence-acceptance.json';

const manifest = z.strictObject({
  stepDefinitions: z.array(suiteStepSchema).nonempty(),
  projection: suiteProjectionSchema,
});

function readProjection(raw: unknown): SuiteProjection {
  const { projection, stepDefinitions } = manifest.parse(raw);
  return {
    ...projection,
    flows: projection.flows.map((flow) => ({
      ...flow,
      steps: flow.steps.map((index) => {
        const step = stepDefinitions[index];
        if (!step)
          throw new Error(`Missing acceptance step ${index} in ${flow.id}`);
        return structuredClone(step);
      }),
    })),
  };
}

export function parseSuite(text: string): SuiteProjection {
  return validateSuiteManifest(JSON.parse(text));
}

export function validateSuiteManifest(raw: unknown): SuiteProjection {
  const projection = readProjection(raw);
  validateSuiteReferences(projection);
  return projection;
}
