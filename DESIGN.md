---
name: Evidence Studio Design System
version: "1.0"
status: active
theme: light
sources:
  css: apps/desktop/src/renderer/styles.css
  generated_css: libs/desktop/ui-kit/src/tokens/theme.generated.css
  generated_ts: libs/desktop/ui-kit/src/tokens/theme.generated.ts
  domain_tokens: libs/desktop/ui-kit/src/tokens/categoryVisuals.ts
  flow_tokens: libs/desktop/ui-kit/src/tokens/flowVisuals.ts
  http_tokens: libs/desktop/ui-kit/src/tokens/httpMethodVisuals.ts
  library: docs/ui.lib.pen
  canvas: docs/workbench.pen
fonts:
  sans: "'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif"
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
colors:
  background: "#f8fafc"
  surface: "#ffffff"
  foreground: "#0f172a"
  muted: "#f1f5f9"
  secondary_foreground: "#334155"
  muted_foreground: "#64748b"
  border: "#e2e8f0"
  border_strong: "#cbd5e1"
  primary: "#2f5d8f"
  primary_foreground: "#ffffff"
  primary_hover: "#274c76"
  accent: "#e8eef6"
  destructive: "#b42318"
  destructive_subtle: "#fef2f2"
  destructive_border: "#fecaca"
  warning: "#92400e"
  warning_subtle: "#fffbeb"
  warning_border: "#fde68a"
  success: "#166534"
  success_subtle: "#ecfdf5"
  success_border: "#a7f3d0"
  info: "#1e40af"
  info_subtle: "#eff6ff"
  info_border: "#bfdbfe"
  neutral_dot: "#94a3b8"
  code_surface: "#1e293b"
  code_foreground: "#e2e8f0"
  code_key: "#7dd3fc"
  code_string: "#6ee7b7"
  code_literal: "#fcd34d"
  code_keyword: "#8250df"
  domain_context: "#334155"
  domain_context_subtle: "#f1f5f9"
  domain_context_border: "#64748b"
  domain_evidence: "#9f1239"
  domain_evidence_subtle: "#ffe4e9"
  domain_evidence_border: "#e11d48"
  domain_participant: "#145f30"
  domain_participant_subtle: "#e2f5e9"
  domain_participant_border: "#2f855a"
  domain_role: "#8e3e0e"
  domain_role_subtle: "#fef3c7"
  domain_role_border: "#b45309"
  dev_accent: "#2563eb"
  dev_subtle: "#eff6ff"
  dev_border: "#bfdbfe"
  canvas_dev_bg: "#f3f6fa"
  canvas_dev_grid: "#cbd5e1"
  flow_primary: "#2563eb"
  flow_shared: "#64748b"
  flow_breach: "#c2410c"
  edge_stroke: "#475569"
  edge_engineering_stroke: "#94a3b8"
  domain_context_business: "#f8fafc"
  domain_context_border_muted: "rgb(100 116 139 / 0.35)"
  domain_evidence_business: "#fff5f7"
  domain_evidence_border_muted: "rgb(225 29 72 / 0.36)"
  domain_participant_business: "#f2fbf5"
  domain_participant_border_muted: "rgb(47 133 90 / 0.36)"
  domain_role_business: "#fffbeb"
  domain_role_border_muted: "rgb(180 83 9 / 0.38)"
  http_get_text: "#1d4ed8"
  http_get_bg: "#eff6ff"
  http_get_border: "#bfdbfe"
  http_post_text: "#15803d"
  http_post_bg: "#ecfdf5"
  http_post_border: "#a7f3d0"
  http_put_text: "#b45309"
  http_put_bg: "#fffbeb"
  http_put_border: "#fde68a"
  http_delete_text: "#b91c1c"
  http_delete_bg: "#fef2f2"
  http_delete_border: "#fecaca"
  ring: "#2f5d8f59"
  story_shadow: "#0f172a0a"
# Alias identity matters even when two colors happen to match.
css_aliases:
  popover: surface
  card: surface
  card-foreground: foreground
  popover-foreground: foreground
  secondary: muted
  input: border-strong
  accent-foreground: foreground
