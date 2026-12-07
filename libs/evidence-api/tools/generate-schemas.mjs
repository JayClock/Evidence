import { writeFileSync } from 'node:fs';
import { generateSchemaArtifacts } from '../dist/schemas/schemaArtifacts.js';

for (const [file, content] of Object.entries(generateSchemaArtifacts())) {
  writeFileSync(new URL(`../schemas/${file}`, import.meta.url), content);
}
