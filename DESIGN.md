---
name: Evidence Studio Design System
version: "1.0"
status: active
theme: light
sources:
  css: apps/desktop/src/renderer/styles.css
  dev_tokens: libs/desktop/ui-kit/src/tokens/dev-mode.css
  domain_tokens: libs/desktop/ui-kit/src/tokens/categoryVisuals.ts
  flow_tokens: libs/desktop/ui-kit/src/tokens/flowVisuals.ts
  http_tokens: libs/desktop/ui-kit/src/tokens/httpMethodVisuals.ts
  library: docs/ui.lib.pen
  canvas: docs/workbench.pen
fonts:
  sans: "'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif"
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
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
  domain_context_border_muted: "#64748b59"
  domain_evidence_business: "#fff5f7"
  domain_evidence_border_muted: "#e11d485c"
  domain_participant_business: "#f2fbf5"
  domain_participant_border_muted: "#2f855a5c"
  domain_role_business: "#fffbeb"
  domain_role_border_muted: "#b4530961"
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
radii:
  evidence_node: 2
  xs: 4
  sm: 6
  md: 8
  lg: 12
  pill: 9999
layout:
  topbar_height: 56
  dashboard_navbar_height: 56
  dashboard_footer_height: 32
  flow_rail_width: 274
  companion_width: 389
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
- **Light-First Clarity**: Cool slate ground (`#f8fafc`) paired with crisp white working surfaces (`#ffffff`) and 1px hairline dividers (`#e2e8f0`). Heavy drop shadows are reserved strictly for floating overlays (HUD docks, popovers, dialogs).
- **Story-First, Zero-Shift Lens Switching**: The workbench centers on the business story timeline (`StoryFirstStage`) with the 4-color fulfillment graph as a synchronized companion (`CompanionGraphPane`). Switching between **Business Lens (业务视角)** and **Engineering Lens (工程视角, `⇧D`)** reveals API contracts, field provenance, and CEL rules _in-place_ without shifting outer pane geometry.
- **Functional Color Only**: Neutral chrome stays restrained so **4-color domain modeling semantics** (Rose = Evidence, Green = Participant, Amber = Role, Slate = Context) and **delivery gate statuses** (Pass / Warning / Blocker) read instantly at a glance.

---

## 2. Color Palette & Semantic Roles

Every color in CSS (`--color-*`) and `docs/workbench.pen` (`$*`) MUST reference a semantic token. Never hardcode raw hex values in components or design frames.

### 2.1 Neutrals & Surfaces

| Token (`$var` / `--color-*`) | Hex       | Role                                                                           |
| :--------------------------- | :-------- | :----------------------------------------------------------------------------- |
| `background`                 | `#f8fafc` | App canvas ground, secondary pane ground, modal footer strip                   |
| `surface`                    | `#ffffff` | Primary cards, TopBar, FlowNavigatorRail, Dialog/Sheet body, inputs            |
| `muted`                      | `#f1f5f9` | Hover fills, segmented control tracks, subtle table headers, code-free banners |
| `foreground`                 | `#0f172a` | Primary headings, active titles, dark CTA button (`交付`)                      |
| `secondary-foreground`       | `#334155` | Body prose, secondary button labels, table values                              |
| `muted-foreground`           | `#64748b` | Captions, metadata, timestamps, placeholders, inactive icons                   |
| `border`                     | `#e2e8f0` | Default 1px hairline divider and card/control border                           |
| `border-strong`              | `#cbd5e1` | Input borders, emphasized dividers, engineering canvas grid dots               |
| `neutral-dot`                | `#94a3b8` | Unconfigured status dot, secondary edge strokes                                |

### 2.2 Brand & Interactive Accent

