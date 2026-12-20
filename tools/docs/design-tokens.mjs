import { parse } from 'yaml';
import { workspacePaneWidths } from '../../apps/desktop/src/renderer/state/workspacePaneWidths.ts';
import {
  CATEGORY_TOKENS,
  EDGE_STYLES,
} from '../../libs/desktop/ui-kit/src/tokens/categoryVisuals.ts';
import { FLOW_HIGHLIGHT_STYLES } from '../../libs/desktop/ui-kit/src/tokens/flowVisuals.ts';
import { HTTP_METHOD_STYLES } from '../../libs/desktop/ui-kit/src/tokens/httpMethodVisuals.ts';

// Compare CSS alpha at Pencil's 8-bit precision, not as a rounded percentage.
export function color(value) {
  if (typeof value !== 'string') return;
  const hex = /^#([a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.exec(value)?.[1];
  if (hex)
    return (hex.length < 5 ? hex.replace(/./g, '$&$&') : hex)
      .toLowerCase()
      .padEnd(8, 'f');
  const rgb =
    /^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)(?:\s*\/\s*([\d.]+)(%)?)?\s*\)$/.exec(value);
  if (!rgb) return;
  const alpha = Number(rgb[4] ?? 1) / (rgb[5] ? 100 : 1);
  const bytes = [...rgb.slice(1, 4).map(Number), Math.round(alpha * 255)];
  if (bytes.every((n) => n >= 0 && n <= 255))
    return bytes.map((n) => n.toString(16).padStart(2, '0')).join('');
}

function declarations(css, selector, errors) {
  const result = new Map();
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Only inspect the named scope. @theme also contains nested @keyframes.
  for (const part of source.split(selector).slice(1)) {
    let depth = 0;
    for (const match of part.matchAll(/[{}]|--([\w-]+)\s*:\s*([^;{}]+);/g)) {
      if (match[0] === '{') depth++;
      else if (match[0] === '}') {
        if (--depth === 0) break;
      } else if (depth === 1) {
        if (result.has(match[1]))
          errors.push(`${selector}: duplicate --${match[1]}`);
        result.set(match[1], match[2].trim());
      }
    }
  }
  return result;
}

const kebab = (key) => key.replaceAll('_', '-');
const roleProperties = {
  text: 'text',
  subtle: 'tint',
  border: 'stroke',
  business: 'businessFill',
  'border-muted': 'borderMuted',
};
const httpProperties = {
  text: 'color',
  bg: 'backgroundColor',
  border: 'borderColor',
};

export function designContract(design) {
  const spec = parse(/^---\r?\n([\s\S]*?)\r?\n---/.exec(design)?.[1] ?? '');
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

export function checkDesignTokens(contract, css, variables) {
  const { spec, metrics } = contract;
  const errors = [];
  const theme = declarations(css, '@theme static', errors);
  const cel = declarations(css, '.contract-cel', errors);
  const compare = (source, actual, expected) => {
    if (actual !== expected || expected == null)
      errors.push(`${source}: got ${actual}, expected ${expected}`);
  };
  const compareColor = (source, actual, expected) => {
    if (!color(expected) || color(actual) !== color(expected))
      errors.push(`${source}: got ${actual}, expected ${expected}`);
  };
  const styles = new Set(Object.keys(spec.css_aliases));
  for (const [name, expected] of Object.entries(spec.colors)) {
    const key = kebab(name);
    const domain = /^domain-(\w+)(?:-(.+))?$/.exec(key);
    const http = /^http-(\w+)-(\w+)$/.exec(key);
    if (domain) {
      const [, role, part = 'text'] = domain;
      const field = roleProperties[part];
      compareColor(
        `categoryVisuals.ts: ${role}.${field}`,
        CATEGORY_TOKENS[role]?.[field],
        expected,
      );
      if (['business', 'border-muted'].includes(part)) continue;
      compare(
        `--color-${key}`,
        theme.get(`color-${key}`),
        `theme(categoryVisuals.${role}.${field})`,
      );
    } else if (http) {
      const method = http[1].toUpperCase();
      for (const verb of method === 'PUT' ? ['PUT', 'PATCH'] : [method])
        compareColor(
          `httpMethodVisuals.ts: ${verb}.${http[2]}`,
          HTTP_METHOD_STYLES[verb]?.[httpProperties[http[2]]],
          expected,
        );
      continue;
    } else if (key.startsWith('flow-')) {
      compareColor(
        `flowVisuals.ts: ${key}`,
        FLOW_HIGHLIGHT_STYLES[key.slice(5)],
        expected,
      );
      continue;
    } else if (key.startsWith('edge-')) {
      compareColor(
        `categoryVisuals.ts: ${key}`,
        EDGE_STYLES[key === 'edge-stroke' ? 'stroke' : 'engineeringStroke'],
        expected,
      );
      continue;
    } else compareColor(`--color-${key}`, theme.get(`color-${key}`), expected);
    styles.add(key);
  }
  for (const [scope, decls, aliases] of [
    ['theme', theme, spec.css_aliases],
    ['.contract-cel', cel, spec.cel_overrides],
  ]) {
    for (const [key, target] of Object.entries(aliases)) {
      compare(
        `${scope} --color-${key}`,
        decls.get(`color-${key}`),
        `var(--color-${target})`,
      );
      // Resolve each link in its declaration scope. A self-reference in
      // .contract-cel is cyclic, even if the root theme has a valid value.
      let current = key;
      const chain = new Set();
      while (!chain.has(current)) {
        chain.add(current);
        const declaration =
          decls.get(`color-${current}`) ?? theme.get(`color-${current}`);
        if (!declaration)
          errors.push(`${scope}: missing target --color-${current}`);
        current = /^var\(--color-([\w-]+)\)$/.exec(declaration)?.[1];
        if (!current) break;
      }
      if (current) errors.push(`${scope}: cyclic alias --color-${current}`);
    }
    for (const key of decls.keys())
      if (
        key.startsWith('color-') &&
        !(scope === 'theme'
          ? styles.has(key.slice(6))
          : Object.hasOwn(aliases, key.slice(6)))
      )
        errors.push(`${scope} --${key}: missing role in DESIGN.md`);
  }
  const reference = workspacePaneWidths(1440);
  const panes = {
    'spacing-flow-rail-width': reference.navigator,
    'spacing-companion-width': reference.companion,
  };
  for (const [key, value] of Object.entries(metrics)) {
    if (Object.hasOwn(panes, key)) compare(key, panes[key], value);
    else compare(`--${key}`, theme.get(key), `${value}px`);
  }
  compare(
    '--shadow-story-card',
    theme.get('shadow-story-card'),
    '0 1px var(--story-shadow-blur) var(--color-story-shadow)',
  );
  for (const [key, { type, value }] of Object.entries(contract.variables)) {
    const actual = variables[key];
    compare(`Pencil $${key}.type`, actual?.type, type);
    if (type === 'color' && !value.startsWith('$'))
      compareColor(`Pencil $${key}`, actual?.value, value);
    else compare(`Pencil $${key}`, actual?.value, value);
  }
  for (const key of Object.keys(variables))
    if (!key.startsWith('motion-') && !Object.hasOwn(contract.variables, key))
      errors.push(`Pencil $${key}: missing role in DESIGN.md`);
  return errors;
}
