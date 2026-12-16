import { color, kebab } from './theme-schema.mjs';
import { roleProperties, httpProperties } from './design-tokens.mjs';
import {
  CATEGORY_TOKENS,
  EDGE_STYLES,
  ROLE_BADGE_STYLE,
} from '../../libs/desktop/ui-kit/src/tokens/categoryVisuals.ts';
import { FLOW_HIGHLIGHT_STYLES } from '../../libs/desktop/ui-kit/src/tokens/flowVisuals.ts';
import { HTTP_METHOD_STYLES } from '../../libs/desktop/ui-kit/src/tokens/httpMethodVisuals.ts';

import { WORKSPACE_PANES } from '../../libs/desktop/ui-kit/src/tokens/theme.generated.ts';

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
  const panes = {
    'spacing-flow-rail-width': WORKSPACE_PANES.navigator,
    'spacing-companion-width': WORKSPACE_PANES.companion,
  };
  for (const [key, value] of Object.entries(metrics)) {
    if (Object.hasOwn(panes, key)) compare(key, panes[key], value);
    else compare('--' + key, theme.get(key), value + 'px');
  }
  for (const [role, data] of Object.entries(CATEGORY_TOKENS))
    compare(
      'categoryVisuals.ts: ' + role + '.radius',
      data.radius,
      role === 'evidence'
        ? spec.radii.evidence_node
        : spec.graph[role + '_radius'],
    );
  for (const field of ['fill', 'border', 'text'])
    compareColor(
      'ROLE_BADGE_STYLE.' + field,
      ROLE_BADGE_STYLE[field],
      spec.graph['badge_' + field],
    );
  for (const field of [
    'role_refs',
    'outgoing',
    'incoming',
    'plays_role',
    'signs',
  ])
    compareColor('EDGE_STYLES.' + field, EDGE_STYLES[field], spec.graph[field]);
  for (const [field, key] of Object.entries({
    actorRing: 'actor_ring',
    recipientRing: 'recipient_ring',
    frozenStroke: 'frozen_stroke',
  }))
    compareColor(
      'FLOW_HIGHLIGHT_STYLES.' + field,
      FLOW_HIGHLIGHT_STYLES[field],
      spec.graph[key],
    );
  for (const [key, field] of Object.entries(httpProperties))
    compareColor(
      'HTTP fallback.' + field,
      HTTP_METHOD_STYLES.fallback[field],
      spec.graph['http_fallback_' + key],
    );
  if (HTTP_METHOD_STYLES.PUT !== HTTP_METHOD_STYLES.PATCH)
    errors.push('PATCH must share the PUT style');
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
