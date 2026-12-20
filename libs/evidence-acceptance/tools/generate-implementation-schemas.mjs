import { mkdirSync, writeFileSync } from 'node:fs';
import {
  generateBrunoToolBindingSchema,
  generateImplementationDomainResourcesSchema,
  generateImplementationManifestSchema,
  generateImplementationProtocolSchema,
  generateImplementationTriageSchema,
  generatePublishedImplementationSliceSchema,
} from '../dist/index.js';

const directory = new URL('../schemas/', import.meta.url);
mkdirSync(directory, { recursive: true });
for (const generate of [
  generateBrunoToolBindingSchema,
  generateImplementationDomainResourcesSchema,
  generateImplementationManifestSchema,
  generateImplementationProtocolSchema,
  generateImplementationTriageSchema,
  generatePublishedImplementationSliceSchema,
]) {
  const schema = generate();
  const [name, version] = new URL(schema.$id).pathname.split('/').slice(-2);
  writeFileSync(
    new URL(`${name}.${version}`, directory),
    `${JSON.stringify(schema, null, 2)}\n`,
  );
}
