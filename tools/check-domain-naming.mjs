import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('..', import.meta.url));
const examples = join(root, 'examples');
const entityPath = '.evidence/model/entities';
const counts = new Map([
  ['column-subscription', 62],
  ['commodity-rfp', 27],
  ['home-renovation', 23],
  ['multi-channel-retail', 29],
  ['sprint-delivery', 12],
  ['video-vip-membership', 30],
  ['freight-dispatch', 32],
  ['performance-agreement', 15],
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
  const names = [...counts.keys()].filter(
    (name) => selected === undefined || selected === join(examples, name),
  );
  if (!names.length) {
    block(
      `--workspace must point to an active examples workspace; got ${JSON.stringify(workspace)}`,
    );
    return;
  }

  if (selected === undefined) {
    for (const entry of readdirSync(examples, { withFileTypes: true })) {
      if (
        entry.isDirectory() &&
        !counts.has(entry.name) &&
        existsSync(join(examples, entry.name, entityPath))
      ) {
        block(
          `examples/${entry.name}: active workspace has no expected entity count`,
        );
      }
    }
  }

  let total = 0;
  const warnings = [];
  for (const name of names) {
    const dir = join(examples, name, entityPath);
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
    if (files.length !== counts.get(name)) {
      block(
        `${relative(root, dir)}: expected ${counts.get(name)} entity files, found ${files.length}`,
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