| Token                | Hex       | Role                                                                                                    |
| :------------------- | :-------- | :------------------------------------------------------------------------------------------------------ |
| `primary`            | `#2f5d8f` | Steel-blue brand mark, primary confirm CTA, active navigation text, focus ring (`rgb(47 93 143 / 35%)`) |
| `primary-hover`      | `#274c76` | Hover state for primary CTA                                                                             |
| `primary-foreground` | `#ffffff` | Text/icons on `primary` or dark `foreground` buttons                                                    |
| `accent`             | `#e8eef6` | Selected navigation row fill, active icon toggle fill, selected card tint                               |

### 2.3 Semantic Status & Gates

| Intent                    | Text (`$*`) | Subtle Fill (`$*-subtle`) | Border (`$*-border`) | Usage                                                                 |
| :------------------------ | :---------- | :------------------------ | :------------------- | :-------------------------------------------------------------------- |
| **Success / Ready**       | `#166534`   | `#ecfdf5`                 | `#a7f3d0`            | Synced delivery, passed checks, hardened steps, ready AI              |
| **Warning / Triage**      | `#92400e`   | `#fffbeb`                 | `#fde68a`            | Pending assumptions, unsaved changes, breaking contract alerts        |
| **Destructive / Blocker** | `#b42318`   | `#fef2f2`                 | `#fecaca`            | Delivery blockers, failed assertions, negative/breach errors          |
| **Info / Hardening**      | `#1e40af`   | `#eff6ff`                 | `#bfdbfe`            | In-progress background hardening, provenance popovers, dev highlights |

### 2.4 Evidence 4-Color Domain Semantics (Strict)

These 4 colors encode Peter Coad's 4-color archetype model across both the **Companion Graph** and **Story Pictogram Chips** (`SemanticTermChip`). Never swap their meanings.

| Domain Archetype                    | Chinese  | Text      | Chip / Subtle Fill | Business Canvas Fill | Border    | Node Radius       |
| :---------------------------------- | :------- | :-------- | :----------------- | :------------------- | :-------- | :---------------- |
| **Evidence (Moment-Interval)**      | 凭证     | `#9f1239` | `#ffe4e9`          | `#fff5f7`            | `#e11d48` | `2px` (crisp doc) |
| **Participant (Party-Place-Thing)** | 参与元素 | `#145f30` | `#e2f5e9`          | `#f2fbf5`            | `#2f855a` | `12px`            |
| **Role**                            | 角色     | `#8e3e0e` | `#fef3c7`          | `#fffbeb`            | `#b45309` | `12px`            |
| **Context (Bounded Context)**       | 业务边界 | `#334155` | `#f1f5f9`          | `#f8fafc`            | `#64748b` | `8px`             |

### 2.5 Engineering Lens, Dark Code Surface & HTTP Methods

- **Engineering Canvas**: `canvas-dev-bg` (`#f3f6fa`), `canvas-dev-grid` (`#cbd5e1`), `dev-accent` (`#2563eb`), `dev-subtle` (`#eff6ff`), `dev-border` (`#bfdbfe`).
- **Dark Code / Contract Surface** (OpenAPI JSON, CEL rules, request/response payloads): `code-surface` (`#1e293b`), `code-foreground` (`#e2e8f0`), `code-key` (`#7dd3fc`), `code-string` (`#6ee7b7`), `code-literal` (`#fcd34d`), `code-keyword` (`#8250df`).
- **HTTP Method Pills**:
  - `GET`: text `#1d4ed8`, bg `#eff6ff`, border `#bfdbfe`
  - `POST`: text `#15803d`, bg `#ecfdf5`, border `#a7f3d0`
  - `PUT` / `PATCH`: text `#b45309`, bg `#fffbeb`, border `#fde68a`
  - `DELETE`: text `#b91c1c`, bg `#fef2f2`, border `#fecaca`

---

## 3. Typography Rules

