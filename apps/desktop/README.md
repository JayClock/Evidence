# @evidence-poc/desktop

Electron desktop workspace for the Fulfillment Modeling source tree. It opens a
local `<project>/.evidence/model` directory, draws the model as an interactive
canvas and writes edits back to the same JSON files that Git, the sensors and
the MCP tools already read.

## Run

```bash
nx start desktop        # Electron Forge dev (Vite HMR for the renderer)
nx test desktop         # vitest: node project store + jsdom renderer
nx typecheck desktop    # tsc for app and spec configs
nx build desktop        # Vite bundles in .vite/ + unpacked app in out/
nx package desktop      # alias for build, kept for muscle memory
nx make desktop         # installers in apps/desktop/out/make
```

`build` is the Nx contract entry point: it is cached, declares `.vite` and
`out` as outputs and is what `nx run-many -t build --all` runs. `package` and
`make` depend on it instead of re-invoking Electron Forge from scratch.

`electron-forge start` needs a display; the test targets do not.

## Editor navigation

- **总台账** in the header (Cmd/Ctrl+1) opens the business dictionary. Use **全部对象**,
  **业务凭证**, **待补齐来源** or **已绑定接口** to filter it. Each count covers
  every object that fits that view. Search for an object or contract clause. Return with **在画布定位**,
  the **画布** view switch, or **Alt+1**.
- Turn on **Dev Mode** in the header, or press **Shift+D** outside an editor or
  dialog. The ledger gains IDs, projected routes, derived field counts and
  diagnostics. Search by HTTP method and path, object ID or rule. **导出 CSV** downloads the matching rows. The workspace remembers
  the switch across windows and restarts.
- Use **Cmd/Ctrl+K** to search for commands or jump to business objects.
- Open **业务流** (Cmd/Ctrl+3) and select a flow to see its full path on the canvas.
  Choose a numbered step or **播放模拟** to follow its actor, action and document.
  The banner shows **规则推演** and offers playback speed and **关闭 AI 旁白**.
  The canvas plays the primary flow and breach remedies. Rejected requests and
  their HTTP examples are available in **打开交付中心** under **接口审核**.
  Drag during playback to take over the camera. **重新跟随** resumes tracking.
  Click the step counter to return to the full flow.
  Follow a branch at its source step and use the banner to return to the parent.
  The right pane has two tabs, **剧情演进** and **节点详情**. In **剧情演进**,
  the script and **前置检查与归属确认** show who owes what and how completion is decided. Open
  **单据归档与字段依据** to inspect the sources.
- The **分支推演 (What-If)** card follows the checks on the same tab. Choose
  **推演此步** to pause playback and focus the current fulfillment request.
  In Dev Mode, **规则沙盒** also shows prerequisites, route, expected status and rule results.
  On a confirmation or supporting evidence step, **前往** takes you back to the
  corresponding request when it appears in the story. A request deadline and
  outstanding evidence open **逾期未交** in **违约触发条件**. An outstanding
  confirmation also opens **超期确认**.
  Each card names the expected confirmations and supporting evidence. The sandbox
  evaluates these timing failures locally, alongside any CEL decisions and
  rule-based **交付缺额**. The verdict identifies blocked
  downstream steps and links to existing contract remedies and their stories.
- Choose **与 AI 探讨异常处置** to pause playback, open the shared canvas AI
  conversation and focus its composer on the current request and hypothesis.
  Describe who acts next and what confirms the outcome. The same conversation
  supports follow-up questions, challenges to the current rule and confirmed
  compensation or terminal handoff proposals. It keeps the story step as the
  fork anchor. Requests with no applicable trigger can start directly from a
  story. Use **手工填写处置约定** to enter an agreed outcome directly, including
  when AI is unconfigured. Keep or revert the proposed changes in the review
  bar at the bottom of the canvas. After keeping a new branch, play it from the
  current story or inspect its evidence. Use **Cmd/Ctrl+Enter** to keep the turn
  or **Cmd/Ctrl+Backspace** to revert it.
  **Esc** closes the active AI surface or clears flow highlighting. Opening **总台账**
  pauses playback. Returning to the canvas restores the selected step.
- The canvas toolbar controls zoom and fit. Business mode keeps the canvas focused on
  Chinese business objects and relationships. Dev Mode adds the engineering overlay,
  service boundaries, route hints, cardinality controls and engineering annotations in
  place. Use **更多画布工具** for the canvas texture and selection controls.
- During playback, use **节点详情** to inspect the selected object. **返回画布**
  returns keyboard focus without dropping the selection. In Dev Mode, **Alt+L**
  opens the selected entity’s field ledger and **Cmd/Ctrl+Shift+R** checks the
  current canvas. Automatic checks run after its edits reach disk.

