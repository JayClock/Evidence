import { createHash } from 'node:crypto';
import { prettyCanonicalJson as canonicalJson } from '@evidence-poc/evidence-schema';
import ajvPackage from 'ajv/package.json' with { type: 'json' };

import { API_PROJECTION_SCHEMA_TEXT } from '../schemas/apiProjectionSchema.js';
import { API_SCHEMA_TEXT } from '../schemas/apiSchema.js';
import { compareText } from '../shared/primitives.js';
import type { EvidenceApiSnapshot } from '../types.js';
import { deliveryFilesOf, type DeploymentInput } from './releaseFiles.js';

/**
 * The generated tree: one snapshot, its delivery files and an integrity manifest.
 */

/** The tool identity a manifest records. */
export const TOOL_NAME = 'evidence-api';

/** Projection contract version, written into every manifest it renders. */
export const TOOL_VERSION = '12.0.0';

const sha256 = (content: string): string =>
  createHash('sha256').update(content, 'utf8').digest('hex');

/** Every file a projection renders, in the order the manifest lists them. */
export const renderOutputs = (
  projection: EvidenceApiSnapshot,
  deployment?: DeploymentInput,
): Record<string, string> => {
  const outputs = Object.fromEntries(
    deliveryFilesOf(projection, deployment).map((file) => [
      file.path,
      file.content,
    ]),
  );

  const manifest = {
    schemaVersion: projection.schemaVersion,
    apiId: projection.apiId,
    tool: {
      name: TOOL_NAME,
      version: TOOL_VERSION,
      schemas: {
        'api.schema.json': sha256(API_SCHEMA_TEXT),
        'api-projection.schema.json': sha256(API_PROJECTION_SCHEMA_TEXT),
      },
    },
    runtime: {
      node: process.versions.node,
      dependencies: { ajv: ajvPackage.version },
    },
    inputs: projection.digests,
    outputs: Object.fromEntries(
      Object.entries(outputs)
        .sort(([left], [right]) => compareText(left, right))
        .map(([name, content]) => [
          name,
          {
            sha256: sha256(content),
            bytes: Buffer.byteLength(content, 'utf8'),
          },
        ]),
    ),
  };

  outputs['manifest.json'] = canonicalJson(manifest);

  return outputs;
};