- **UI Sans**: `'Inter', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', system-ui, sans-serif`
- **Code / IDs / Routes / CEL**: `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`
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
- **Dashboard**: `1024 × 680` default, `900 × 600` minimum. Header 56, footer 32. Scroll the template list; do not scale the page to fit.
- **Workbench Shell (`1440 × 900` reference viewport)**: `274 / 777 / 389` (`254 / 596 / 330` at `1180 × 760`). Splitters overlay the column boundaries. Changing lenses moves no boundary.
  - **TopBar (`WorkbenchTopBar`)**: Fixed `56px` height (`h-topbar-height`), `bg-surface`, `1px` bottom `$border`, macOS traffic-light safe inset (`86px` left). Three-column grid:
    1. Left: Evidence mark + `ProjectName` + `[◧ SidebarToggle]` + `SaveStatus` (+ optional `保存到本地项目…` for drafts)
    2. Center: Segmented `ToggleGroup` (`业务视角` | `工程视角 ⇧D`)
    3. Right: pending assumptions, search, shortcut help, graph visibility, settings, then the dark delivery action.
  - **Left Rail (`FlowNavigatorRail`)**: Default `clamp(254px, 19vw, 300px)` width (resizable), `bg-surface`, `1px` right `$border`.
    - Header (`52px`): `流程导航` + `折叠全部` / `展开全部` (ghost/icon-xs). Search and quick commands share destinations for flows, step instances, review items and fields. Clearing filters restores the tree.
    - `Workbench.Rail` → `FlowNavigatorRail` → two-row `FlowFilterBar`. Full-width search sits above the type selector and readiness filter. Never move these into a popover.
    - Show applicable sections in order: `待确认收件箱` (assumptions and disputes) → `收藏` (workspace session shortcuts) → `端到端旅程` (acts / 幕) → `业务故事` (by context, with 主线 / 片段 / 违约 roles) → `自动推导流程` → `支撑域` → `查阅故事`. In `commodity-rfp`, `主线 · 直接签约` belongs to 商品销售订单. A favorite restores the last valid step using the same tree selection.
    - Keep the empty inbox and its question action available. An unresolved assumption can block delivery even when every example is present. Under 支撑域, show the service and credential behind each source. When the model supplies only a document relationship, label the fields as candidates and let the reader choose the story and field.
    - Distinguish `暂无业务流` from a filtered `没有匹配的业务流`. For an active story, show an empty inbox with a question action when the last item clears. Nest numbered steps inside the selected flow. Only pending assumptions produce the independent top-bar `待确认 N` (outline/xs), alongside the dark delivery action.
  - **Center Main Stage (`StoryFirstStage`)**: Flex-1 fluid width, `bg-surface` / `bg-background`.
    - Top: Flow context and rehearsal controls, then story name, favorite and example count, then review progress and story tools. Keep the title height stable across lenses.
    - Body: The reference timeline has a numbered gutter, a 380px expanded card and 60px collapsed cards with 12px gaps. Let longer content grow naturally. At 1440 × 900 the first four headings should be visible in both lenses. Place the timestamp in the receipt header, business values in a responsive grid, source in the receipt footer and review actions in one row. Expandable Story Step Cards with a shared `PictogramSentenceRow`. The active card places the receipt and `StepEngineeringXRay` in the same slot. The receipt determines its height. Engineering details scroll within that height. Only the visible lens accepts focus. Preserve all step heading positions, selected field, reading offset and camera on each switch.
    - Bottom dock: Pin `EditorAiComposer` to the bottom with `bg-surface` and a 1px top `$border`. Keep one line when collapsed. In `CanvasConversationDock`, let the input grow upward to `min(6.75rem, 16dvh)`, then scroll inside the input. Keep the story in place.
    - Story conversation (`04b`) uses the same thread. Put recent conversations, reading size and collapse in the header. The context selector offers the current receipt, unresolved items and fields. Keep the reader’s position when the thread grows. Place citations, contract and delivery shortcuts with the relevant answer. Editing a question preserves the unsent draft and waits for explicit submission.
    - Show up to three contextual questions in one `建议问题` group above the input. Use ordinary outline buttons in size xs. Replace the group after each answer and remove it when empty, composing, editing, running or awaiting approval. Keep the input baseline fixed. Allow horizontal scrolling in narrow windows. Selecting a story question turns on `只读提问` for that subject. Put explicit canvas tasks in `建模操作`, separate from questions and source links.
  - **Right Pane (`CompanionGraphPane`)**: Default `clamp(330px, 27vw, 480px)` width, collapsible/resizable, `bg-background`, `1px` left `$border`.
    - Header (`54px`): `伴随四色图` + `[概念词典 ⌘1]` button. The graph scope switches between `当前步` and `全故事`. Rehearsal belongs to the story title.
    - Overlays: Scope and current step at the top, four-color legend at the bottom, compact party, role and receipt nodes with directed relationships above the bottom-center `FloatingCanvasDock` (`- 100% + ⛶ 🗺`).
