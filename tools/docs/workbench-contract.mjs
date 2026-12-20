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
        replaced: slots !== undefined,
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
  const boardIds = new Set(boards.map(({ id }) => id));
  for (const id of [
    'JwYuX',
    'Q513Z',
    'r8UMF6',
    'pBmYf',
    'R1yB5n',
    'I3Nm0w',
    'f1hGyz',
    'J4xECm',
    'gJx1g',
  ]) {
    if (!boardIds.has(id))
      errors.push(`workbench.pen [${id}] root: got missing, expected artboard`);
  }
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
    return { board, part, instance, row, one, fail };
  }

  let draftSource;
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
    instance(board, 'DashboardNavbar/open', controls.outlineMd);
    row(open, 'DashboardNavbar/open/icon-label-shortcut', null, null, 'Kbd');
    if (children(open)[0]?.icon !== 'folder-open')
      fail('DashboardNavbar/open/icon', children(open)[0]?.icon, 'folder-open');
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
    const [header, source] = row(
      body,
      'ComposerBody',
      null,
      'Textarea',
      null,
      null,
    );
    row(
      header,
      'ComposerBody/import',
      null,
      'ButtonOutline',
      ...(id === 'xDejW' ? ['ButtonGhost'] : []),
    );
    if (id === 'B2l59') draftSource = part(source, 'TextareaLabel')?.content;
    row(
      part(body, submit),
      'ComposerBody/submit',
      id === 'qaVpw' ? controls.disabledMd : 'ButtonMd',
    );
    if (id === 'B2l59')
      row(part(board, 'studio314'), 'empty/submit', null, controls.disabledMd);
  }
  function checkActions(area, toolbar, pending = false) {
    const actions = area.part(toolbar, 'Actions');
    area.row(
      actions,
      'Toolbar/Actions',
      'Delivery',
      ...(pending ? ['ButtonXs'] : []),
      controls.ghostIcon,
      'Kbd',
      controls.ghostIcon,
    );
  }
  for (const id of [
    'FCNn1',
    'l31VsX',
    'DLhc4',
    'gsmUC',
    'storyFirst331',
    'storyFirst417',
    'localDraft',
  ]) {
    const area = region(id);
    const { board, part, row, instance, fail } = area;
    const shell = instance(board, 'Workbench', 'Workbench');
    const [toolbar] = row(part(shell, 'Bar'), 'Workbench/Bar', 'Toolbar');
    const prototype = [
      'FCNn1',
      'l31VsX',
      'DLhc4',
      'gsmUC',
      'storyFirst417',
    ].includes(id);
    if (prototype) {
      const actions = row(
        part(toolbar, 'Actions'),
        'Toolbar/Actions',
        ...Array(4).fill(controls.ghostIcon),
        'Delivery',
      );
      for (const [index, icon] of [
        'search',
        'circle-help',
        'panel-right',
        'settings',
      ].entries()) {
        const actual = children(actions[index])[0]?.icon;
        if (actual !== icon) fail('Toolbar/Actions', actual, icon);
      }
    } else checkActions(area, toolbar);
    for (const slot of ['Stage', 'Graph']) {
      const content = part(shell, slot);
      if (!content?.replaced || !children(content).length)
        fail(`Workbench/${slot}`, 'empty or default', 'slot content');
    }
    const railSlot = part(shell, 'Rail');
    if (!railSlot?.replaced)
      fail('Workbench/Rail', 'library default', 'slot replacement');
    const [rail] = row(railSlot, 'Workbench/Rail', 'j05HeD');
    const [heading, filters, list] = row(
      rail,
      'Rail/FlowNavigatorRail',
      null,
      'l7wGHP',
      null,
    );
    row(heading, 'Rail/header', null, controls.ghostIconXs);
    const [, options] = row(filters, 'Rail/filters/search', 'Input', null);
    row(options, 'Rail/filters/type-unready', 'Select', 'ButtonXs');
    if (id === 'localDraft') {
      const draft = instance(part(shell, 'Stage'), 'Stage/source', 'Textarea');
      const text = part(draft, 'TextareaLabel')?.content;
      if (!text || text !== draftSource)
        fail('Stage/source', text, `01d unsent source: ${draftSource}`);
      if (children(list)[0]?.content !== '暂无业务流')
        fail('Rail/empty', children(list)[0]?.content, '暂无业务流');
    } else {
      const active = instance(list, 'Rail/selected', 'NavActive');
      const title = children(active)[0]?.content;
      if (prototype) {
        const entries = [...walk(list)];
        const steps = entries.filter((n) => /^0[1-7] +/.test(n.content));
        if (
          !title?.includes('直接签约') ||
          steps.length !== 7 ||
          entries.indexOf(active) > entries.indexOf(steps[0])
        )
          fail('Rail/selected', title, '直接签约 / 7 nested steps');
        const stage = part(shell, 'Stage');
        area.one(stage, 'Stage/favorite', (n) => n.icon === 'star', 'favorite');
        const cards = [...walk(stage)].filter((n) =>
          /^第 \d 步 ·/.test(n.name),
        );
        if (cards.map((n) => n.y).join() !== '22,414,486,558')
          fail(
            'Stage/timeline',
            cards.map((n) => n.y),
            '22,414,486,558',
          );
      }
    }
  }
  const triage = region('vhH3v');
  for (const id of ['studio516', 'studio531']) {
    const toolbar = triage.part(triage.board, id);
    if (toolbar?.ref !== 'Toolbar')
      triage.fail(id, describe(toolbar), 'Toolbar');
    checkActions(triage, toolbar, id === 'studio516');
  }
  const chat = region('N1Js7');
  chat.row(
    chat.part(chat.board, 'y7o4C'),
    'inline/clear-close',
    controls.ghostXs,
    controls.ghostXs,
  );
  chat.row(
    chat.part(chat.board, 'kPfkY'),
    'composer/collapse',
    null,
    controls.ghostIconXs,
  );

  chat.row(
    chat.part(chat.board, 'Npnin'),
    'checkpoint/story-revert',
    'ButtonXs',
    controls.ghostXs,
  );
  const chain = region('fAkV7');
  const request = controls.defaultXs;
  chain.row(
    chain.part(chain.board, 'studio907'),
    'Stub/address',
    'BadgeSuccess',
    null,
    request,
  );
  chain.row(
    chain.part(chain.board, 'hMKk5'),
    'busy',
    null,
    controls.disabledDefaultXs,
    controls.disabledOutlineXs,
  );
  for (const [slot, role, ref] of [
    ['p7ydN', 'run-to', 'ButtonXs'],
    ['JENYa', 'ready', request],
    ['C9nAxO', 'passed', 'ButtonXs'],
    ['M2P05w', 'async', 'ButtonXs'],
    ['wgPi9', 'breach', request],
    ['ZSi7r', 'guard', 'ButtonXs'],
    ['HeO9N', 'address/run', request],
    ['d5JjP', 'address/rerun', request],
    ['bZ2YR', 'negative/rerun', 'ButtonXs'],
    ['V32qtE', 'negative/run', 'ButtonXs'],
    ['rDvJ3', 'negative/all', 'ButtonXs'],
  ])
    chain.row(
      chain.part(chain.board, slot),
      `chain/${slot}/${role}`,
      null,
      ref,
    );

  const review = region('E42tn1');
  const exceptions = review.part(review.board, 'WHKEz');
  review.row(
    review.part(exceptions, 'studio927'),
    'review/tabs',
    null,
    'Tab',
    'TabActive',
  );
  review.row(
    review.part(exceptions, 'gm9Mi'),
    'status/copy',
    null,
    null,
    'ButtonXs',
  );
  review.row(review.part(exceptions, 'cFXOR'), 'exceptions/heading', null);
  for (const id of ['wGgXO', 'LLcVE'])
    review.row(review.part(review.board, id), `illustration/${id}`, null);
  const selected = review.part(review.board, 'B0GA2');
  review.row(selected, 'route/selected', 'TabActive', null, 'ButtonXs', null);
  const focus = '定位到画布实体';
  const action = children(selected)[2];
  const label = children(action).find((n) => n.type === 'text')?.content;
  if (
    label !== focus ||
    children(children(selected)[0])[0]?.content !== '按接口浏览'
  )
    review.fail('route/selected/action', label, `按接口浏览 / ${focus}`);
  // Only exact action labels, never prose about the legacy UI or system dialogs.
  for (const node of walk(review.board)) {
    if (node.type !== 'text') continue;
    const label = node.content?.trim();
    if (
      label === '在实体检查器查看' ||
      (label === focus && !children(action).includes(node))
    )
      review.fail(
        `review/${node.id}`,
        label,
        'entity action only in selected route example',
      );
  }
  return errors;
}
