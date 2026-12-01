# desktop-ui-kit

Presentational primitives shared by the desktop renderer and its feature
libraries: the `react-resizable-panels` wrappers, the `cn` class-name helper, the
shared controls, menus, dialogs, key caps and domain palettes.

The domain palettes use the schema vocabulary and work across the renderer and
canvas.

## The design-system layer

The components follow the shadcn/ui model: the source lives here, compiled by
this project's build like any other library file, rather than arriving as a
black-box runtime dependency. `components.json` exists so the CLI can still add a
component from the registry:

```bash
pnpm dlx shadcn@latest add dialog --cwd libs/desktop/ui-kit
```

Anything the CLI writes is reviewed, renamed to this project's conventions and
compressed to the desktop density below.

### One owner per decision

- **Density.** `controlVariants` in `components/button/Button.tsx` owns the
  height and type scale (`xs` 24px, `sm` 28px, `md` 32px, `icon` 28px). A
  modelling window packs a toolbar, two rails and a console into one screen, so a
  control is shorter than a web form's by default.
- **Colour.** Use semantic utilities such as `bg-surface`, `text-muted-foreground` and
  `ring-ring`. The renderer defines the theme in `apps/desktop/src/renderer/styles.css`.
  `src/tokens/categoryVisuals.ts` supplies the same domain colors to Tailwind and SVG.
- **Motion.** Overlays use `tw-animate-css` with the user's reduced-motion preference.
- **Icons.** `lucide-react`, the same set the app uses, so a glyph means the same
  thing in a sheet and in the header.

`data-slot` marks every primitive's root so a caller can restyle one element
without a new prop or a `className` guess.

### Content scanning

Tailwind v4 scans from the CSS entry point and stops at the app directory, so the
app's stylesheet names this library in an `@source` rule. A class used only here
and not declared there compiles to nothing; see
`docs/rfc-phase-1-ui-infra-and-command-palette.md` §3.3.

### Testing

`../testing/vitest.setup.ts` supplies jsdom storage, pointer capture, scrolling and
geometry for shared control tests.
