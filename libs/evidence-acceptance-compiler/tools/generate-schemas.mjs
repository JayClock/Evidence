import { writeFileSync } from 'node:fs';
import { generateAcceptancePlanSchema } from '../dist/acceptancePlanSchema.js';

writeFileSync(
  new URL('../schemas/acceptance-plan.v1.schema.json', import.meta.url),
  `${JSON.stringify(generateAcceptancePlanSchema(), null, 2)}\n`,
);
