import { z } from 'zod';
import { apiProjectionSchema } from './apiProjectionSchema.js';
import { deploymentOverlaySchema } from './deploymentOverlaySchema.js';

export function generateSchemaArtifacts(): Record<string, string> {
  return Object.fromEntries(
    Object.entries({
      'api-projection.schema.json': apiProjectionSchema,
      'deployment-overlay.schema.json': deploymentOverlaySchema,
    }).map(([file, schema]) => [
      file,
      `${JSON.stringify(
        z.toJSONSchema(schema, {
          target: 'draft-2020-12',
          io: 'input',
          reused: 'ref',
        }),
        null,
        2,
      )}\n`,
    ]),
  );
}