- **Constrained containers**: Below 1180 CSS px the graph becomes a temporary pane. Below 920 the navigator does too. Open one temporary pane at a time and return focus to its trigger on dismissal. Below 390 shorten lens labels to 业务 and 工程 while keeping the full accessible names.
- **Sheets & Modals**:
  - **Variation comparison** opens a centered dialog up to 940px wide over the current story. Keep both examples on the same field rows, highlight differences across both columns and pin draft actions below the scrolling steps.
  - **Delivery Center (`DeliverySheet`)** opens a centered sheet up to 1180px wide. Keep the three artifact tabs (`OpenAPI 3.1 契约` | `会话变更` | `Bruno 黑盒验收`) and the selected artifact visible while toggling the preflight summary. Show story progress and acceptance links inside the expanded summary.
  - **Chain Debug Drawer (`ChainDebugDrawer`)**: Non-modal sheet from right (`top-topbar-height`), width `min(94vw, 760px)`, tabs `正向联调` | `负向用例`. Opening below 1360 collapses the rail; closing leaves it collapsed until manually reopened.
  - **Unified Settings (`SettingsModal`)**: Centered modal (`960 × 680` maximum with 16px viewport gutters; `960 × 648` / `868 × 568` on Dashboard), left sidebar grouped into `项目与交付 · 当前工作区` (`交付与契约`, `验收与门禁`) and `本机与应用 · 仅本机生效` (`AI 模型服务`, `本地 CLI 助手`, `工作台与通用`), scrollable content, fixed footer with independent actions (`预览 config.json` whenever a workspace draft exists, **plus** `刷新配置` on AI/CLI). Open on delivery in a workspace; on Dashboard show only the three local tabs, starting on AI. Keep `取消` / `保存并应用`.
  - **Business Glossary (`ConceptGlossaryDialog`)** opens at `min(94vw, 1120px)` by `min(80vh, 720px)`. Keep a single title `业务概念词典`, search and category controls, `词典` / `列表` and a local `工程信息` toggle. The grouped index (240–264px) and definition scroll independently. Put the source beside the meaning and keep examples separate. Object comparison retains both names and their boundaries. Keep Ask AI beside the term actions and pin navigation below the reader. Only the virtual object list offers boundary filtering and CSV export. At 730px and below, switch between the index and the article.

---

## 5. Elevation, Borders & Radius

- **Border-First Hierarchy**: Prefer `1px solid $border` over shadows for resting cards and panels.
- **Corner Radius Scale**:
  - `2px`: Evidence nodes on the 4-color canvas (document silhouette)
  - `4px`: Small pills, Kbd chips, inline tags
  - `6px`: Buttons, inputs, selects, nav rows
  - `8px`: Cards, alerts, code blocks, context frames
  - `12px`: Dialogs, modals, Dashboard composer card, Participant/Role canvas nodes
  - `9999px`: Status pills, `FloatingCanvasDock`, toggle switches
