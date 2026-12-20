import { mkdirSync, writeFileSync } from 'node:fs';
import { generateSchemaArtifacts } from '../dist/schemaArtifacts.js';

const directory = new URL('../schemas/', import.meta.url);
mkdirSync(directory, { recursive: true });
for (const [file, content] of Object.entries(generateSchemaArtifacts())) {
  writeFileSync(new URL(file, directory), content);
}
