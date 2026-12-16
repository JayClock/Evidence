import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { parseDocument } from 'yaml';
import { checkPencil } from './check-pencil.mjs';
import { checkWorkbench } from './workbench-contract.mjs';
import { designContract } from './design-tokens.mjs';
import { motionTokens } from './theme-schema.mjs';
import {
  cssPath,
  tsPath,
  rendererPath,
  renderOutputs,
} from './render-theme.mjs';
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
  for (const node of postcss.parse(css).nodes) {
    if (
      (node.type === 'atrule'
        ? '@' + node.name + ' ' + node.params
        : node.selector) !== selector
    )
      continue;
    for (const item of node.nodes ?? []) {
      if (item.type !== 'decl' || !item.prop.startsWith('--')) continue;
      const key = item.prop.slice(2);
      if (result.has(key)) errors.push(selector + ': duplicate --' + key);
      result.set(key, item.value.replace(/\s+/g, ' ').trim());
    }
  }
  return result;
}

export function checkMotionTokens(design, css, pencilVariables) {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(
    design,
  )?.[1];
  const yaml = frontmatter && parseDocument(frontmatter);
  if (!yaml || yaml.errors.length)
    return ['DESIGN.md: invalid YAML frontmatter.'];
  const errors = [];
  const theme = declarations(css, '@theme static', errors);
  const valueOf = (name) => theme.get(name);
  const normalize = (value) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value;
  for (const [token, [duration, ease]] of Object.entries(motionTokens)) {
    const value = yaml.getIn(['motion', token]);
    const ms = value?.get?.('duration');
    const curve = value?.get?.('timingFunction');
    if (
      !/^\d+ms$/.test(ms ?? '') ||
      value?.get?.('delay') !== '0ms' ||
      typeof curve !== 'string'
    ) {
      errors.push(
        `DESIGN.md: motion.${token} needs duration, 0ms delay and timingFunction.`,
      );
      continue;
    }
    for (const [name, expected] of [
      [`duration-${duration}`, ms],
      [`ease-${ease}`, curve],
    ]) {
      if (normalize(valueOf(name)) !== normalize(expected))
        errors.push(
          `theme.generated.css: --${name} must match DESIGN.md motion.${token} (${expected}).`,
        );
      const pen =
        pencilVariables?.[
          `motion-${name}${name.startsWith('duration-') ? '-ms' : ''}`
        ];
      if (
        name.startsWith('duration-')
          ? pen?.type !== 'number' ||
            pen.value !== Number.parseInt(expected, 10)
          : pen?.type !== 'string' ||
            normalize(pen.value) !== normalize(expected)
      )
        errors.push(
          `Pencil: motion-${name} got ${pen?.type} ${pen?.value}, expected DESIGN.md motion.${token} (${expected}).`,
        );
    }
  }
  return [...new Set(errors)];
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
  for (const [name, key] of Object.entries({
    compact: 'xs',
    modal: 'lg',
    pill: 'pill',
  }))
    compare(
      '--radius-' + name,
      theme.get('radius-' + name),
      spec.radii[key] + 'px',
    );
  for (const [name, value] of Object.entries(spec.shadows))
    compare('--shadow-' + name, theme.get('shadow-' + name), value);
  compare('--font-studio', theme.get('font-studio'), spec.fonts.sans);
  compare('--font-mono', theme.get('font-mono'), spec.fonts.mono);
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

export function checkRenderer(renderer, css) {
  const errors = [];
  const root = postcss.parse(renderer);
  const imports = root.nodes.filter((n) => n.type !== 'comment');
  const expected = "'../../../../" + cssPath + "'";
  if (
    imports[0]?.name !== 'import' ||
    imports[0].params !== "'tailwindcss'" ||
    imports[1]?.name !== 'import' ||
    imports[1].params !== expected ||
    imports[2]?.name !== 'config' ||
    imports[2].params !== "'../../../../libs/desktop/ui-kit/tailwind.config.ts'"
  )
    errors.push(
      rendererPath +
        ': import the generated theme after Tailwind and before @config',
    );
  root.walkAtRules('import', (node) => {
    if (node !== imports[0] && node !== imports[1])
      errors.push(rendererPath + ': unexpected import ' + node.params);
  });
  const owned = declarations(css, '@theme static', errors);
  let reduced = 0;
  root.walkDecls(/^--/, (node) => {
    if (
      node.prop === '--duration-state' &&
      node.value === '0ms' &&
      node.parent.selector === ':root' &&
      node.parent.parent.name === 'media' &&
      node.parent.parent.params === '(prefers-reduced-motion: reduce)'
    ) {
      reduced++;
      return;
    }
    if (
      owned.has(node.prop.slice(2)) ||
      /^--(color|ease|duration|shadow|radius|spacing|font)-/.test(node.prop)
    )
      errors.push(
        rendererPath +
          ':' +
          node.source.start.line +
          ': forbidden local theme override ' +
          node.prop,
      );
  });
  if (reduced !== 1)
    errors.push(rendererPath + ': preserve reduced-motion duration override');
  return errors;
}

export async function checkDesign(rootDir) {
  const read = (file) => readFileSync(join(rootDir, file), 'utf8');
  const errors = [];
  try {
    const design = read('DESIGN.md');
    const contract = designContract(design);
    for (const [name, expected] of await renderOutputs(design, contract))
      if (read(name) !== expected)
        errors.push(
          name + ': stale output; review changes and run pnpm design:sync',
        );
    for (const [key, file] of Object.entries({
      css: rendererPath,
      generated_css: cssPath,
      generated_ts: tsPath,
      library: 'docs/ui.lib.pen',
      canvas: 'docs/workbench.pen',
    }))
      if (contract.spec.sources[key] !== file)
        errors.push('DESIGN.md: sources.' + key + ' expected ' + file);
    if (
      existsSync(join(rootDir, 'libs/desktop/ui-kit/src/tokens/dev-mode.css'))
    )
      errors.push('Remove obsolete dev-mode.css');
    for (const file of [
      'state/useWorkspaceLayoutState.ts',
      'screens/editor/WorkbenchSplitters.tsx',
    ]) {
      const source = read('apps/desktop/src/renderer/' + file);
      for (const side of ['navigator', 'companion'])
        if (!source.includes('WORKSPACE_PANES.' + side))
          errors.push(file + ': use WORKSPACE_PANES.' + side);
    }
    const css = read(cssPath);
    const canvas = JSON.parse(read('docs/workbench.pen'));
    const library = JSON.parse(read('docs/ui.lib.pen'));
    const pencil = checkPencil(canvas, library);
    for (const warning of pencil.warnings) console.warn(warning);
    errors.push(
      ...pencil.errors,
      ...checkWorkbench(canvas, library),
      ...checkRenderer(read(rendererPath), css),
      ...checkMotionTokens(design, css, pencil.variables),
      ...checkDesignTokens(contract, css, pencil.variables),
    );
  } catch (error) {
    errors.push('Design contract: ' + error.message);
  }
  return errors;
}