- **Shadow Tokens** (from `styles.css`):
  - `--shadow-story-card`: `0 1px 2px rgb(15 23 42 / 0.04)`
  - `--shadow-card-business`: `0 1px 2px rgb(15 23 42 / 0.05), 0 4px 10px -2px rgb(15 23 42 / 0.06)`
  - `--shadow-card-engineering`: `0 1px 2px rgb(15 23 42 / 0.06), 0 2px 6px -1px rgb(15 23 42 / 0.04)`
  - `--shadow-hud`: `0 4px 12px 0 rgb(0 0 0 / 0.08)`
  - `--shadow-overlay`: `0 10px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)`

---

## 6. Component Stylings

- **Primary CTA (Delivery)**: High-contrast dark pill/button (`fill: $foreground`, `text: $primary-foreground`, status dot `6px` in `$success` / `$warning` / `$destructive`, tabular progress chip `bg-primary-foreground/15`).
- **Primary CTA (Forms / Modals)**: Steel blue (`fill: $primary`, hover `$primary-hover`, `text: $primary-foreground`, `radius: 6px`).
- **Control sizes**: `xs` uses `spacing-control-xs` / `text-control-xs` (24/11, compact radius 4); `sm` uses `spacing-control` / `text-control` (28/12); `md` uses `spacing-control-md` / `text-control-md` (32/13). `icon` and `icon-xs` are square sm and xs targets. Focus, loading and disabled states retain the size. Dashboard open is outline/md and submit is default/md; both share the standard radius with sm, not its height.
- **Secondary / Outline Button**: `fill: $surface`, `border: $border`, `text: $foreground`, hover `$muted`, `radius: 6px`.
- **Ghost / Icon Button**: Transparent resting, hover `$muted`, active/expanded `fill: $accent`, `text: $primary`.
- **Touch targets**. With a coarse primary pointer, allow at least 34 CSS px in height for inbox filters, run receipt filters, receipt footer actions and assumption or dispute actions. Wrap groups as space narrows.
- **Kbd Chord**: `height: 18px`, `padding: 0 4px`, `radius: 4px`, `fill: $muted`, `border: $border`, `10px–11px` mono/sans `$muted-foreground`.
- **Semantic Term Chip (in Story Sentences)**: Inline bordered chip using the exact 4-color domain tokens (`domain-role-*` for actors, `domain-evidence-*` for evidence documents, `domain-participant-*` for participants), `radius: 4px`, `12px` medium.

---

## 7. Motion & Micro-interaction

Motion in Evidence Studio is **calm, fast, and strictly functional** — closer to Linear and Apple Pro tools than marketing web apps. Every animation must clarify spatial continuity or confirm an action; nothing loops for decoration, and high-frequency workbench operations remain instantaneous.

### 7.1 Motion Tokens (Google `DESIGN.md` Schema)

| Token (`motion.*`)  | Duration | Delay | Timing Function              | Workbench Usage                                                                                                                                                                                               |
| :------------------ | :------- | :---- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `state-change`      | `100ms`  | `0ms` | `ease-out`                   | Button hover/active fills, nav row highlights, focus rings, segmented lens pill slide, in-place status flips                                                                                                  |
| `disclosure-expand` | `180ms`  | `0ms` | `cubic-bezier(0.2, 0, 0, 1)` | Story step accordion expand/collapse, inline `StepEngineeringXRay` reveal, `DeliveryPreflightBar` disclosure, `FlowNavigatorRail` context groups / `JourneyActs` / branch trees / `TriageInboxSection` expand |
| `panel-toggle`      | `200ms`  | `0ms` | `cubic-bezier(0.2, 0, 0, 1)` | `FlowNavigatorRail` (`⌘B`) and `CompanionGraphPane` collapse/expand, `EditorAiComposer` upward dock expansion                                                                                                 |
| `surface-enter`     | `240ms`  | `0ms` | `cubic-bezier(0.2, 0, 0, 1)` | `DeliverySheet` (`⌘E`) and `ChainDebugDrawer` right slide-in; `SettingsModal` and glossary (`⌘1`) entrance                                                                                                    |
| `surface-exit`      | `160ms`  | `0ms` | `cubic-bezier(0.3, 0, 1, 1)` | Sheets, drawers, popovers, and modals dismissing (exits are ~30% faster than entrances and accelerate out)                                                                                                    |
| `flow-pulse`        | `1100ms` | `0ms` | `linear`                     | Directional travel on the active story edge; the only repeating motion besides loading indicators and skeletons                                                                                               |

