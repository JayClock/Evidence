import { validate, kebab } from './theme-schema.mjs';
import { parse } from 'yaml';
export { color } from './theme-schema.mjs';
export const roleProperties = {
  text: 'text',
  subtle: 'tint',
  border: 'stroke',
  business: 'businessFill',
  'border-muted': 'borderMuted',
};
export const httpProperties = {
  text: 'color',
  bg: 'backgroundColor',
  border: 'borderColor',
};

export function designContract(design) {
  const spec = parse(/^---\r?\n([\s\S]*?)\r?\n---/.exec(design)?.[1] ?? '');
  validate(spec);
  const variables = {};
  const register = (key, type, value) => {
    if (Object.hasOwn(variables, key))
      throw new Error(`DESIGN.md: duplicate role ${key}`);
    variables[key] = { type, value };
  };
  for (const group of [spec.colors, spec.design_colors])
    for (const [key, value] of Object.entries(group))
      register(kebab(key), 'color', value);
  for (const [key, target] of Object.entries(spec.design_aliases))
    register(key, 'color', `$${target}`);
  const metrics = {
    ...spec.metrics,
    'radius-control': spec.radii.sm,
    'radius-card': spec.radii.md,
  };
  for (const [key, value] of Object.entries(spec.layout))
    metrics[`spacing-${kebab(key)}`] = value;
  for (const [key, value] of Object.entries(metrics))
    register(key, 'number', value);
  return { spec, variables, metrics };
}
