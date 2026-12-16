// Consumer inventory, not a second set of defaults. A new name needs a mapping.
export const motionTokens = {
  'state-change': ['state', 'state'],
  'disclosure-expand': ['disclosure', 'enter'],
  'panel-toggle': ['panel', 'enter'],
  'surface-enter': ['enter', 'enter'],
  'surface-exit': ['exit', 'exit'],
  'flow-pulse': ['flow', 'flow'],
};
const groups = {
  sources:
    'css generated_css generated_ts domain_tokens flow_tokens http_tokens library canvas',
  fonts: 'sans mono',
  colors: `background surface foreground muted secondary_foreground muted_foreground border border_strong
    primary primary_foreground primary_hover accent destructive destructive_subtle destructive_border
    warning warning_subtle warning_border success success_subtle success_border info info_subtle info_border
    neutral_dot code_surface code_foreground code_key code_string code_literal code_keyword
    domain_context domain_context_subtle domain_context_border domain_evidence domain_evidence_subtle domain_evidence_border
    domain_participant domain_participant_subtle domain_participant_border domain_role domain_role_subtle domain_role_border
    dev_accent dev_subtle dev_border canvas_dev_bg canvas_dev_grid flow_primary flow_shared flow_breach edge_stroke edge_engineering_stroke
    domain_context_business domain_context_border_muted domain_evidence_business domain_evidence_border_muted
    domain_participant_business domain_participant_border_muted domain_role_business domain_role_border_muted
    http_get_text http_get_bg http_get_border http_post_text http_post_bg http_post_border
    http_put_text http_put_bg http_put_border http_delete_text http_delete_bg http_delete_border ring story_shadow`,
  css_aliases:
    'popover card card-foreground popover-foreground secondary input accent-foreground',
  cel_overrides:
    'muted foreground secondary-foreground muted-foreground primary code-keyword success warning destructive',
  design_colors: `flow-negative debug-ready debug-passed debug-async debug-async-border debug-breach
    modal-scrim sheet-scrim overlay-shadow segment-shadow progress-track clear brand-wash route-selection`,
  design_aliases:
    'domain-evidence-simplified domain-participant-simplified domain-role-simplified',
  metrics: `text-control-xs text-control text-control-md spacing-control spacing-control-md spacing-control-xs
    spacing-control-gap spacing-card story-shadow-blur`,
  radii: 'evidence_node xs sm md lg pill',
  layout: `topbar_height dashboard_navbar_height dashboard_footer_height flow_rail_width companion_width
    settings_modal_height delivery_sheet_max_width chain_debug_sheet_width settings_modal_width ledger_dialog_max_width`,
  motion: Object.keys(motionTokens).join(' '),
  shadows: 'overlay hud card-business card-engineering',
  graph:
    'context_radius participant_radius role_radius badge_fill badge_border badge_text role_refs outgoing incoming plays_role signs actor_ring recipient_ring frozen_stroke http_fallback_text http_fallback_bg http_fallback_border',
};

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
  if (alpha > 1 || !Number.isFinite(alpha)) return;
  const bytes = [...rgb.slice(1, 4).map(Number), Math.round(alpha * 255)];
  if (bytes.every((n) => n >= 0 && n <= 255))
    return bytes.map((n) => n.toString(16).padStart(2, '0')).join('');
}

export const kebab = (key) => key.replaceAll('_', '-');
function fail(path, why) {
  throw new Error(`DESIGN.md: ${path}: ${why}`);
}
function keys(path, obj, required) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    fail(path, 'expected mapping');
  const names = Object.keys(obj);
  if (new Set(names.map(kebab)).size !== names.length)
    fail(path, 'duplicate normalized role');
  for (const name of names)
    if (!required.includes(name))
      fail(`${path}.${name}`, 'unknown role, no consumer');
  for (const name of required)
    if (!Object.hasOwn(obj, name)) fail(`${path}.${name}`, 'missing role');
}
function aliases(group, map, roots) {
  for (const key of Object.keys(map)) {
    const seen = new Set();
    let target = key;
    while (Object.hasOwn(map, target)) {
      if (seen.has(target)) fail(`${group}.${key}`, `cyclic alias ${target}`);
      seen.add(target);
      target = map[target];
    }
    if (!roots.includes(target))
      fail(`${group}.${key}`, `unknown target ${target}`);
  }
}
export function validate(spec) {
  keys('theme', spec, [
    'name',
    'version',
    'status',
    'theme',
    'date',
    'updated',
    ...Object.keys(groups),
  ]);
  for (const [group, fields] of Object.entries(groups))
    keys(group, spec[group], fields.split(/\s+/));
  for (const group of [
    'metrics',
    'layout',
    'radii',
    'graph',
    'colors',
    'design_colors',
  ]) {
    for (const [key, value] of Object.entries(spec[group])) {
      if (
        group.endsWith('colors') ||
        (group === 'graph' && !key.endsWith('_radius'))
      ) {
        if (!color(value)) fail(`${group}.${key}`, 'invalid color');
      } else if (
        !Number.isFinite(value) ||
        value < 0 ||
        (!value &&
          !['radii', 'graph'].includes(group) &&
          key !== 'story-shadow-blur')
      )
        fail(`${group}.${key}`, 'expected unitless px number');
    }
  }
  const shared = Object.keys(spec.colors).map(kebab);
  const css = shared.filter(
    (k) => !/^(http-|flow-|edge-)|-(business|border-muted)$/.test(k),
  );
  aliases('css_aliases', spec.css_aliases, css);
  aliases('cel_overrides', { ...spec.css_aliases, ...spec.cel_overrides }, css);
  aliases('design_aliases', spec.design_aliases, [
    ...shared,
    ...Object.keys(spec.design_colors),
  ]);
  for (const [name, font] of Object.entries(spec.fonts))
    if (typeof font !== 'string' || !/^['"\w ,.-]+$/.test(font) || !font.trim())
      fail(`fonts.${name}`, 'invalid font list');
  for (const [name, value] of Object.entries(spec.shadows)) {
    if (
      typeof value !== 'string' ||
      !value.split(/,\s*/).every((layer) => {
        const m =
          /^(-?\d+px|0) (-?\d+px|0) (\d+px|0)(?: (-?\d+px|0))? (.+)$/.exec(
            layer,
          );
        return m && color(m[5]);
      })
    )
      fail(
        `shadows.${name}`,
        'expected px offsets, blur, optional spread and color',
      );
  }
  const curves = new Map();
  for (const [key, [, ease]] of Object.entries(motionTokens)) {
    const item = spec.motion[key];
    keys(`motion.${key}`, item, ['duration', 'delay', 'timingFunction']);
    const curve = item.timingFunction;
    if (
      !/^[1-9]\d*ms$/.test(item.duration) ||
      item.delay !== '0ms' ||
      typeof curve !== 'string' ||
      !/^(?:linear|ease-out|cubic-bezier\((?:0(?:\.\d+)?|1)(?:, *(?:0(?:\.\d+)?|1)){3}\))$/.test(
        curve,
      )
    )
      fail(`motion.${key}`, 'invalid duration, delay or timing function');
    if (curves.has(ease) && curves.get(ease) !== curve)
      fail(`motion.${key}`, `inconsistent ease-${ease}`);
    curves.set(ease, curve);
  }
}