### 7.2 What Moves vs. No-Motion Zones (Frequency Gate)

- **Delight scales inversely with frequency**: Frequent modeling operations must feel immediate; only structural surface transitions carry travel.
- **Strict No-Motion Zones (`0ms`)**:
  - Outer 3-column pane geometry during Business ↔ Engineering Lens toggle (`⇧D`) — **zero-shift**.
  - `CommandPalette` (`⌘K`) opens, filters, navigates and closes instantly. Filtering and keyboard tree navigation in `FlowNavigatorRail` and `ObjectListView` are also instant.
  - Direct manipulation (canvas pan, drag, and zoom; pointer and keyboard splitter resizing).
  - Text selection, cursor focus, and inline numeric counter ticks (`tabular-nums`).
- **Emerge from Trigger & Confirm In-Place**:
  - `EditorAiComposer` expands upward from its pinned bottom bar (`transform-origin: bottom`); modals enter with subtle scale (`0.98 → 1`, never `scale(0)`).
  - Confirm actions in place. A confirmed assumption shows its decision under `已拍板` and offers `重新审阅`. Reserve corner toasts for detached background or clipboard events.

### 7.3 Easing Intent, Interruptibility & Performance

- **Asymmetric Easing**: Surfaces entering the viewport decelerate (`cubic-bezier(0.2, 0, 0, 1)`); surfaces leaving accelerate (`cubic-bezier(0.3, 0, 1, 1)`); in-place state transitions use `ease-out`.
- **Interruptible by Default**: Reversing a sheet, drawer, or accordion mid-flight must smoothly reverse from its current frame — never snap, lock input, or replay from the start.
- **Limit animated properties**: Prefer `transform` and `opacity` for spatial effects. Use color, border and subtle shadow for state feedback. Animate grid tracks only for disclosures (`0fr ↔ 1fr`) and explicit pane toggles. **Never** use `transition: all` and **never** animate `width`, `height`, `top`, or `left`.
- **Reduced Motion (`@media (prefers-reduced-motion: reduce)`)**: Preserve immediate state and focus feedback. Spatial effects and loops opt in only under `prefers-reduced-motion: no-preference`; reduced mode shows their final states immediately.

---

## 8. Interaction States & Keyboard Shortcuts

- **Draft**: an unconfigured composer opens an unsent local draft with the original text. Only explicit saving invokes the system directory picker.
- **Independent indicators**: hide successful autosaves. `待确认 N` counts navigable pending assumptions and hides at zero. The review inbox includes disputes and remains available when empty. Delivery preflight checks the whole project.
- **Focus Ring**: `2px solid rgb(47 93 143 / 35%)` (`--color-ring`) with `focus-visible` only.
- **Paired States**: If an element has hover motion or tint, provide matching `focus-visible` and `:active` feedback (`active:scale-[0.985]` only on tactile primary CTAs, never on dense list rows or cards).
- **Canonical Keyboard Shortcuts**:
  - `⇧D`: Toggle Business / Engineering Lens
  - `⌘K`: Open Command Palette
  - `⌘1`: Open or close the Business Glossary
  - `⌘E`: Open Delivery Sheet
  - `⌘L`: Focus Canvas AI Composer
  - `⌘B`: Toggle Flow Navigator Rail
  - `⌘,`: Open Unified Settings Modal
  - `⌘O` / `⌘N` / `⌘I`: Dashboard Open / New Project / AI Draft

