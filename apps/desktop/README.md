# @evidence/desktop

Electron desktop workspace for models built with 履约建模法. It opens a
local `<project>/.evidence/model` directory, draws the model as an interactive
canvas and writes edits back to the same JSON files that Git, the sensors and
the MCP tools already read.

## Run

```bash
nx start desktop        # Electron Forge dev (Vite HMR for the renderer)
nx test desktop         # vitest: node project store + jsdom renderer
nx typecheck desktop    # tsc for app and spec configs
nx build desktop        # cached host build for nx run-many
pnpm desktop:package    # unpacked app with native oasdiff in apps/desktop/out/
pnpm desktop:verify-packaged     # run the packaged app and both headless services
pnpm desktop:make -- --skip-package   # make installers from the verified app
pnpm release:desktop:dry-run          # preview the version, tag and changelog
```

`package`, `verify-packaged` and `make` accept `-- --arch=x64` or `-- --arch=arm64`.
`make` stages the installers and their SHA-256 checksums under
`apps/desktop/out/release/<platform>-<arch>/`. The development app and the
packaged smoke test need a display. On Linux CI the smoke test runs under Xvfb.

See the [desktop release skill](../../.agents/skills/desktop-release/SKILL.md) for
the local installer, version preview and GitHub release commands.

## Editor navigation

- **总台账** in the header (Cmd/Ctrl+1) opens the business dictionary. Use **全部对象**,
  **业务凭证**, **待补齐来源** or **已绑定接口** to filter it. Each count covers
  every object that fits that view. Search for an object or contract clause. Return with **在画布定位**,
  the **画布** view switch, or **Alt+1**.
- **显示技术列** reveals IDs, English names, projected routes, field counts and rules.
  Search matches names, IDs, clauses, routes and rule expressions. **导出 CSV** downloads the matching rows.
  **Cmd/Ctrl+2** opens model diagnostics from the canvas or ledger. The status bar
  shows checks and delivery progress. **打开交付中心** or **Alt+D** opens delivery.
- Use **Cmd/Ctrl+K** to search for commands or jump to business objects.
- Open **业务流** (Cmd/Ctrl+3) and select a flow to see its full path on the canvas.
  Choose a numbered step or **播放模拟** to follow its actor, action and document.
  The banner shows **规则推演** and offers playback speed controls.
  Each step shows its saved `narration`, or a description assembled from the
  modeled facts when no narration is recorded. Playback runs locally.
  The canvas plays the primary flow and breach remedies. Rejected requests and
  their HTTP examples are available in **打开交付中心** under **接口审核**.
  Drag during playback to take over the camera. **重新跟随** resumes tracking.
  Click the step counter to return to the full flow.
  Follow a branch at its source step and use the banner to return to the parent.
  In the business view, single-click a step node to read its scene in **业务故事**.
  Each scene shows who acts on which document, its recipient when recorded,
  the business time, and the narration. The receipt shows the document number
  when available, its status, and the values the actor submitted. Expand or
  collapse **系统自动核定 / 带出** to check calculated values against their rules
  and carried-over values against their sources. A breach branch names the step
  that triggered it below the story title.
- At a fulfillment request, **如果这一步没按约定发生？** offers the exceptions
  the model can establish locally. These include overdue non-delivery (**到期未交**),
  late confirmation (**超时确认**), a quantity or payment shortfall (**量额不足**),
  a failed result (**结果不达标**), and a confirmation lacking supporting evidence
  (**缺少佐证**). Select a hypothesis to see which dependent steps stop. Select
  the same card again or choose **恢复正常流** to resume the normal story.
  **已约定的异常处置** shows each recorded condition and remedy before you select
  a hypothesis. Choose **放映** to open its branch at the first local step, or
  inspect the remedy on the canvas if its story has yet to be written.
  Contracts, confirmations and supporting documents show a compact **前往** link
  when the related request is available, plus any branches anchored to that step.
  The flow list shows acceptance coverage and groups rejected scenarios under **负面验收用例**.
- Choose **和 AI 一起续写异常分支** to pause playback and open the shared canvas
  conversation. A selected hypothesis supplies its evidence and affected steps.
  For an unexpected cancellation or another open-ended exception, open the
  conversation directly from the request and describe who acts next and which
  document confirms the outcome. The current step anchors the branch. Use
  **配置大模型** to set up the agent if needed. You can question a rule, propose
  compensation or a terminal handoff, and review changes in the same conversation.
  Use **Cmd/Ctrl+Enter** to keep the turn or **Cmd/Ctrl+Backspace** to revert it.
  **Esc** closes the active AI surface. From object details in the business view,
  press **Esc** to return to the current scene and press it again to exit the flow.
  From engineering view, **Esc** exits the flow directly. Opening **总台账** pauses
  playback. Returning to the canvas restores the selected step.
