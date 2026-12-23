import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [project, entry = 'schemaArtifacts.js'] = process.argv.slice(2);
const { generateSchemaArtifacts } = await import(
  pathToFileURL(join(project, 'dist', entry))
);
const schemas = generateSchemaArtifacts();
const directory = join(project, 'schemas');
mkdirSync(directory, { recursive: true });
for (const [file, content] of Object.entries(schemas)) {
  writeFileSync(join(directory, file), content);
}
for (const file of readdirSync(directory)) {
  if (file.endsWith('.schema.json') && !Object.hasOwn(schemas, file)) {
    rmSync(join(directory, file));
  }
}
