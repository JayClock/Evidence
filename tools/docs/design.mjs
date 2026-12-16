import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
  if (process.argv[2] !== 'plan') throw new Error('Expected design:plan');
  console.log(JSON.stringify(plan(readFileSync('DESIGN.md', 'utf8')), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
