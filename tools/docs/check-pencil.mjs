import { color } from './design-tokens.mjs';

const instanceFields = new Set([
  'type',
  'id',
  'name',
  'ref',
  'descendants',
  'x',
  'y',
  'width',
  'height',
  'enabled',
  'variant',
  'layoutPosition',
]);
// Pen assigns opaque IDs to new masters. Keep semantic aliases in one place.
export const controls = {
  outlineMd: 'HYbAf',
  disabledMd: 'aMeJH',
  loadingMd: 'pj6QM',
  ghostXs: 'DiaNr',
  ghostIcon: 'zuvfI',
  ghostIconXs: 'H9eZ9',
  defaultXs: 'ONSWB',
  disabledDefaultXs: 'x1CA3J',
  pressedXs: 'lW4vO',
  disabledOutlineXs: 'O9q4BT',
};
// Equal resolved colors do not make delivery and primary interchangeable.
const masterRoles = {
  ButtonDefault: { fill: '$primary', cornerRadius: '$radius-control' },
  ButtonOutline: { fill: '$surface', cornerRadius: '$radius-control' },
  ButtonMd: { fill: '$primary' },
  ButtonXs: { fill: '$surface' },
  [controls.outlineMd]: { fill: '$surface', stroke: '$border' },
  [controls.disabledMd]: { fill: '$primary', opacity: 0.4 },
  [controls.loadingMd]: { fill: '$primary', opacity: 0.4 },
  [controls.defaultXs]: { fill: '$primary' },
  [controls.disabledDefaultXs]: { fill: '$primary', opacity: 0.4 },
  [controls.disabledOutlineXs]: { fill: '$surface', opacity: 0.4 },
  [controls.pressedXs]: { fill: '$accent' },
  Delivery: { fill: '$foreground', cornerRadius: '$radius-control' },
  Card: { cornerRadius: '$radius-card' },
  Story: { cornerRadius: '$radius-card' },
  SelectedStory: { cornerRadius: '$radius-card' },
};
const sizes = {
  md: ['ButtonMd', controls.outlineMd, controls.disabledMd, controls.loadingMd],
  sm: [
    'ButtonOutline',
    'ButtonDefault',
    'Input',
    'Select',
    'Delivery',
    controls.ghostIcon,
  ],
  xs: [
    'ButtonXs',
    controls.ghostXs,
    controls.ghostIconXs,
    controls.defaultXs,
    controls.disabledDefaultXs,
    controls.pressedXs,
    controls.disabledOutlineXs,
  ],
};
const overrides = new Set([
  'content',
  'icon',
  'enabled',
  'variant',
  'width',
  'height',
]);
const styleTypes = {
  fill: 'color',
  stroke: 'color',
  color: 'color',
  tint: 'color',
  fontFamily: 'string',
  fontWeight: 'string',
  enabled: 'boolean',
  clip: 'boolean',
};