cel_overrides:
  muted: code-surface
  foreground: code-foreground
  secondary-foreground: code-foreground
  muted-foreground: code-foreground
  primary: code-key
  code-keyword: code-key
  success: code-string
  warning: code-literal
  destructive: code-literal
design_colors:
  flow-negative: "#dc2626"
  debug-ready: "#2563eb"
  debug-passed: "#16a34a"
  debug-async: "#7c3aed"
  debug-async-border: "#c4b5fd"
  debug-breach: "#d97706"
  modal-scrim: "#0f172a59"
  sheet-scrim: "#0f172a2e"
  overlay-shadow: "#0f172a24"
  segment-shadow: "#0f172a0d"
  progress-track: "#ffffff26"
  clear: "#00000000"
  brand-wash: "#2f5d8f1a"
  route-selection: "#2f5d8f0d"
design_aliases:
  domain-evidence-simplified: domain-evidence-business
  domain-participant-simplified: domain-participant-business
  domain-role-simplified: domain-role-business
# Shared lengths use CSS px and unitless Pencil numbers.
metrics:
  text-control-xs: 11
  text-control: 12
  text-control-md: 13
  spacing-control: 28
  spacing-control-md: 32
  spacing-control-xs: 24
  spacing-control-gap: 6
  spacing-card: 12
  story-shadow-blur: 2
# Graph-only paint and protected geometry. Not surface or brand aliases.
graph:
  context_radius: 8
  participant_radius: 12
  role_radius: 12
  badge_fill: "#fef7e0"
  badge_border: "rgb(180 83 9 / 0.42)"
  badge_text: "#78350f"
  role_refs: "#94a3b8"
  outgoing: "#2563eb"
  incoming: "#7c3aed"
  plays_role: "#d97706"
  signs: "#0f766e"
  actor_ring: "#925b08"
  recipient_ring: "#6553a0"
  frozen_stroke: "#64748b"
  http_fallback_text: "#334155"
  http_fallback_bg: "#f1f5f9"
  http_fallback_border: "#cbd5e1"
shadows:
  overlay: "0 10px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)"
  hud: "0 4px 12px 0 rgb(0 0 0 / 0.08)"
  card-business: "0 1px 2px rgb(15 23 42 / 0.05), 0 4px 10px -2px rgb(15 23 42 / 0.06)"
  card-engineering: "0 1px 2px rgb(15 23 42 / 0.06), 0 2px 6px -1px rgb(15 23 42 / 0.04)"
radii:
  evidence_node: 2
  xs: 4
  sm: 6
  md: 8
  lg: 12
  pill: 9999
layout:
  topbar_height: 44
  dashboard_navbar_height: 56
  dashboard_footer_height: 32
  flow_rail_width: 264
  companion_width: 460
  settings_modal_height: 680
  delivery_sheet_max_width: 1180
  chain_debug_sheet_width: 760
  settings_modal_width: 960
  ledger_dialog_max_width: 1120
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  disclosure-expand:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  panel-toggle:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
  flow-pulse:
    duration: 1100ms
    delay: 0ms
    timingFunction: linear
date: 2026-12-15 17:28:56
updated: 2026-12-15 18:16:09
---

# Evidence Studio — DESIGN.md

Evidence Studio is a desktop workbench for **Fulfillment Modeling (履约建模法)**. This document is the single source of truth shared by human designers, frontend engineers, and AI coding agents across `apps/desktop`, `libs/desktop/*`, and `docs/workbench.pen`.

---

## 1. Visual Theme & Atmosphere