---

## 9. Do's and Don'ts (Guardrails)

- **DO** bind every color in code (`--color-*` / Tailwind semantic classes) and in `docs/workbench.pen` (`$*`) to the tokens in Section 2, and every transition to the `motion.*` tokens in Section 7.
- **DO** preserve zero-shift geometry when toggling Business ↔ Engineering Lens (`⇧D`).
- **DO** keep all 4-color domain roles strictly consistent across graph nodes, story chips, and glossary badges.
- **DO** keep `FlowNavigatorRail` search & filters inline below the header, and model health checks inside `DeliveryPreflightBar`.
- **DON'T** introduce decorative purple/neon gradients, glassmorphism blur backdrops, or arbitrary off-palette hex colors.
- **DON'T** use `transition: all`, `scale(0)` modal pops, `hover:scale` on dense workbench cards, pulsing status dots, or list stagger-spam.
- **DON'T** reintroduce retired UI surfaces: standalone Entity Inspector (`对象详情`), standalone Model Health Drawer (`模型合理性检查` / `ProblemsPanel`), floating `FilterPopover`, or TopBar `待拍板` pill.
- **DON'T** omit `tabular-nums` on dynamic counters, step progress, or numeric tables.

---

## 10. Agent Implementation & Sync Guide

1. **CSS & Tailwind v4 (`apps/desktop/src/renderer/styles.css`)**: All semantic color and motion tokens live in `@theme static`. Domain 4-color tokens live in `libs/desktop/ui-kit/src/tokens/categoryVisuals.ts`; engineering canvas tokens live in `libs/desktop/ui-kit/src/tokens/dev-mode.css`.
2. **Design Canvas (`docs/workbench.pen`)**: Use `ui` → `ui.lib.pen` beside the canvas. Keep shared styles on masters. Instances may set copy, icon, state, position, dimensions or slot content, not style. Shared `colors` map underscores to hyphens (`--color-*`, `$ui:*`); `domain_*_business` / `*_border_muted`, edges, flows and HTTP method roles follow the respective TypeScript sources above (PATCH uses PUT). `css_aliases` and `cel_overrides` are code-only; `design_*` is illustration-only. `metrics` map directly, `radii.sm/md` to `radius-control/card`, `layout` to `spacing-*` except the two JS pane defaults. `motion-duration-*-ms` uses numeric milliseconds; `motion-ease-*` stores the exact timing function.
   - Row 0: `00 · Evidence Studio / Design System & Tokens`
   - Row 1 (`01a`–`01e`): Dashboard states & Create Project / Drop Overlay
   - Row 2 (`02a`–`02n`): Core Workbench Views (Business Lens, Engineering Lens, Delivery Center, Overlays, Domain Zoom, Variation Comparison, Chain Debug, Delivery artifacts and the four Business Glossary views)
   - Row 3 (`03a`–`03e`): Unified Settings (5 Tabs)
   - Row 4 (`04a`–`04f`): Local draft & save, conversation, confirmation, provenance, chain debug and Bruno review. `04c` uses the procurement assumption fixture, not the `02a` story. Example counts are not product constants.
3. **Verification**: `workspace:docs-check` checks references, overrides and literal paints, and compares the token contract in this file, renderer CSS and Pencil. `workspace:desktop-motion-check` rejects legacy motion classes. Packaged Chromium smoke tests run both motion preferences.
4. **Sync Rule**: When updating a visual or motion token, update `DESIGN.md`, `styles.css` (or `categoryVisuals.ts` / `dev-mode.css`), and `docs/ui.lib.pen` variables together. Reopen a relocated copy with the consumer before replacing a pair; verify both changed styles and unchanged local labels.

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
