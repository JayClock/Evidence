import { z } from 'zod';
import { outputIdPattern } from '../shared/outputPaths.js';

const unitId = z
  .string()
  .max(255)
  .regex(outputIdPattern)
  .refine((id) => id !== 'deployment-topology.json', {
    message: 'Reserved deployment unit ID',
  })
  .meta({ not: { const: 'deployment-topology.json' } });
const references = z
  .array(z.string().min(1))
  .refine((refs) => new Set(refs).size === refs.length, {
    message: 'Duplicate reference',
  })
  .meta({ uniqueItems: true });

export const deploymentOverlaySchema = z
  .strictObject({
    schemaVersion: z.literal('1.0'),
    defaultUnit: unitId.optional(),
    units: z
      .array(
        z.strictObject({
          id: unitId,
          label: z.string().min(1).optional(),
          includeContexts: references.optional(),
          includeRoutes: references.optional(),
        }),
      )
      .min(1),
  })
  .meta({ $id: 'https://evidence.local/deployment-overlay/v1' });

export type DeploymentOverlay = z.infer<typeof deploymentOverlaySchema>;