- **Tone**: Calm, precision-engineered, paper-like editorial workspace. High information density without visual noise — closer to Linear, Raycast, and Apple Pro tools than marketing SaaS.
- **Light-First Clarity**: Cool slate ground (`background`) paired with crisp white working surfaces (`surface`) and 1px hairline dividers (`border`). Heavy drop shadows are reserved strictly for floating overlays (HUD docks, popovers, dialogs).
- **Story-First, Zero-Shift Lens Switching**: The workbench centers on the business story timeline (`StoryFirstStage`) with the 4-color fulfillment graph as a synchronized companion (`CompanionGraphPane`). Switching between **Business Lens (业务视角)** and **Engineering Lens (工程视角, `⇧D`)** reveals API contracts, field provenance, and CEL rules _in-place_ without shifting outer pane geometry.
- **Functional Color Only**: Neutral chrome stays restrained so **4-color domain modeling semantics** (Rose = Evidence, Green = Participant, Amber = Role, Slate = Context) and **delivery gate statuses** (Pass / Warning / Blocker) read instantly at a glance.

---

## 2. Color Palette & Semantic Roles

Every color in CSS (`--color-*`) and `docs/workbench.pen` (`$*`) MUST reference a semantic token. Never hardcode raw hex values in components or design frames.

### 2.1 Neutrals & Surfaces

| Token                  | Role                                                                           |
| ---------------------- | ------------------------------------------------------------------------------ |
| `background`           | App canvas ground, secondary pane ground, modal footer strip                   |
| `surface`              | Primary cards, TopBar, FlowNavigatorRail, Dialog/Sheet body, inputs            |
| `muted`                | Hover fills, segmented control tracks, subtle table headers, code-free banners |
| `foreground`           | Primary headings, active titles, dark CTA button (`交付`)                      |
| `secondary-foreground` | Body prose, secondary button labels, table values                              |
| `muted-foreground`     | Captions, metadata, timestamps, placeholders, inactive icons                   |
| `border`               | Default 1px hairline divider and card/control border                           |
| `border-strong`        | Input borders, emphasized dividers, engineering canvas grid dots               |
| `neutral-dot`          | Unconfigured status dot, secondary edge strokes                                |

### 2.2 Brand & Interactive Accent

| Token                | Role                                                                         |
| -------------------- | ---------------------------------------------------------------------------- |
| `primary`            | Brand mark, primary confirm CTA, active navigation text, focus ring (`ring`) |
| `primary-hover`      | Hover state for primary CTA                                                  |
| `primary-foreground` | Text/icons on `primary` or dark `foreground` buttons                         |
| `accent`             | Selected navigation row fill, active icon toggle fill, selected card tint    |

### 2.3 Semantic Status & Gates

| Intent                | Roles (text, subtle fill, border) | Usage                                                          |
| --------------------- | --------------------------------- | -------------------------------------------------------------- |
| Success / Ready       | `success`                         | Synced delivery, passed checks, hardened steps, ready AI       |
| Warning / Triage      | `warning`                         | Pending assumptions, unsaved changes, breaking contract alerts |
| Destructive / Blocker | `destructive`                     | Delivery blockers, failed assertions, negative/breach errors   |
| Info / Hardening      | `info`                            | Background hardening, provenance popovers, dev highlights      |

Use the base token, its `-subtle` and `-border` companions respectively.

### 2.4 Evidence 4-Color Domain Semantics (Strict)

These 4 colors encode Peter Coad's 4-color archetype model across both the **Companion Graph** and **Story Pictogram Chips** (`SemanticTermChip`). Never swap their meanings.

| Domain Archetype                | Chinese  | Role               | Protected node radius                |
| ------------------------------- | -------- | ------------------ | ------------------------------------ |
| Evidence (Moment-Interval)      | 凭证     | domain-evidence    | radii.evidence_node (crisp document) |
| Participant (Party-Place-Thing) | 参与元素 | domain-participant | graph.participant_radius             |
| Role                            | 角色     | domain-role        | graph.role_radius                    |
| Context (Bounded Context)       | 业务边界 | domain-context     | graph.context_radius                 |

Use the base role for text, and its -subtle, -business, -border and -border-muted roles for chips, canvas fills and strokes. Graph geometry, dash patterns, opacities and labels are not skin controls.

### 2.5 Engineering Lens, Dark Code Surface & HTTP Methods

