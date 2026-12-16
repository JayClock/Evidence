import { format } from 'prettier';

const tokens = 'libs/desktop/ui-kit/src/tokens';
export const tsPath = `${tokens}/theme.generated.ts`;
const banner = 'Generated from DESIGN.md by pnpm design:sync. Do not edit.';

export async function renderTypeScript({ spec }) {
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
  return format(
    `// ${banner}\n` +
      Object.entries(data)
        .map(
          ([key, value]) =>
            `export const ${key} = ${JSON.stringify(value)} as const;`,
        )
        .join('\n'),
    { parser: 'typescript', singleQuote: true },
  );
}
