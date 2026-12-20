import { z } from 'zod';
import { versionedSchemaArtifacts } from '@evidence/schema';
import { apiProjectionSchema } from './apiProjectionSchema.js';
import {
  generateApiContractSchema,
  generateOpenApiOperationBindingsSchema,
} from '../openapi/apiContract.js';

export function generateSchemaArtifacts(): Record<string, string> {
  return {
    ...versionedSchemaArtifacts(
      generateApiContractSchema(),
      generateOpenApiOperationBindingsSchema(),
    ),
    ...Object.fromEntries(
      Object.entries({
        'api-projection.schema.json': apiProjectionSchema,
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
    ),
  };
}