- Engineering canvas: canvas-dev-bg, canvas-dev-grid and dev-accent/subtle/border.
- Dark contract surface: code-surface/foreground/key/string/literal/keyword. CEL overrides are local.
- HTTP pills: http*{get,post,put,delete}*{text,bg,border}. PATCH intentionally shares PUT; unknown verbs use graph.http*fallback*\*.

---

## 3. Typography Rules

- UI: `fonts.sans`. Code, IDs, routes and CEL: `fonts.mono`.
- **Numeric Discipline**: Always apply `tabular-nums` (`font-variant-numeric: tabular-nums`) on step counts (`3/5 步`), zoom percentages (`100%`), entity counts, prices, and HTTP status codes.

| Role                       | Size        | Weight    | Line Height | Color Token             | Usage                                                   |
| :------------------------- | :---------- | :-------- | :---------- | :---------------------- | :------------------------------------------------------ |
| **Dashboard Hero**         | `24px`      | `700`     | `1.3`       | `$foreground`           | Cold-start Dashboard headline                           |
| **Stage / Modal Title**    | `16px–18px` | `600–700` | `1.35`      | `$foreground`           | Story title, Settings section heading, Dialog title     |
| **Card / Section Heading** | `13px–14px` | `600`     | `1.4`       | `$foreground`           | TopBar project name (`13px`), step headers, card titles |
| **Body & Controls**        | `12px–13px` | `400–500` | `1.5`       | `$secondary-foreground` | Descriptions, form inputs, buttons, nav items (`12px`)  |
| **Micro / Badges / Meta**  | `11px`      | `500–600` | `1.35`      | `$muted-foreground`     | Section eyebrows, badges, Kbd chords, footer status     |
| **Code & Contract**        | `11px–12px` | `400–500` | `1.5`       | `$code-foreground`      | OpenAPI JSON, CEL expressions, HTTP paths               |

---

## 4. Layout & Spacing Principles

- **Base Grid**: `4px` micro-unit, `8px` standard rhythm (`gap: 4 / 6 / 8 / 12 / 16 / 20 / 24`).
- **Dashboard**: `1024 × 680` default, `900 × 600` minimum. Header and footer follow `layout.dashboard_navbar_height` and `layout.dashboard_footer_height`. Scroll the template list; do not scale the page to fit.
- **Workbench Shell (`1440 × 900` reference viewport)**: `264 / 716 / 460` (`264 / 456 / 460` at `1180 × 760`). Splitters overlay the column boundaries. Changing lenses moves no boundary.
  - **TopBar (`WorkbenchTopBar`)**: Fixed `layout.topbar_height`, `bg-surface`, `1px` bottom `$border`, macOS traffic-light safe inset (`86px` left). Three-column grid:
    1. Left: `[◧ SidebarToggle]` + `ProjectName` + `SaveStatus` (+ optional `保存到本地项目…` for drafts)
    2. Center: Segmented `ToggleGroup` (`业务视角` | `工程视角 ⇧D`)
    3. Right: `[● 交付 / 交付就绪 N/M 步 ↗]` → `[◨ CompanionGraphToggle]` → `[🔍 ⌘K]` → `[⚙ Settings]`
  - **Left Rail (`FlowNavigatorRail`)**: Default `layout.flow_rail_width` (resizable), `bg-surface`, `1px` right `$border`.
    - Header (`38px`): `流程导航` + `折叠全部` (ghost/icon-xs).
    - `Workbench.Rail` → `FlowNavigatorRail` → inline `FlowFilterBar`: `[搜索流程…]` (Input/sm), `[仅未就绪]` (outline/xs, accent when pressed) and `[全部 ⌄]` (SelectField/sm). Never move these into a popover.
    - Show applicable sections in order: `待确认收件箱` (assumptions and disputes) → `端到端旅程` (acts / 幕) → `业务故事` (by context, with 主线 / 片段 / 违约 roles) → `自动推导流程` → `支撑域` → `查阅故事`. In `commodity-rfp`, `主线 · 直接签约` belongs to 商品销售订单, not a journey.
    - Distinguish `暂无业务流` from a filtered `没有匹配的业务流`. The initial empty inbox is absent; after the last item show `暂无待确认项`. Only pending assumptions produce the independent top-bar `待确认 N` (outline/xs), alongside the dark delivery action.
  - **Center Main Stage (`StoryFirstStage`)**: Flex-1 fluid width, `bg-surface` / `bg-background`.
    - Top: Story title, optional `链式联调` button (Engineering Lens only), readiness counter (`已就绪 N/M 步`).
    - Body: Vertical stack of expandable Story Step Cards (`PictogramSentenceRow` + evidence table + inline `StepEngineeringXRay` in Engineering Lens).
    - Bottom Dock: Pinned 1-line `EditorAiComposer` (`bg-surface`, `1px` top `$border`, expands upward into `CanvasConversationDock`).
  - **Right Pane (`CompanionGraphPane`)**: Collapsible/resizable, `bg-background`, `1px` left `$border`.
    - Header (`32px`): `伴随四色图` + `[⊞ 台账 ⌘1]` button.
    - Overlays: Top-left `CanvasScopeLegendPill` (`[全部 ⌄] [?]`), floating `FlowActiveBanner`, bottom-center `FloatingCanvasDock` (`- 100% + ⛶ 🗺`).
