import { controls } from './check-pencil.mjs';

const children = (node) => node?.children ?? [];
function* walk(node) {
  if (!node) return;
  yield node;
  for (const child of children(node)) yield* walk(child);
}

// Pen paths omit layout frames, but start a new scope at each ref. Outer
// overrides take precedence. A slot replacement replaces even a nonempty
// default; never count a hidden control or a master on the library page.
export function resolveBoards(canvas, library) {
  const masters = new Map(Array.from(walk(library), (n) => [n.id, n]));
  function expand(node, overrides = {}, stack = []) {
    const changes = overrides[node.id];
    if ((changes?.enabled ?? node.enabled) === false) return [];
    const ref = node.type === 'ref' ? node.ref.replace(/^ui:/, '') : undefined;
    const source = ref ? masters.get(ref) : node;
    if (ref && stack.includes(ref))
      throw new Error(`cyclic instance ${[...stack, ref].join('/')}`);
    let scope = overrides;
    if (ref) {
      scope = {};
      const merge = (path, patch) => {
        const id = path.replaceAll('ui:', '');
        scope[id] = { ...scope[id], ...patch };
      };
      for (const [path, patch] of Object.entries(node.descendants ?? {}))
        merge(path, patch);
      for (const [path, patch] of Object.entries(overrides)) {
        if (path.startsWith(`${node.id}/`))
          merge(path.slice(node.id.length + 1), patch);
      }
    }
    const slots = changes?.children;
    const next = ref ? [...stack, ref] : stack;
    return [
      {
        ...source,
        ...node,
        ...changes,
        ref,
        children: (slots ?? children(source)).flatMap((child) =>
          expand(child, slots ? {} : scope, next),
        ),
      },
    ];
  }
  return canvas.children
    .flatMap((page) => (page.type === 'page' ? page.children : [page]))
    .flatMap((board) => expand(board));
}

export function checkWorkbench(canvas, library) {
  const boards = resolveBoards(canvas, library);
  const errors = [];
  const names = new Map(Array.from(walk(library), (n) => [n.id, n.name]));
  const describe = (n) =>
    n?.ref
      ? `${names.get(n.ref)} [ui:${n.ref}]`
      : n
        ? `${n.type} [${n.id}]`
        : 'missing';
  function region(id) {
    const board = boards.find((n) => n.id === id);
    const fail = (path, actual, expected) =>
      errors.push(
        `workbench.pen ${board?.name ?? 'board'} [${id}] ${path}: got ${actual}, expected ${expected}`,
      );
    function one(root, path, predicate, expected) {
      const matches = [...walk(root)].filter(predicate);
      if (matches.length !== 1)
        fail(
          path,
          matches.map(describe).join(', ') || 'missing',
          `one ${expected}`,
        );
      return matches[0];
    }
    const part = (root, key) => one(root, key, (n) => n.id === key, key);
    const instance = (root, path, ref) =>
      one(root, path, (n) => n.ref === ref, `ui:${ref}`);
    // Match the complete row, not a bag of buttons somewhere on the board.
    // null is a content/layout child, not an arbitrary replacement control.
    function row(root, path, ...refs) {
      const actual = children(root);
      if (
        actual.length !== refs.length ||
        refs.some((ref, i) => (actual[i]?.ref ?? null) !== ref)
      )
        fail(
          path,
          actual.map(describe).join(' / ') || 'missing',
          refs.map((ref) => (ref ? describe({ ref }) : 'content')).join(' / '),
        );
      return actual;
    }
    if (!board) fail('root', 'missing', 'artboard');
    return { board, part, instance, row, fail };
  }

  for (const [id, submit, template] of [
    ['mgEWn'],
    ['qaVpw', 'studio647', 'wwbxj'],
    ['xDejW', 'studio665'],
    ['B2l59', 'studio305', 'EItdC'],
  ]) {
    const { board, part, instance, row, fail } = region(id);
    const navbar = instance(board, 'DashboardNavbar', 'XFiHV');
    if (navbar !== children(board)[0])
      fail('header', describe(children(board)[0]), 'DashboardNavbar');
    const [, settings, open] = row(
      part(navbar, 'f6wC4'),
      'DashboardNavbar/actions',
      null,
      controls.ghostIcon,
      controls.outlineMd,
    );
    row(open, 'DashboardNavbar/open/icon-label-shortcut', null, null, 'Kbd');
    if (children(settings)[0]?.type !== 'icon')
      fail('DashboardNavbar/settings', describe(children(settings)[0]), 'icon');
    if (template)
      row(part(board, template), 'templates/create', null, controls.ghostXs);
    if (!submit) {
      const actions = row(
        part(board, 'j86RiC'),
        'composer/import-expand',
        null,
        null,
        'ButtonOutline',
        'ButtonOutline',
      );
      instance(actions[3], 'composer/expand/shortcut', 'Kbd');
      continue;
    }
    const composer = instance(board, 'DashboardAiComposer', 'Composer');
    const body = part(composer, 'ComposerBody');
    row(
      part(body, submit),
      'ComposerBody/submit',
      id === 'qaVpw' ? controls.disabledMd : 'ButtonMd',
    );
    if (id === 'B2l59')
      row(part(board, 'studio314'), 'empty/submit', null, controls.disabledMd);
  }
  return errors;
}