## AI configuration

Evidence uses the Pi SDK to read the global Pi settings, model definitions and
credentials from `~/.pi/agent` or from `PI_CODING_AGENT_DIR` in the app's launch
environment. Set up credentials in Pi (for example, with `/login`) and define
custom endpoints in Pi's [`models.json`](https://pi.dev/docs/models-configuration).
Only providers and credentials the SDK can resolve are available; terminal-only
environment variables must also be present in the app's environment. Evidence
loads neither project settings nor user CLI extensions for its modeling sessions.

Open **大模型配置 (AI Model Settings)** from the AI badge, **Cmd/Ctrl+,**, or
**配置大模型 / AI Settings** in the command palette. Models are grouped by provider.
**当前使用** marks the effective model. The checkmark follows your pending selection.
**测试连接** sends a small, potentially billable completion with a 15-second timeout.
**保存并应用** sets the shared Pi default and applies an explicitly chosen thinking
level. **取消** discards pending choices. Use **重新读取** after editing Pi settings
or logging in. If Pi reports an error or lists no models, **打开 Pi 配置目录** opens
the directory shown in the dialog.

Selecting a model refreshes the agent and story sessions; canvas edits and undo
history are unaffected. Desktop transcripts are stored by project under
`sessions/` in Electron's `userData` directory. Without an available model,
canvas inquiries offer setup and offline story projection and import remain
available.

## Bundled instructions, no interpreter

The sensors run in-process, so the installer works on a machine with no Python
and no checkout of this repository. Nothing is discovered from the project
either: an opened folder only has to hold its `.evidence/` sources.

- The instructions the session starts with are code —
  `@evidence-poc/evidence-agent/src/prompts/` (role, modeling red lines,
  the turn loop). They are appended to Pi's prompt, and the session asks for
  `noSkills: true`, so no working copy is scanned for `SKILL.md` and the model is
  never invited to go looking for one.
- Every sensor — consistency, key data and the stage gate —
  is TypeScript. `@evidence-poc/evidence-agent` reads the model once per run
  and decides from that one read.

No interpreter variable and no skill directory are published to the agent's
environment: nothing starts a script and no path is left to guess.

See [ENVIRONMENT.md](../../ENVIRONMENT.md) for the workspace the checks and API
projection come from. The renderer composes native canvas, diagnostics, story and
delivery views from the feature libraries below.

## Layout

```text
apps/desktop/
├── src/
│   ├── main/          # main process: windows, IPC, ProjectStore, watcher,
│   │                  # agentRuntime (Pi session), sensorRuntime (debounce)
│   ├── preload/       # the only `contextBridge` surface (index.ts)
│   └── renderer/      # editor shell and remaining screens; composes Feature libs
├── tests/             # integration tests against the product-procurement fixture
└── forge.config.mjs   # entries: src/main/main.ts, src/preload/index.ts
```

The folder per process mirrors Electron's runtime boundaries: `main/` may import
`node:*`, `preload/` talks to `electron` and `desktop-contracts`, and `renderer/`
is plain DOM. Only the application shell reads `window.evidenceAPI`; feature hooks
receive narrow, typed API ports explicitly.
Forge names the preload bundle after its entry, so `vite.preload.config.mjs`
pins `preload.js` — the name `windows.ts` loads.

Renderer behavior is shared through Nx libraries:

| Renderer concern                         | Source of truth                                                              |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| documents, undo, commands                | `@evidence-poc/evidence-model-core` (universal)                              |
| IPC DTOs and channel constants           | `@evidence-poc/desktop-contracts`                                            |
| layout, viewport, rulers                 | `@evidence-poc/evidence-canvas-interaction`                                  |
| canvas and inspector UI                  | `@evidence-poc/desktop-feature-canvas`, `desktop-feature-inspector`          |
| story, delivery, modeling agent UI/hooks | `desktop-feature-story`, `desktop-feature-delivery`, `desktop-feature-agent` |
| draft ingestion, domain ledger, scenario studio, model diagnostics | `desktop-feature-ingestion`, `desktop-feature-ledger`, `desktop-feature-scenario`, `desktop-feature-diagnostics` |
| chat thread and message parts | `desktop-ui-chat` |
| desktop MCP bridge and services | `desktop-services` |
| browser sensor/event DTOs and labels     | `@evidence-poc/evidence-agent/browser`                                       |
| domain story acceptance compilation      | `@evidence-poc/evidence-acceptance/projection`                               |
| shared scripted API/renderer fixtures    | `@evidence-poc/desktop-testing` (tests only)                                 |