- **Sheets & Modals**:
  - **Delivery Sheet (`DeliverySheet`)**: Slides from right below TopBar (`top-11`), width `min(94vw, 1180px)` below `xl`, then `min(84vw, 1180px)` (1279 → 1280 jumps from 1180 to 1075.2), 3 tabs (`OpenAPI 3.1 契约` | `会话变更 (Diff)` | `Bruno 黑盒验收`) + collapsible `DeliveryPreflightBar` at top of scroll area.
  - **Chain Debug Drawer (`ChainDebugDrawer`)**: Non-modal sheet from right (`top-11`), width `min(94vw, 760px)`, tabs `正向联调` | `负向用例`. Opening below 1360 collapses the rail; closing leaves it collapsed until manually reopened.
  - **Unified Settings (`SettingsModal`)**: Centered modal (`960 × 680` maximum with 16px viewport gutters; `960 × 648` / `868 × 568` on Dashboard), left sidebar grouped into `项目与交付 · 当前工作区` (`交付与契约`, `验收与门禁`) and `本机与应用 · 仅本机生效` (`AI 模型服务`, `本地 CLI 助手`, `工作台与通用`), scrollable content, fixed footer with independent actions (`预览 config.json` whenever a workspace draft exists, **plus** `刷新配置` on AI/CLI). Open on delivery in a workspace; on Dashboard show only the three local tabs, starting on AI. Keep `取消` / `保存并应用`.
  - **Entity Ledger (`DomainLedgerTable` Dialog)**: Centered modal (`max-w-[1120px]`, `h-[min(80vh,720px)]`), title `实体总台账` + `导出 CSV`, filter tabs (`全部对象` | `业务凭证` | `已绑定接口`), `显示技术列` checkbox, search input, 5-column table with `在画布定位`.

---

## 5. Elevation, Borders & Radius

- **Border-First Hierarchy**: Prefer `1px solid $border` over shadows for resting cards and panels.
- `radii`: `xs` for compact controls and chips, `sm` for standard controls and navigation, `md` for cards, `lg` for modals, `pill` for fully rounded surfaces. Keep graph silhouettes independent.
- `shadows`: overlay, hud, card-business and card-engineering are CSS-only. Story cards use `story-shadow-blur` and `story_shadow`.

---

## 6. Component Stylings

<!-- theme:begin sha256:ae594afdc2c15ff65166d72628c1f9de50c5fcd702e42603091eb9cd9ac3e554 -->

| Size | Height (px) | Font (px) | Radius (px) |
| ---- | ----------- | --------- | ----------- |
| xs   | 24          | 11        | 4           |
| sm   | 28          | 12        | 6           |
| md   | 32          | 13        | 6           |

<!-- theme:end -->

