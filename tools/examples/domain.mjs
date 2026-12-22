import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const entityDirectory = '.evidence/model/entities';
const englishSuffix = /[（(][^()（）]*[A-Za-z][^()（）]*[)）]$/u;
const validLabel = (label) =>
  /\p{Script=Han}/u.test(label) && !englishSuffix.test(label);
const validName = (name) =>
  /^[A-Za-z0-9 &/.-]+$/u.test(name) && /[A-Za-z]/.test(name);

function checkField(issues, path, key, value, valid, forbidden, expected) {
  const field = `${path}#${key}`;
  const shown = JSON.stringify(value) ?? '<missing>';
  if (typeof value !== 'string' || value !== value.trim() || !valid(value)) {
    issues.push(`${field}: expected ${expected}, got ${shown}`);
    return;
  }
  const term = value.match(forbidden)?.[0];
  if (term)
    issues.push(
      `${field}: forbidden metamodel term ${JSON.stringify(term)} in ${shown}`,
    );
}

export function checkEntities(workspace) {
  const files = readdirSync(join(workspace, entityDirectory), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort();
  if (!files.length) throw new Error(`${entityDirectory}: no model entities`);

  const issues = [];
  const warnings = [];
  let requests = 0;
  for (const file of files) {
    const path = join(entityDirectory, file);
    let entity;
    try {
      entity = JSON.parse(readFileSync(join(workspace, path), 'utf8'));
    } catch (error) {
      issues.push(`${path}: could not read entity JSON: ${error.message}`);
      continue;
    }
    checkField(
      issues,
      path,
      'label',
      entity?.label,
      validLabel,
      /角色|当事人|上下文|标的物/u,
      'a Chinese business label without an English suffix',
    );
    checkField(
      issues,
      path,
      'name',
      entity?.name,
      validName,
      /Role|Party|Context|Thing/iu,
      'an English business name',
    );
    if (typeof entity?.name === 'string') {
      const acronym = entity.name
        .match(/\brfp\b/gi)
        ?.find((word) => word !== 'RFP');
      if (acronym)
        warnings.push(
          `${path}#name\t${JSON.stringify(entity.name)}\t${acronym} → RFP`,
        );
    }
    const field = `${path}#fulfillmentAction`;
    if (
      entity?.category === 'evidence' &&
      entity.kind === 'fulfillment_request'
    ) {
      requests++;
      if (
        typeof entity.fulfillmentAction !== 'string' ||
        !entity.fulfillmentAction.trim()
      )
        issues.push(`${field}: specify what the obligor is expected to do`);
    } else if (entity && Object.hasOwn(entity, 'fulfillmentAction')) {
      issues.push(`${field}: only a fulfillment request may declare an action`);
    }
  }
  if (!requests) issues.push('No active fulfillment requests were checked.');
  if (issues.length) throw new Error(issues.join('\n'));
  return { entities: files.length, requests, warnings };
}
