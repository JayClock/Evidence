import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  discoverExamples,
  entityDirectory,
  ingestionPlayground,
  modelManifest,
} from './example-workspaces.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const examples = join(root, 'examples');
// Use full paths relative to examples/, including for nested workflow revisions.
const counts = new Map([
  ['column-subscription', 64],
  ['commodity-rfp', 27],
  ['venue-booking-cancellation', 18],
  ['saas-usage-billing', 19],
  ['insurance-claim', 23],
  ['lab-testing-commission', 21],
  ['multi-channel-retail', 29],
  ['sprint-delivery', 12],
  ['video-vip-membership', 30],
  ['freight-dispatch', 32],
  ['home-renovation', 19],
  ['performance-agreement', 15],
  ['network', 24],
  ['outpatient-dispensing', 39],
  ['workflows/order-evolution/v1', 9],
  ['workflows/order-evolution/v2', 11],
]);
const englishSuffix = /[（(][^()（）]*[A-Za-z][^()（）]*[)）]$/u;
const block = (message) => {
  console.error(`BLOCKING: ${message}`);
  process.exitCode = 1;
};

function checkField(path, key, value, valid, forbidden, expected) {
  const field = `${path}#${key}`;
  const shown = JSON.stringify(value) ?? '<missing>';
  if (typeof value !== 'string' || value !== value.trim() || !valid(value)) {
    block(`${field}: expected ${expected}, got ${shown}`);
    return;
  }
  const term = value.match(forbidden)?.[0];
  if (term)
    block(
      `${field}: forbidden metamodel term ${JSON.stringify(term)} in ${shown}`,
    );
}

const validLabel = (label) =>
  /\p{Script=Han}/u.test(label) && !englishSuffix.test(label);
const validName = (name) =>
  /^[A-Za-z0-9 &/.-]+$/u.test(name) && /[A-Za-z]/.test(name);

function check(workspace) {
  const selected = workspace === undefined ? undefined : resolve(workspace);
  const { workspaces, workflowTopics } = discoverExamples(examples);
  const matches = (name) =>
    selected === undefined || selected === join(examples, name);
  const names = workspaces.filter(matches);

  for (const name of counts.keys()) {
    if (matches(name) && !workspaces.includes(name))
      block(`examples/${name}: missing ${modelManifest}`);
  }
  if (selected !== undefined && !names.length) {
    if (
      matches(ingestionPlayground) &&
      workflowTopics.includes(ingestionPlayground) &&
      !existsSync(join(examples, ingestionPlayground, entityDirectory))
    ) {
      console.log(
        `PASS: examples/${ingestionPlayground} has no model entities`,
      );
    } else if (!process.exitCode) {
      block(
        `--workspace must point to an active examples workspace; got ${JSON.stringify(workspace)}`,
      );
    }
    return;
  }

  let total = 0;
  const warnings = [];
  for (const name of names) {
    const expectedCount = counts.get(name);
    if (expectedCount === undefined)
      block(`examples/${name}: active workspace has no expected entity count`);
    const dir = join(examples, name, entityDirectory);
    let files;
    try {
      files = readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
        .map((entry) => entry.name)
        .sort();
    } catch (error) {
      block(`${relative(root, dir)}: ${error.message}`);
      continue;
    }
    total += files.length;
    if (expectedCount !== undefined && files.length !== expectedCount) {
      block(
        `${relative(root, dir)}: expected ${expectedCount} entity files, found ${files.length}`,
      );
    }

    for (const file of files) {
      const path = join(dir, file);
      const location = relative(root, path);
      let entity;
      try {
        entity = JSON.parse(readFileSync(path, 'utf8'));
      } catch (error) {
        block(
          `${relative(root, path)}: could not read entity JSON: ${error.message}`,
        );
        continue;
      }
      checkField(
        location,
        'label',
        entity?.label,
        validLabel,
        /角色|当事人|上下文|标的物/u,
        'a Chinese business label without an English suffix',
      );
      const name = entity?.name;
      checkField(
        location,
        'name',
        name,
        validName,
        /Role|Party|Context|Thing/iu,
        'an English business name',
      );
      if (typeof name === 'string') {
        const acronym = name.match(/\brfp\b/gi)?.find((word) => word !== 'RFP');
        if (acronym)
          warnings.push(
            `${location}#name\t${JSON.stringify(name)}\t${acronym} → RFP`,
          );
      }
    }
  }

  if (warnings.length) {
    console.warn(
      `WARNING: non-standard acronym casing\nField\tName\tSuggestion\n${warnings.join('\n')}`,
    );
  }
  if (!process.exitCode) console.log(`PASS: ${total} entities verified`);
}

try {
  const { values } = parseArgs({ options: { workspace: { type: 'string' } } });
  check(values.workspace);
} catch (error) {
  block(error.message);
}