- **Primary CTA (Delivery)**: High-contrast dark pill/button (`fill: $foreground`, `text: $primary-foreground`, status dot `6px` in `$success` / `$warning` / `$destructive`, tabular progress chip `bg-primary-foreground/15`).
- **Primary CTA (Forms / Modals)**: Brand (`fill: $primary`, hover `$primary-hover`, `text: $primary-foreground`, `radius-control`).
- **Control sizes**: `xs` uses `spacing-control-xs` / `text-control-xs` (compact radius); `sm` uses `spacing-control` / `text-control`; `md` uses `spacing-control-md` / `text-control-md`. `icon` and `icon-xs` are square sm and xs targets. Focus, loading and disabled states retain the size. Dashboard open is outline/md and submit is default/md; both share the standard radius with sm, not its height.
- **Secondary / Outline Button**: `fill: $surface`, `border: $border`, `text: $foreground`, hover `$muted`, `radius-control`.
- **Ghost / Icon Button**: Transparent resting, hover `$muted`, active/expanded `fill: $accent`, `text: $primary`.
- **Kbd Chord**: `height: 18px`, `padding: 0 4px`, `radii.xs`, `fill: $muted`, `border: $border`, `10px–11px` mono/sans `$muted-foreground`.
- **Semantic Term Chip (in Story Sentences)**: Inline bordered chip using the exact 4-color domain tokens (`domain-role-*` for actors, `domain-evidence-*` for evidence documents, `domain-participant-*` for participants), `radii.xs`, `12px` medium.

---

## 7. Motion & Micro-interaction

Motion in Evidence Studio is **calm, fast, and strictly functional** — closer to Linear and Apple Pro tools than marketing web apps. Every animation must clarify spatial continuity or confirm an action; nothing loops for decoration, and high-frequency workbench operations remain instantaneous.

### 7.1 Motion Tokens (Google `DESIGN.md` Schema)

| Motion role         | Workbench usage                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `state-change`      | Button hover/active fills, nav row highlights, focus rings, segmented lens pill slide, in-place status flips                                                                                                  |
| `disclosure-expand` | Story step accordion expand/collapse, inline `StepEngineeringXRay` reveal, `DeliveryPreflightBar` disclosure, `FlowNavigatorRail` context groups / `JourneyActs` / branch trees / `TriageInboxSection` expand |
| `panel-toggle`      | `FlowNavigatorRail` (`⌘B`) and `CompanionGraphPane` collapse/expand, `EditorAiComposer` upward dock expansion                                                                                                 |
| `surface-enter`     | `DeliverySheet` (`⌘E`) and `ChainDebugDrawer` right slide-in; `SettingsModal` and ledger (`⌘1`) entrance                                                                                                      |
| `surface-exit`      | Sheets, drawers, popovers, and modals dismissing (exits are ~30% faster than entrances and accelerate out)                                                                                                    |
| `flow-pulse`        | Directional travel on the active story edge; the only repeating motion besides loading indicators and skeletons                                                                                               |

### 7.2 What Moves vs. No-Motion Zones (Frequency Gate)

- **Delight scales inversely with frequency**: Frequent modeling operations must feel immediate; only structural surface transitions carry travel.
- **Strict No-Motion Zones (`0ms`)**:
  - Outer 3-column pane geometry during Business ↔ Engineering Lens toggle (`⇧D`) — **zero-shift**.
  - `CommandPalette` (`⌘K`) opens, filters, navigates and closes instantly. Filtering and keyboard tree navigation in `FlowNavigatorRail` and `DomainLedgerTable` are also instant.
  - Direct manipulation (canvas pan, drag, and zoom; pointer and keyboard splitter resizing).
  - Text selection, cursor focus, and inline numeric counter ticks (`tabular-nums`).
- **Emerge from Trigger & Confirm In-Place**:
  - `EditorAiComposer` expands upward from its pinned bottom bar (`transform-origin: bottom`); modals enter with subtle scale (`0.98 → 1`, never `scale(0)`).
  - Confirm actions on the control that triggered them (e.g., assumption confirm button transitions in-place to `✓ 已拍板` while the TopBar delivery meter updates); reserve corner toasts strictly for detached background or clipboard events.