The feature libraries own their colocated tests. `EditorScreen` still coordinates
selection, layout and cross-feature behavior; project services, window lifecycle
and IPC registration remain in the Electron main process. No library imports
application files. Node agent/acceptance implementations are never imported as
runtime code by a browser feature.

## Module resolution

Workspace libraries are consumed **from source**, not from their built `dist`.
Each `libs/*/package.json` exports a `@evidence-poc/source` condition and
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
  Only draft APIs and generated acceptance files are updated; no API release
  or HTTP tests run automatically.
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
  `plays_role`. Dev Mode shows the cardinality at each endpoint.
- Drag empty canvas with the left, middle or right mouse button to pan. Left
  drag needs no modifier; Space+left drag also works. Wheel or two-finger scroll
  pans; pinch or Ctrl/Cmd+wheel zooms at the pointer.
- Click a card or press Enter or Space on a focused card to select it. Use
  **Cmd/Ctrl+click** to add or remove cards from the selection. Click a
  relationship to inspect its endpoints. Click empty canvas to clear the selection.
- In **Dev Mode**, click an endpoint's cardinality to cycle through its four presets.
  The inspector also lets you choose or clear the value. Click a responsibility
  badge to change the assigned role. **Delete** or **Backspace** on the canvas
  deletes the selection when its references allow it. **Cmd/Ctrl+Z** undoes the edit.

Type a business example on an empty canvas to sketch evidence cards in
lifecycle order. Command search is available from the header or **Cmd/Ctrl+K**.

Select a card, a set of cards, or a relationship to see the available actions.
Choose a suggested question, click **问 AI…**, or press **/** to open the
conversation beside the selected object or relationship. Follow-up questions
carry the same selection. **Cmd/Ctrl+Shift+K** opens the conversation for a
selection or the single-line canvas command when there is no selection. The
empty canvas offers a business-scenario guide. Review a turn with **保留** or
**撤销修改** before editing the model again. For a breach finding in **体检**, choose
**在画布中推演** to focus **分支推演 (What-If)** at the request's declared scenario step.
If the request has no flow example yet, use **定位** to find its card and add
an example to a business flow to enable playback for that request.

## Agent and sensors (phase 3)

```text
Canvas storming / selection inquiry ──▶ agentRuntime (main) via agent:prompt
                                    │ Pi AgentSession + built-in instructions
                                    │ custom tools: get_canvas_focus_context,
                                    │   evidence growth, apply_model_patch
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
  published revision. Tool calls do not wait for a renderer acknowledgement.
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

- The attribute table edits through commands (`add-attribute`,
  `remove-attribute`, `update-attribute`), so structural edits share the undo
  stack with text edits.
- Each key data row shows the provider the sensor engine classifies: contract
  term, domain source, negotiation source, result fact, request formation input,
  derived rule — or "decision owed". Nothing is stored for it; the badge is derived
  from the model, so it cannot drift from the ledger.
- CEL invariants are displayed in the inspector. The sensor engine reports
  syntax and reference problems independently of model persistence.
- In the delivery center, **编辑验收场景** opens the selected review scenario and
  applies structurally valid edits directly to the model. Invalid
  form input (such as an incomplete timestamp) is kept in the form only, and
  does not prevent closing or switching scenarios.
- A `fulfillment_request` exposes its completion condition, the confirmation that
  decides it and the breach condition. Pairing only offers confirmations in the
  same Contract Context, and a rejected guard is shown in the panel instead of
  crashing the window.

## MCP bridge (phase 4)

```text
Cursor / Claude Code / CLI ──stdio──▶ evidence (--mcp-stdio, headless)
                                        │ local socket (0600 / named pipe)
                                        ▼
                              main process: bridge + capture
                                        │ IPC: mcp:request / mcp:response
                                        ▼
                              renderer: ModelSession + projections
```

- `nx build evidence-mcp` builds the protocol package; the desktop declares it as
  a dependency and Vite aliases it in tests.
- Seven tools: `get_app_state`, `get_domain_model`, `get_selected_entity`,
  `get_key_data_audit`, `get_canvas_screenshot`, `apply_model_patch`,
  `run_stage_gate`.
- `apply_model_patch` is the only writer and it decodes into the same commands a
  human edit uses, so an external agent's change is one ⌘Z step.
- Screenshots are captured with selection rings and the zoom control hidden, so a
  multimodal agent reviews the model, not the editor.
- The app merges its server entry into `~/.cursor/mcp.json` and the Claude Desktop
  config when those directories already exist; the merge is idempotent and keeps
  every other server.

## Not implemented yet

- The packaged app has not been signed or notarized on this machine.