export function checkPencil(canvas, library) {
  const errors = [];
  const warnings = [];
  const variables = Object.create(null);
  const docs = { 'workbench.pen': canvas };
  if (library) docs['ui.lib.pen'] = library;
  if (
    library &&
    (canvas.imports?.ui !== 'ui.lib.pen' ||
      Object.keys(canvas.imports).length !== 1)
  )
    errors.push('workbench.pen: expected relative import ui → ui.lib.pen');
  if (!library) errors.push('workbench.pen: missing ui.lib.pen');
  if (Object.keys(library?.imports ?? {}).length)
    errors.push('ui.lib.pen: expected independent library');
  const qualify = (file, key) => (file === 'ui.lib.pen' ? `ui:${key}` : key);
  const nodes = new Map();
  const definitions = new Map();
  for (const [file, doc] of Object.entries(docs)) {
    for (const [key, definition] of Object.entries(doc.variables ?? {})) {
      if (key.includes(':') || Object.hasOwn(variables, key))
        errors.push(`${file}: duplicate or shadowed variable $${key}`);
      variables[key] = definition;
      definitions.set(qualify(file, key), { ...definition, file });
    }
    const index = (node) => {
      const id = qualify(file, node.id);
      if (!node.id || nodes.has(id))
        errors.push(`${file}: missing or duplicate ID ${node.id}`);
      nodes.set(id, node);
      if (file === 'workbench.pen' && node.reusable)
        errors.push(
          `${file} [${node.id}]: reusable masters belong in ui.lib.pen`,
        );
      node.children?.forEach(index);
      for (const change of Object.values(node.descendants ?? {}))
        change.children?.forEach(index);
    };
    doc.children.forEach(index);
  }
  function binding(path, key, type) {
    const def = definitions.get(key);
    if (def?.type !== type)
      errors.push(
        `${path}: $${key} is ${def?.type ?? 'missing'}, expected ${type}`,
      );
  }
  const done = new Set();
  function resolve(key, stack = []) {
    if (done.has(key)) return;
    if (stack.includes(key)) {
      errors.push(`Pencil: cyclic alias ${[...stack, key].join(' → ')}`);
      return;
    }
    const def = definitions.get(key);
    if (!def) return;
    const { file, type, value } = def;
    if (typeof value === 'string' && value.startsWith('$')) {
      const target = qualify(file, value.slice(1));
      binding(`${file} $${key}`, target, type);
      resolve(target, [...stack, key]);
    } else if (
      type === 'color'
        ? !color(value)
        : !['string', 'boolean', 'number'].includes(type) ||
          typeof value !== type
    )
      errors.push(`${file} $${key}: got ${value}, expected ${type}`);
    done.add(key);
  }
  for (const key of definitions.keys()) resolve(key);

  // Pen paths skip plain layout frames. Only a nested instance starts a new ID scope.
  function descendant(parent, id) {
    for (const child of parent?.children ?? []) {
      if (child.id === id) return child;
      const nested = descendant(child, id);
      if (nested) return nested;
    }
  }

  function inspect(file, frame, node) {
    const here = `${file} ${frame.name} [${frame.id}] ${node.name ?? node.type} [${node.id}]`;
    if (
      file === 'workbench.pen' &&
      node.type === 'frame' &&
      typeof node.cornerRadius === 'number' &&
      /button|btn|SearchInput|FilterSelect|按钮/i.test(node.name ?? '')
    )
      warnings.push(`${here}: review possible hand-drawn control`);
    function style(value, path, key) {
      if (Array.isArray(value)) {
        value.forEach((v, i) => style(v, `${path}[${i}]`, key));
        return;
      }
      if (value && typeof value === 'object') {
        for (const [field, v] of Object.entries(value))
          style(v, `${path}.${field}`, field);
      } else if (
        typeof value === 'string' &&
        !['content', 'name', 'id', 'ref', 'icon', 'library'].includes(key)
      ) {
        const type = styleTypes[key] ?? 'number';
        if (value.startsWith('$'))
          binding(`${here}.${path}`, qualify(file, value.slice(1)), type);
        else if (type === 'color')
          errors.push(
            `${here}.${path}: got ${value}, expected a color variable`,
          );
      }
    }
    for (const [key, value] of Object.entries(node))
      if (key !== 'children' && key !== 'descendants') style(value, key, key);
    if (file === 'ui.lib.pen' && node.reusable) {
      for (const [size, ids] of Object.entries(sizes)) {
        if (!ids.includes(node.id)) continue;
        const suffix = size === 'sm' ? '' : `-${size}`;
        const metric = `spacing-control${suffix}`;
        const expected = {
          'metadata.height': metric,
          cornerRadius: size === 'xs' ? 4 : '$radius-control',
          ...(node.id === controls.ghostIcon || node.id === controls.ghostIconXs
            ? { 'metadata.width': metric }
            : { 'label.fontSize': `$text-control${suffix}` }),
        };
        const label = node.children?.find(
          (child) => child.type === 'text' && child.content !== '●',
        );
        for (const [field, value] of Object.entries(expected)) {
          const actual = field
            .split('.')
            .reduce((obj, key) => obj?.[key], { ...node, label });
          if (actual !== value)
            errors.push(`${here}.${field}: got ${actual}, expected ${value}`);
        }
      }
      const domain = /^Term(role|participant|evidence|context)$/.exec(
        node.id,
      )?.[1];
      const roles = domain
        ? {
            fill: `$domain-${domain}-subtle`,
            stroke: `$domain-${domain}-border-muted`,
          }
        : masterRoles[node.id];
      for (const [field, expected] of Object.entries(roles ?? {})) {
        if (node[field] !== expected)
          errors.push(
            `${here}.${field}: got ${node[field]}, expected ${expected}`,
          );
      }
      if (
        /^(Button|Input|Select$|Invalid$|Nav|Tab|Toggle|Delivery$|Toolbar$|Settings$)/.test(
          node.id,
        ) &&
        !node.metadata?.height
      )
        errors.push(`${here}.height: expected a studioSize metric`);
    }
    // In 2.28, width/height accept numbers or sizing strings, NOT $variables.
    // A $variable here silently turns a fixed-size pane into fit_content(0).
    for (const dim of ['width', 'height']) {
      const key = node.metadata?.type === 'studioSize' && node.metadata[dim];
      if (key) {
        const metric = variables[key];
        if (metric?.type !== 'number' || metric.value !== node[dim])
          errors.push(
            `${here}.${dim}: got ${node[dim]}, expected $${key} (${metric?.value})`,
          );
      }
      if (node[dim]?.startsWith?.('$'))
        errors.push(
          `${here}.${dim}: got ${node[dim]}, expected numeric size or layout mode`,
        );
    }
    for (const id of node.slot || []) {
      if (!nodes.get(qualify(file, id))?.reusable)
        errors.push(`${here}.slot: ${id} is not a reusable master`);
    }
    if (node.type === 'ref') {
      const master = nodes.get(qualify(file, node.ref));
      if (!master?.reusable)
        errors.push(`${here}: ${node.ref} is not a reusable master`);
      for (const dim of ['width', 'height']) {
        if (
          node[dim] !== undefined &&
          master?.metadata?.[dim]?.startsWith('spacing-control')
        )
          errors.push(
            `${here}.${dim}: ${node[dim]} overrides the control size variant`,
          );
      }
      for (const field of Object.keys(node))
        if (!instanceFields.has(field))
          errors.push(
            `${here}.${field}: ${node[field]} must be set by the master`,
          );
      for (const [path, changes] of Object.entries(node.descendants ?? {})) {
        let target = master;
        const prefix = node.ref.startsWith('ui:') ? 'ui:' : '';
        for (const id of path.split('/')) {
          if (target?.type === 'ref') target = nodes.get(prefix + target.ref);
          target = id.startsWith(prefix)
            ? descendant(target, id.slice(prefix.length))
            : undefined;
        }
        if (!target)
          errors.push(`${here}: unknown descendant ${path} of ${node.ref}`);
        for (const [field, value] of Object.entries(changes)) {
          if (
            field === 'children' &&
            Array.isArray(target?.slot) &&
            Array.isArray(value)
          )
            value.forEach((child) => inspect(file, frame, child));
          else {
            const source =
              target?.type === 'ref' ? nodes.get(prefix + target.ref) : target;
            if (
              ['height', 'width'].includes(field) &&
              source?.metadata?.[field]?.startsWith('spacing-control')
            )
              errors.push(
                `${here}.${path}.${field}: ${value} overrides the control size variant`,
              );
            if (
              !overrides.has(field) ||
              (field === 'content' &&
                (target?.type !== 'text' || typeof value !== 'string')) ||
              (field === 'icon' && target?.type !== 'icon') ||
              (['width', 'height'].includes(field) &&
                typeof value === 'string' &&
                value.startsWith('$'))
            )
              errors.push(
                `${here}.${path}.${field}: ${value} is not a content, state or slot override`,
              );
            style(value, `descendants.${path}.${field}`, field);
          }
        }
      }
    }
    node.children?.forEach((child) => inspect(file, frame, child));
  }
  for (const [file, doc] of Object.entries(docs))
    for (const page of doc.children)
      for (const frame of page.type === 'page' ? page.children : [page])
        inspect(file, frame, frame);
  return { errors, variables, warnings };
}