### 7.3 Easing Intent, Interruptibility & Performance

- **Asymmetric Easing**: Surfaces entering the viewport decelerate (`surface-enter`); surfaces leaving accelerate (`surface-exit`); in-place state transitions use `state-change`.
- **Interruptible by Default**: Reversing a sheet, drawer, or accordion mid-flight must smoothly reverse from its current frame — never snap, lock input, or replay from the start.
- **Limit animated properties**: Prefer `transform` and `opacity` for spatial effects. Use color, border and subtle shadow for state feedback. Animate grid tracks only for disclosures (`0fr ↔ 1fr`) and explicit pane toggles. **Never** use `transition: all` and **never** animate `width`, `height`, `top`, or `left`.
- **Reduced Motion (`@media (prefers-reduced-motion: reduce)`)**: Preserve immediate state and focus feedback. Spatial effects and loops opt in only under `prefers-reduced-motion: no-preference`; reduced mode shows their final states immediately.

---

## 8. Interaction States & Keyboard Shortcuts

- **Draft**: an unconfigured composer opens an unsent local draft with the original text. Only explicit saving invokes the system directory picker.
- **Independent indicators**: hide successful autosaves. `待确认 N` counts pending assumptions only, alongside delivery progress. Hide the button at zero; disputes live independently in the inbox. Story-local `待拍板` remains valid.
- **Focus Ring**: `2px solid var(--color-ring)` (`--color-ring`) with `focus-visible` only.
- **Paired States**: If an element has hover motion or tint, provide matching `focus-visible` and `:active` feedback (`active:scale-[0.985]` only on tactile primary CTAs, never on dense list rows or cards).
- **Canonical Keyboard Shortcuts**:
  - `⇧D`: Toggle Business / Engineering Lens
  - `⌘K`: Open Command Palette
  - `⌘1`: Open Entity Ledger Dialog
  - `⌘E`: Open Delivery Sheet
  - `⌘L`: Focus Canvas AI Composer
  - `⌘B`: Toggle Flow Navigator Rail
  - `⌘,`: Open Unified Settings Modal
  - `⌘O` / `⌘N` / `⌘I`: Dashboard Open / New Project / AI Draft

---

## 9. Do's and Don'ts (Guardrails)

- **DO** bind every color in code (`--color-*` / Tailwind semantic classes) and in `docs/workbench.pen` (`$*`) to the tokens in Section 2, and every transition to the `motion.*` tokens in Section 7.
- **DO** preserve zero-shift geometry when toggling Business ↔ Engineering Lens (`⇧D`).
- **DO** keep all 4-color domain roles strictly consistent across graph nodes, story chips, and ledger badges.
- **DO** keep `FlowNavigatorRail` search & filters inline below the header, and model health checks inside `DeliveryPreflightBar`.
- **DON'T** introduce decorative purple/neon gradients, glassmorphism blur backdrops, or arbitrary off-palette hex colors.
- **DON'T** use `transition: all`, `scale(0)` modal pops, `hover:scale` on dense workbench cards, pulsing status dots, or list stagger-spam.
- **DON'T** reintroduce retired UI surfaces: standalone Entity Inspector (`对象详情`), standalone Model Health Drawer (`模型合理性检查` / `ProblemsPanel`), floating `FilterPopover`, or TopBar `待拍板` pill.
- **DON'T** omit `tabular-nums` on dynamic counters, step progress, or numeric tables.

---

## 10. Agent Implementation & Sync Guide

