import { writeFileSync } from 'node:fs';
import { generateAcceptancePlanSchema } from '../dist/acceptancePlanSchema.js';
import { generateImplementationSliceSchema } from '../dist/implementationSliceSchema.js';

writeFileSync(
  new URL('../schemas/acceptance-plan.v1.schema.json', import.meta.url),
  `${JSON.stringify(generateAcceptancePlanSchema(), null, 2)}\n`,
);
writeFileSync(
  new URL('../schemas/implementation-slice.v1.schema.json', import.meta.url),
  `${JSON.stringify(generateImplementationSliceSchema(), null, 2)}\n`,
);