- Switch to **工程视角** from the canvas toolbar or press **Shift+D**. Select
  a story in the right rail, or use **在工程视角原位联调** from a story step in the
  delivery hub. Use **运行至此** on a downstream node or in its drawer to run
  just the unpassed prerequisites and stop after that node. If a prerequisite
  fails, the drawer shows its receipt and no further steps run. Requests still
  need matching HAL links or Location headers; enable optional routes in the
  delivery hub when they are needed for navigation. **正向请求**
  shows the allowed roles, captures and OpenAPI checks. **负向用例** runs the
  compiled rule counterexamples and derived checks with a separate prerequisite
  replay. The business lens and local story simulation have not changed.
- At the top of the chain debug drawer, use **内置 Stub** for an isolated
  model-backed run or **真实后端** for a test environment. Enter its base URL
  (click the displayed URL to edit it) and optionally map individual context UUIDs
  to alternate URLs or to `null` (use the built-in Stub). For authenticated test
  backends, launch the app with `EVIDENCE_ACCEPTANCE_AUTH_PROFILES`, the same
  JSON `primary` / `foreign` role profiles as the CLI. HTTP requests can change
  remote data; switching targets or stopping a session does not undo them.
  Transport checks such as ownership, idempotency and caching should be verified
  against the real test backend.
- Saved model changes automatically synchronize the OpenAPI release and the complete acceptance
  suite under `.evidence/acceptance/`, including native, Bruno, contract index
  and Arazzo 1.1 files. Arazzo references the released OpenAPI document;
  Evidence-specific navigation and checks are described in `x-evidence-*` fields.
  Review local edits and run `evidence export` once to upgrade older generated
  trees before autosync can replace them.
- In the business view of a flow, double-click or Alt+click a step node, press
  **Alt+Enter** while it has focus, or use its context menu to open the same
  inspector used outside the flow.
  Single-click a role or relationship to inspect it. Click empty canvas space or
  single-click a step node to return to the story. An object’s summary
  and field list appear together. Expand a field to see its source and derivation
  formula. Below the fields, review business constraints, fulfillment conditions
  and modeled remedies, followed by any source clause and notes. The canvas
  node’s responsibility badge shows the assigned role without editing it.
  **返回画布** restores keyboard focus to the selection. **Cmd/Ctrl+Shift+R** reruns model checks.
  Automatic checks run after edits reach disk.

## Settings

