import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { renderOutputs } from './render-theme.mjs';
import { publish } from './sync-theme.mjs';
import { designContract } from './design-tokens.mjs';

function consumers(group, key) {
  if (group.startsWith('design_')) return ['Pencil'];
  if (group === 'graph' || (group === 'radii' && key === 'evidence_node'))
    return ['TS'];
  if (
    ['css_aliases', 'cel_overrides', 'fonts', 'shadows'].includes(group) ||
    (group === 'radii' && !['sm', 'md'].includes(key))
  )
    return ['CSS'];
  if (
    group === 'layout' &&
    ['flow_rail_width', 'companion_width'].includes(key)
  )
    return ['TS', 'Pencil'];
  if (group === 'colors') {
    if (/^(flow|edge|http)_|_(business|border_muted)$/.test(key))
      return ['TS', 'Pencil'];
    if (key.startsWith('domain_')) return ['TS', 'CSS', 'Pencil'];
  }
  return ['CSS', 'Pencil'];
}

function plan(design) {
  const { spec } = designContract(design);
  const previous = designContract(
    execFileSync('git', ['show', 'HEAD:DESIGN.md'], { encoding: 'utf8' }),
  ).spec;
  const changes = [];
  for (const [group, roles] of Object.entries(spec)) {
    if (group === 'sources' || typeof roles !== 'object') continue;
    for (const [key, value] of Object.entries(roles)) {
      const old = previous[group][key];
      if (JSON.stringify(value) !== JSON.stringify(old))
        changes.push({
          source: `DESIGN.md:${group}.${key}`,
          old,
          value,
          outputs: consumers(group, key),
        });
    }
  }
  return { changes };
}

try {
  const design = readFileSync('DESIGN.md', 'utf8');
  const mode = process.argv[2];
  if (mode === 'plan') console.log(JSON.stringify(plan(design), null, 2));
  else if (mode === 'check') {
    const { checkDesign } = await import('./check-design.mjs');
    const errors = await checkDesign(process.cwd());
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(
      'Offline theme checks passed. Editor and packaged review are separate.',
    );
  } else if (mode === 'sync') {
    const contract = designContract(design);
    const outputs = await renderOutputs(design, contract);
    const files = publish(process.cwd(), outputs, design);
    console.log(JSON.stringify({ files, review: 'PENCIL_PENDING' }));
  } else throw new Error('Expected design:plan, design:sync or design:check');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