1. **Theme**: Edit frontmatter here only. Run `pnpm design:plan` to review changes, then `pnpm design:sync` in a dedicated worktree. Commit the generated CSS, TypeScript and table with the contract. Never patch generated values or individual instances. The renderer imports the static Tailwind theme; local CEL aliases stay on the contract viewer. Fonts follow the shipped UI stack and Tailwind monospace defaults.
2. **Design Canvas (`docs/workbench.pen`)**: Use `ui` → `ui.lib.pen` beside the canvas. Keep shared styles on masters. Instances may set copy, icon, state, position, dimensions or slot content, not style. Shared `colors` map underscores to hyphens (`--color-*`, `$ui:*`); `domain_*_business` / `*_border_muted`, edges, flows and HTTP method roles follow the respective TypeScript sources above (PATCH uses PUT). `css_aliases` and `cel_overrides` are code-only; `design_*` is illustration-only. `metrics` map directly, `radii.sm/md` to `radius-control/card`, `layout` to `spacing-*` except the two JS pane defaults. `motion-duration-*-ms` uses numeric milliseconds; `motion-ease-*` stores the exact timing function.
   - Row 0: `00 · Evidence Studio / Design System & Tokens`
   - Row 1 (`01a`–`01e`): Dashboard states & Create Project / Drop Overlay
   - Row 2 (`02a`–`02f`): Core Workbench Views (Business Lens, Engineering Lens, Delivery Sheet, Overlays, Domain Zoom, Variation Comparison)
   - Row 3 (`03a`–`03e`): Unified Settings (5 Tabs)
   - Row 4 (`04a`–`04f`): Local draft & save, conversation, confirmation, provenance, chain debug and Bruno review. `04c` uses the procurement assumption fixture, not the `02a` story. Example counts are not product constants.
3. **Verification**: `workspace:docs-check` checks references, overrides and literal paints, and compares the token contract in this file, renderer CSS and Pencil. `workspace:desktop-motion-check` rejects legacy motion classes. Packaged Chromium smoke tests run both motion preferences.
4. **Acceptance**: Run `pnpm design:check` or `pnpm docs:check`. Offline agreement is not a visual sign-off. Reopen a relocated copy with the consumer before replacing a pair; verify both changed styles and unchanged local labels.

### Pencil 2.28 sizing and review

`width` and `height` accept numbers or sizing modes, **not** `$variables`: a binding can silently collapse a pane to zero. `metadata: { type: "studioSize", height: "spacing-control" }` records the intended metric on the master. Change the numeric fallback together with its variable, never on each instance. For example, after changing the library variable, run this in Pen **on a copy of the library**, save and reopen the pair:

```js
const values = GetVariables().variables;
for (const n of Get((node) => (node.metadata?.type === "studioSize" ? node : undefined))) {
  for (const dim of ["width", "height"]) {
    const key = n.metadata[dim];
    if (key && values[key]?.type === "number" && n[dim] !== values[key].value) {
      Update(n.id, { [dim]: values[key].value });
    }
  }
}
```

| Library family                                          | Code and state owner                                                                                                          | Instance content                                                                           |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Button, inputs, Select, Badge, Alert, Kbd, Tabs, Toggle | UI Kit controls (rest, focus, pressed, disabled, busy, selected and feedback examples); `Delivery` is the dark button variant | Label, icon, state variant. Choose a size master instead of pinning the instance height.   |
| Toolbar, Workbench, Nav, Tools, Dock                    | `WorkbenchTopBar`, `EditorScreen`, `FlowNavigatorRail`, `FloatingCanvasDock`, `EditorAiComposer`                              | Project/save state, independent progress and pending actions, pane slots, zoom and prompt. |
| Composer, Card, Story, SelectedStory, Term              | `DashboardAiComposer`, UI Kit `Card`, `StoryScriptView`, `SemanticTermChip`                                                   | Business data and step content slots; preserve domain roles.                               |
| Settings, Dialog, Sheet                                 | `SettingsModal`, `WorkbenchDialog`, `DeliverySheet`, `ChainDebugDrawer`                                                       | Viewport bounds, navigation, scroll body and independent action slots.                     |

Use the packaged motion smoke for the dashboard draft, both settings scopes, both lenses, sheet focus, 1279/1280 and 1359/1360 boundaries, and the final assumption. The desktop team must separately verify system file drops and native dialogs on macOS/Windows, live AI streaming/rollback with a configured provider, dispute-only evidence and negative runs against a test service. The `04b`, `04e` and `04f` illustrations are not evidence of those runs.
