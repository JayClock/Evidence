import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverExamples, entityDirectory } from './example-workspaces.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const examples = join(root, 'examples');
const { workspaces } = discoverExamples(examples);
let requests = 0;
const issues = [];

for (const workspace of workspaces) {
  const dir = join(examples, workspace, entityDirectory);
  for (const file of readdirSync(dir, { withFileTypes: true })) {
    if (!file.isFile() || !file.name.endsWith('.json')) continue;
    const path = join(dir, file.name);
    const entity = JSON.parse(readFileSync(path, 'utf8'));
    const field = `${relative(root, path)}#fulfillmentAction`;
    if (
      entity.category === 'evidence' &&
      entity.kind === 'fulfillment_request'
    ) {
      requests++;
      if (
        typeof entity.fulfillmentAction !== 'string' ||
        !entity.fulfillmentAction.trim()
      )
        issues.push(`${field}: specify what the obligor is expected to do`);
    } else if ('fulfillmentAction' in entity) {
      issues.push(`${field}: only a fulfillment request may declare an action`);
    }
  }
}

if (!requests) issues.push('No active fulfillment requests were checked.');
if (issues.length) {
  console.error(issues.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`PASS: ${requests} fulfillment actions verified`);
}