Open **设置** from the gear in the header or press **Cmd/Ctrl+,**. With a project open, **项目与交付** edits the shared settings in `.evidence/config.json`. The footer previews the pending JSON before saving. Saving schedules a refresh of the release contracts, acceptance suite, and enabled workflows from the latest saved model. The Delivery Hub still owns optional API route selection. See the [workspace settings reference](../docs/en/reference/workspace-layout.md#shared-settings).

**本机与应用** is also available on the dashboard. **工作台与通用** stores the default canvas lens and automatic-update preference in `userData/preferences.json`. Canvas lens changes take effect across open windows. Automatic-update changes apply after restart on supported packaged builds. `EVIDENCE_DISABLE_AUTO_UPDATE` takes precedence when present.

### AI configuration

The AI badge opens **AI 模型服务** directly. The engine and thinking level appear beside the canvas input.

- **AI 模型服务** manages provider API keys, custom endpoints, models and thinking
  levels. Evidence keeps its Pi configuration in `userData/pi-agent` and uses
  Electron `safeStorage` for saved keys. If the system keyring is unavailable,
  keys stay in memory until the app exits. Supported provider environment
  variables can also supply credentials. **测试连接** exercises the current draft
  with a streaming tool call before **保存并应用**. Local endpoints such as
  Ollama can be used without entering a key.
- **本地 CLI 助手** detects `claude-agent-acp`, `codex-acp`, and `opencode acp`.
  Install and authenticate the matching CLI on the machine. Use **测试连接** to
  verify the connection, then **启用** a preset from its row. To apply a custom
  executable and arguments, use **保存并应用** in the dialog footer.
  A successful handshake checks the protocol. Provider authentication is checked
  when the agent starts its session or first uses its model.
- Canvas drafting and document import use the currently selected modeling agent.
  When it creates or revises story steps, it writes `narration` into the story
  files under `.evidence/model/` as part of the same reviewable edit.

For workspaces with the former `description` field on a story step, rename it
to `narration`. Any `.evidence/cache/narration.json` file can be removed.

Interviews and MCP tools run in stdio subprocesses. The host stages model changes
for end-of-turn review and cancels the running turn when the engine changes.
Supported sessions resume by ID. Built-in transcripts live under the workspace's
`.evidence/cache/sessions/` directory. External agents store their own transcripts.

## Bundled instructions, no interpreter

The sensors run in-process, so the installer works on a machine with no Python
and no checkout of this repository. Nothing is discovered from the project
either: an opened folder only has to hold its `.evidence/` sources.

- The instructions the session starts with are code —
  `@evidence/agent/src/prompts/` (role, modeling red lines,
  the turn loop). The built-in Pi harness uses these as its system prompt and
  disables project skill, extension and context-file discovery.
- Every sensor — consistency, key data and the stage gate —
  is TypeScript. `@evidence/agent` reads the model once per run
  and decides from that one read.

See [ENVIRONMENT.md](../../ENVIRONMENT.md) for the workspace the checks and API
projection come from. The renderer composes native canvas, diagnostics, story and
delivery views from the feature libraries below.

## Layout

```text
apps/desktop/
├── src/
│   ├── main/          # main process: windows, IPC, ProjectStore, watcher,
│   │                  # ACP client, MCP bridge, and sensors
│   ├── preload/       # the only `contextBridge` surface (index.ts)
│   └── renderer/      # editor shell and remaining screens; composes Feature libs
├── tests/             # integration tests against the product-procurement fixture
└── forge.config.mjs   # main, headless ACP/MCP, and preload entries
```

The folder per process mirrors Electron's runtime boundaries: `main/` may import
`node:*`, `preload/` talks to `electron` and `desktop-contracts`, and `renderer/`
is plain DOM. Only the application shell reads `window.evidenceAPI`; feature hooks
receive narrow, typed API ports explicitly.
Forge names the preload bundle after its entry, so `vite.preload.config.mjs`
pins `preload.js` — the name `windows.ts` loads.

Renderer behavior is shared through Nx libraries:

| Renderer concern                                                   | Source of truth                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| read-only graph, story projections, diagnostic reports and indices | `@evidence/model-core` (universal)                                                   |
| undo, typed commands, patch transactions, and selection            | `@evidence/model-session` (universal)                                                |
| canonical delivery addressing and What-If evaluation               | `@evidence/fulfillment` (universal)                                                  |
| IPC DTOs and channel constants                                     | `@evidence/desktop-contracts`                                                        |
| layout, viewport                                                   | `@evidence/canvas-interaction`                                                       |
| canvas and inspector UI                                            | `@evidence/desktop-feature-canvas`, `desktop-feature-inspector`                      |
| story, delivery, modeling agent UI/hooks                           | `desktop-feature-story`, `desktop-feature-delivery`, `desktop-feature-agent`         |
| document import, domain ledger, model diagnostics                  | `desktop-feature-ingestion`, `desktop-feature-ledger`, `desktop-feature-diagnostics` |
| chat thread and message parts                                      | `desktop-ui-chat`                                                                    |
| desktop MCP bridge and services                                    | `desktop-services`                                                                   |
| browser agent stream event DTOs                                    | `@evidence/agent/browser`                                                            |
| domain story acceptance compilation                                | `@evidence/acceptance-compiler`                                                      |
| shared scripted API/renderer fixtures                              | `@evidence/desktop-testing` (tests only)                                             |

The feature libraries own their colocated tests. `EditorScreen` still coordinates
selection, layout and cross-feature behavior; project services, window lifecycle
and IPC registration remain in the Electron main process. No library imports
application files. Node agent/acceptance implementations are never imported as
runtime code by a browser feature. `desktop-services` uses the Node-only
`evidence-delivery-pipeline` for workspace exports and the `evidence-sensors`
engine for diagnostics; renderer diagnostics consume `SensorReport` over IPC
and `createDiagnosticIndex` from model-core.

## Module resolution

Workspace libraries are consumed **from source**, not from their built `dist`.
Each `libs/*/package.json` exports a `@evidence/source` condition and
`tsconfig.base.json` sets `customConditions` to the same value, so TypeScript,
the three Vite configs and the Vitest config all resolve a package to its
`src/index.ts`. Adding a library therefore means adding a path mapping nowhere —
only the package's own `exports` field.

Electron is strict about the two runtimes: the main and preload configs add the
`node` condition, the renderer config adds `browser`, and renderer code imports
a library's `/browser` entry whenever a Node-only adapter exists.

## Data flow

```text
.evidence/model ── project open ──▶ ModelSession (renderer)
                                           │ document changes, undo/redo, AI patches
                                           ▼
                      main-process queue (fixed 400 ms debounce)
                                           │ recorded source revision and disk digest
                                           ▼
.evidence/model ◀── serialized writes ── verified disk revision
                                           ├─ context API drafts (.evidence/delivery)
                                           ├─ in-process diagnostics
                                           └─ Bruno collection (.evidence/acceptance)
```

- There is no Save button. `Cmd/Ctrl+S` flushes queued edits immediately or
  regenerates artifacts for an already persisted model. Normal close and quit
  drain writes; an actual failure keeps the editor open for retry or reload.
- Writes use temporary files and per-file atomic replacement, not a transaction
  over the whole model tree. Unchanged file bytes stay unchanged. Disk digests
  distinguish self-writes from external changes. The status bar reports
  conflicts without interrupting typing. Writes pause until **重新加载** adopts
  the external version and discards queued local edits.
- Unfinished CEL in a structurally valid model can be written. Failed diagnostics
  or blocked API/acceptance projections do not roll back that model. Blocked
  context files and the previous Bruno collection are not marked current.
  A successful projection also refreshes the release contract. Run `evidence test` against a deployed service to execute HTTP acceptance.
- The renderer sees only the typed `window.evidenceAPI`; it has no `fs`, Node,
  or raw Electron IPC access.

## Interaction contract

- Context cards are containers: nested, titled, never selectable business
  objects; empty shells are dropped before drawing.
- Each request shares a row with its exclusive confirmations and proofs.
  Shared results sit to the right, centred between their upstream cards.
- Evidence is a rectangle, participants and roles are rounded cards, text is
  horizontally centred and vertically centred as a block, responsibility is a
  corner badge fed only by `responsibleRoleRef`.
- In the structure view, selecting a card highlights its immediate neighbours
  and the roles or evidence linked to it by responsibility. Requests,
  confirmations and evidence roles also highlight their fulfillment chain
  within the same Context.
- Hover over an edge to thicken it and read its relationship label or list of
  folded objects. In a business flow overview, hover over or focus a step card
  to preview that step.
- Edges are dashed across Context boundaries and arrowed only for
  `plays_role`. The engineering lens shows the cardinality at each endpoint.
- Drag empty canvas with the left, middle or right mouse button to pan. Left
  drag needs no modifier; Space+left drag also works. Wheel or two-finger scroll
  pans; pinch or Ctrl/Cmd+wheel zooms at the pointer.
- Click a card or press Enter or Space on a focused card to select it. Use
  **Cmd/Ctrl+click** to add or remove cards from the selection. Click a
  relationship to inspect its endpoints. Click empty canvas to clear the selection.
- With **工程透视** enabled, click an endpoint's cardinality to cycle through its four presets.
  The inspector also lets you choose or clear the value. **Delete** or
  **Backspace** on the canvas deletes a selected relationship when its
  references allow it. **Cmd/Ctrl+Z** undoes the edit.

Type a business example on an empty canvas to sketch evidence cards in
lifecycle order. Command search is available from the header or **Cmd/Ctrl+K**.
Paste source into the dashboard composer, or drop a document such as Markdown,
plain text or Word (.docx) anywhere in the window. On a return visit, press
**Cmd/Ctrl+I** to expand the composer. **创建并 AI 起草** creates a blank workspace
at the suggested location and opens the canvas review. Use **更改位置** to choose
an existing folder. If AI is not configured, **创建并进入画布** brings the source
into the canvas composer without sending it.

The dashboard closes when the workbench opens by default. Reopen it from
**文件 → 打开首页** (**Cmd/Ctrl+Shift+H**). The **工作台与通用** settings include
the default project directory and whether to reopen the last project on launch.

Select a card, a set of cards, or a relationship to see the available actions.
Choose a suggested question, click **问 AI…**, or press **/** to open the
conversation beside the selected object or relationship. Follow-up questions
carry the same selection. **Cmd/Ctrl+Shift+K** opens the conversation for a
selection or the single-line canvas command when there is no selection. The
empty canvas offers a business-scenario guide. Review a turn with **保留** or
**撤销修改** before editing the model again. For a breach finding in **体检**, choose
**在画布中推演** to focus **如果这一步没按约定发生？** at the request's declared scenario step.
If the request has no flow example yet, use **定位** to find its card and add
an example to a business flow to enable playback for that request.

## Agent and sensors (phase 3)

```text
Canvas storming / selection inquiry ──▶ agentRuntime (main) via agent:prompt
                                    │ ACP v1 stdio → built-in Pi or external Agent
                                    │ Evidence MCP tools → stage model changes
                                    ▼
                main commits an atomic PatchTransaction to its live model
                                    │
                                    ▼
                agent:patch-committed ──▶ ModelSession (pending turn)
                accepted turn       ──▶ undo history and main persistence queue
                persisted revision  ──▶ diagnostics and derived files
```

- The renderer never receives stored model credentials. During a turn, local
  document writes pause while main validates and commits AI patches against the
  published revision. Read-only inquiries cannot write.
- The editor replays versioned RFC 6902 transactions in turn order. The result
  carries committed transactions so missed broadcasts can be recovered. A kept
  turn enters history as one edit. A reverted turn restores its original snapshot.
- Sensors run in-process and are the only implementation: there is no mode to
  select and no interpreter to install.
- Key data that still owes a provider decision is a warning, not a static error,
  but it keeps `isStageGateReady` false — the model can be saved, the gate stays
  shut.
- Modeling turns run one at a time. Canvas inquiries, MCP writes and simulated
  breach branches share the review card. Model edits, history, the ledger and
  the delivery center become available once the active turn and its review are
  settled. Only kept changes reach persistence and delivery projections.

## Key data, CEL and fulfillment editing (phase 4)

- Key data in the inspector can be locked as external request input. Use the
  field's AI action to discuss the calculation and review a CEL derivation patch.
- Each key data row shows the provider the sensor engine classifies: contract
  term, domain source, negotiation source, result fact, request formation input,
  derived rule — or "decision owed". Nothing is stored for it; the badge is derived
  from the model, so it cannot drift from the ledger.
- CEL invariants are displayed in the inspector. The sensor engine reports
  syntax and reference problems independently of model persistence.
- In the delivery center, **AI 生成验收场景** returns to the canvas to discuss
  negative cases for the selected story or an end-to-end scenario for the model.
  After you accept the patch, the delivery pipeline regenerates acceptance cases.
- A `fulfillment_request` exposes its completion condition, the confirmation that
  decides it and the breach condition. In playback, **和 AI 一起续写异常分支** opens a
  canvas conversation about the request or selected hypothesis and lets you review a branch patch.

## MCP transport

```text
Cursor / HTTP MCP client ────── Streamable HTTP + Bearer ──────┐
Claude Desktop / ACP ── stdio ──▶ headless.js --mcp-stdio ──────┤
                                                              ▼
                                                 main process: MCP session
                                                              │ IPC: capture + write authorization
                                                              ▼
                                                 renderer: canvas + ModelSession
```

- `nx build evidence-mcp` builds the protocol package; the desktop declares it as
  a dependency and Vite aliases it in tests.
- Call `tools/list` for the current registry of read tools and model operations.
  Model edits go through the same command and undo path as edits in the canvas.
- Screenshots are captured with selection rings and the zoom control hidden, so a
  multimodal agent reviews the model, not the editor.
- The app merges its server entry into `~/.cursor/mcp.json` and the Claude Desktop
  config when those directories already exist. It preserves other servers and
  rotates the loopback port and bearer token on launch. Reload client configuration
  after restarting Evidence.

## Application icons

After editing `build-assets/icon.svg`, run
`node apps/desktop/scripts/generate-icons.mjs` from the workspace root on macOS.
Commit the generated ICNS, ICO, and PNG alongside the SVG. The ICO contains
16, 24, 32, 48, and 256 px entries for the Windows app and installer.
Squirrel's Control Panel icon uses the public ICO on `main`, so land the icon
update there before making a release.

## Installer signing

The release runners enable signing and macOS notarization when the corresponding
credentials are configured. See [signing and release recovery](../../.agents/skills/desktop-release/references/signing-and-rollback.md).
