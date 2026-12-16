import { createHash } from 'node:crypto';
import { format } from 'prettier';
import { kebab, motionTokens } from './theme-schema.mjs';
import { roleProperties } from './design-tokens.mjs';

const tokens = 'libs/desktop/ui-kit/src/tokens';
export const tsPath = `${tokens}/theme.generated.ts`;
export const cssPath = `${tokens}/theme.generated.css`;
export const rendererPath = 'apps/desktop/src/renderer/styles.css';
export const digest = (text) => createHash('sha256').update(text).digest('hex');
const banner = 'Generated from DESIGN.md by pnpm design:sync. Do not edit.';

async function generated(source, parser) {
  const body = await format(source, { parser, singleQuote: true });
  return `/* ${banner} sha256:${digest(body)} */\n${body}`;
}
export function intact(text) {
  const end = text.indexOf('\n');
  return (
    text.slice(0, end) ===
    `/* ${banner} sha256:${digest(text.slice(end + 1))} */`
  );
}

export function renderTypeScript({ spec }) {
  const { graph, colors, radii, layout } = spec;
  const visuals = Object.fromEntries(
    Object.entries(colors).filter(([key]) =>
      /^(domain|http|flow|edge)_/.test(key),
    ),
  );
  const data = {
    visuals,
    graph: { ...graph, evidence_radius: radii.evidence_node },
    WORKSPACE_PANES: {
      navigator: layout.flow_rail_width,
      companion: layout.companion_width,
    },
  };
  return generated(
    Object.entries(data)
      .map(
        ([key, value]) =>
          `export const ${key} = ${JSON.stringify(value)} as const;`,
      )
      .join('\n'),
    'typescript',
  );
}

function aliases(map) {
  return Object.entries(map)
    .map(([key, target]) => `--color-${key}:var(--color-${target});`)
    .join('\n');
}
export function renderCss({ spec, metrics }) {
  const theme = new Map();
  for (const [role, [duration, ease]] of Object.entries(motionTokens)) {
    const item = spec.motion[role];
    theme.set(`duration-${duration}`, item.duration);
    theme.set(`ease-${ease}`, item.timingFunction);
  }
  theme.set('font-studio', spec.fonts.sans);
  theme.set('font-mono', spec.fonts.mono);
  for (const [key, value] of Object.entries(metrics)) {
    if (!['spacing-flow-rail-width', 'spacing-companion-width'].includes(key))
      theme.set(key, `${value}px`);
  }
  for (const [role, key] of Object.entries({
    compact: 'xs',
    modal: 'lg',
    pill: 'pill',
  }))
    theme.set(`radius-${role}`, `${spec.radii[key]}px`);
  for (const [name, value] of Object.entries(spec.colors)) {
    const key = kebab(name);
    if (/^(http|flow|edge)-|-(business|border-muted)$/.test(key)) continue;
    const domain = /^domain-(\w+)(?:-(\w+))?$/.exec(key);
    theme.set(
      `color-${key}`,
      domain
        ? `theme(categoryVisuals.${domain[1]}.${roleProperties[domain[2] ?? 'text']})`
        : value,
    );
  }
  for (const [name, shadow] of Object.entries(spec.shadows))
    theme.set(`shadow-${name}`, shadow);
  theme.set(
    'shadow-story-card',
    '0 1px var(--story-shadow-blur) var(--color-story-shadow)',
  );
  return generated(
    `@theme static {\n${Array.from(theme, ([k, v]) => `--${k}: ${v};`).join('\n')}\n${aliases(spec.css_aliases)}\n}\n\n/* Local aliases on the dark contract code surface only. */\n.contract-cel {\n${aliases(spec.cel_overrides)}\n}`,
    'css',
  );
}

const marker =
  /<!-- theme:begin sha256:([a-f0-9]{64}) -->\n\n([\s\S]*?)\n\n<!-- theme:end -->/;
export async function renderTable(design, { spec }) {
  const match = marker.exec(design);
  if (
    !match ||
    digest(match[2]) !== match[1] ||
    design.split('<!-- theme:begin').length !== 2 ||
    design.split('<!-- theme:end').length !== 2 ||
    match.index < design.indexOf('\n---\n')
  )
    throw new Error(
      'DESIGN.md: missing or manually edited generated metrics table',
    );
  const rows = ['xs', 'sm', 'md'].map((size) => {
    const suffix = size === 'sm' ? '' : `-${size}`;
    return `| ${size} | ${spec.metrics['spacing-control' + suffix]} | ${spec.metrics['text-control' + suffix]} | ${size === 'xs' ? spec.radii.xs : spec.radii.sm} |`;
  });
  const table = (
    await format(
      `| Size | Height (px) | Font (px) | Radius (px) |\n| --- | --- | --- | --- |\n${rows.join('\n')}`,
      { parser: 'markdown' },
    )
  ).trimEnd();
  return design.replace(
    marker,
    `<!-- theme:begin sha256:${digest(table)} -->\n\n${table}\n\n<!-- theme:end -->`,
  );
}
export async function renderOutputs(design, contract) {
  return new Map([
    [tsPath, await renderTypeScript(contract)],
    [cssPath, await renderCss(contract)],
    ['DESIGN.md', await renderTable(design, contract)],
  ]);
}
