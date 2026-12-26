# @evidence/desktop

Electron desktop workspace for models built with 履约建模法. It opens a
local `<project>/.evidence/model` directory, draws the model as an interactive
canvas and writes edits back to the same JSON files that Git, the sensors and
the MCP tools already read.

## Run

```bash
nx start desktop        # Electron Forge dev (Vite HMR for the renderer)
nx test desktop         # both Vitest groups
nx run desktop:test-unit # jsdom suites without staging the CLI
nx run desktop:test-host # Node integration suites against the staged CLI
nx typecheck desktop    # tsc for app and spec configs
nx build desktop        # cached host build for nx run-many
pnpm desktop:package    # unpacked app with bundled CLI host in apps/desktop/out/
pnpm desktop:verify-packaged     # run the packaged app and bundled ACP/MCP commands
pnpm desktop:make -- --skip-package   # make installers from the verified app
pnpm nx release --groups=desktop --skip-publish --dry-run  # preview the version, tag and changelog
```

Pass Vitest filters to the matching group, for example
`pnpm nx run desktop:test-unit --args="src/main/appPreferences.spec.ts"`.

`package`, `verify-packaged` and `make` accept `-- --arch=x64` or `-- --arch=arm64`.
Use a Node runtime matching the installer target so the CLI host stages that platform's native dependencies.
`make` stages the installers and their SHA-256 checksums under
`apps/desktop/out/release/<platform>-<arch>/`. The development app and the
packaged smoke test need a display. On Linux CI the smoke test runs under Xvfb.

See the [desktop release skill](../../.agents/skills/desktop-release/SKILL.md) for
the local installer, version preview and GitHub release commands.

## Editor navigation

- Search for a story, step, role, field or money amount (such as `39.00`) in the left rail or with **Cmd/Ctrl+K**. Open a result to jump to its step, then use the star to save the story for this session. **待确认收件箱** lists assumptions and disputes. **下一项** moves to the next item.
- In a journey, choose an act to expand its steps. **专注演练** narrows the navigator to the current flow while keeping the companion graph available. Select **全部流程** to restore the full navigator.
- Select **沿用当前口径** for local confirmation. For a different outcome, use **补充意图** to discuss it with the assistant. Check the proposed values, conditions and evidence before authorizing a revision. The story checklist lets you confirm selected assumptions and revisit earlier decisions.
- **Shift+D** switches between **业务视角** and **工程视角** in the same step, keeping the selected field, scroll position and camera. **Cmd/Ctrl+B** toggles the navigator and **Cmd/Ctrl+I** toggles the companion graph. The graph opens as an overlay below 1180 px and the navigator below 920 px. Opening chain debugging below 1360 px closes the navigator until you reopen it.
- Select a story step to open its receipt. **查看核算依据** explains a calculated result with the values used in the rehearsal. **依据凭证** leads back to earlier steps. The companion graph starts with **整个故事** and highlights the selected evidence. Click a receipt or numbered path to return to the step. Manual pan and zoom keep the camera in place.
- In **双例对照**, choose **只看差异** to compare roles, receipts and field values. Follow a source and return to resume at the same position.
- Use **只读提问** to ask about the current story. **分析 / 修改模型** allows the assistant to change the model. Each mode keeps its own draft. Check the progress and actual changes before accepting a result.
- **变更与回归** compares the current model with the opening version or a turn checkpoint. A published OpenAPI baseline is available for contract comparison. In **如果违约或超时**, choose **保存业务反例** and specify an expected outcome. Run one or all saved cases against the current version in **业务回归集**.
- Step diagnostics show missing examples and rule errors where they occur, with repair or retry actions. In **工程视角**, **工程契约 X 光** also shows the route, exposure, roles, field sources and CEL rules. Delivery distinguishes static coverage, rehearsal, stub responses and backend HTTP receipts. Returning from debugging restores the selected acceptance case.
- **概念词典** in the graph toolbar or **Cmd/Ctrl+1** opens the Business Glossary. Search by name or key and press Enter to read the first result. Follow links between objects, fields and rules. **辨析概念** compares two objects. **列表** filters objects by business boundary and route binding. **导出 CSV** includes every matching object, including rows outside the viewport. Direct canvas edits offer **撤回** for four seconds.
- **交付** or **Cmd/Ctrl+E** opens the delivery center. Its preflight lists blockers and links to their story steps or graph objects. **Cmd/Ctrl+Shift+R** reruns checks. The three tabs are **OpenAPI 3.1 契约** with context filtering and read-only JSON preview, **会话变更 (Diff)**, and **Bruno 黑盒验收**.
- **Cmd/Ctrl+K** searches commands and business objects. Open **支撑域** to follow a service credential to the story. Choose a candidate field when the model links only the credential. Drag during playback to take over the camera, then choose **重新跟随** to resume tracking.
- **Cmd/Ctrl+L** focuses the AI composer. In a story, use **选择讨论对象** to discuss the receipt, a field, an assumption or a dispute. **最近对话** returns to the original step and restores its unsent draft within this workspace session. Switching subjects invalidates a pending proposal. Clicking the story or graph leaves the conversation open. **Esc** dismisses a menu first, then closes the conversation. The latest checkpoint still offers **撤回本轮** above the input.
- **停止** requests cancellation of the current turn. If the turn finishes first, its result stands. Edits already saved remain available for undo. If the CLI disconnects, reload the project and check the model before sending another request. The editor never resends the turn automatically. Glossary questions stay read-only in conversation history.
- With an empty composer, a story can offer up to three **建议问题**. The first questions come from the current step. Each answer can replace them or clear the row. Selecting one sends it immediately and turns on **只读提问** for that receipt until you turn it off. Use **建模操作** to start an explicit task such as a rehearsal. A revision still needs separate confirmation.
- Verified citations link to the source receipt or field, its contract and delivery checks. Use **编辑问题** to revise a question and **恢复原草稿** to bring back any unsent text.
- At a fulfillment request, **如果违约或超时** offers the exceptions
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
  Ordinary modeling turns apply when they settle. Use the checkpoint summary to revert the turn or restore a previous version.
  **Esc** closes the active AI thread or focuses the current canvas selection.
  Opening **概念词典** pauses playback. Follow a field into **交付中心** and
  use the return buttons to retrace your steps. Playback stays paused at the
  selected call. If the model changes, select the destination again. A missing
  field opens its object with a notice. A missing acceptance case requires a
  new selection.
- In **待确认收件箱**, check the proposed changes before choosing **确认这项修订**. Changing the question, target or model revision invalidates an open preview. Each **仅允许本次** prompt applies to one proposed write. If a write is denied or fails, review the proposal again before retrying.
- Preparing a draft from **修改意见** leaves it in the composer until you send it. If a step is no longer available, correct the affected comments before submitting the batch. Edits made while a request is running remain in the list, even if the wording matches the original.
- Open **链式联调** from **故事工具**, **联调此步** from the central contract,
  or **在工程视角原位联调** from a step in delivery. Inspect the example before sending any requests. Use **运行至此** or press **Cmd/Ctrl+Enter** in the positive run panel to run
  just the unpassed prerequisites and stop after that node. If a prerequisite
  fails, the drawer shows its receipt and no further steps run. Requests still
  need matching HAL links or Location headers; enable optional routes in the
  delivery sheet when they are needed for navigation. **正向联调**
  shows the allowed roles, captures and OpenAPI checks. **负向用例** runs the
  compiled rule counterexamples and derived checks with a separate prerequisite
  replay. **查看中央契约 ↗** closes the drawer and returns to the contract for
  the same step.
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
  suite under `.evidence/acceptance/`, including the native manifest, Bruno collection,
  contract index and output digests.
  Review local edits and run `evidence export` once to upgrade older generated
  trees before autosync can replace them.
- **Cmd/Ctrl+Shift+R** reruns model checks. Automatic checks run after edits reach disk.

## Settings

Open **设置** from the gear in the header or press **Cmd/Ctrl+,**. With a project open, **项目与交付** edits the shared settings in `.evidence/config.json`. The footer previews the pending JSON before saving. Saving schedules a refresh of the release contracts, acceptance suite, and enabled workflows from the latest saved model. The delivery sheet still owns optional API route selection. See the [workspace settings reference](../docs/en/reference/workspace-layout.md#shared-settings).

**本机与应用** is also available on the dashboard. **工作台与通用** stores the startup workbench mode and automatic-update preference in `userData/preferences.json`. The startup mode applies when opening the editor. Automatic-update changes apply after restart on supported packaged builds. `EVIDENCE_DISABLE_AUTO_UPDATE` takes precedence when present.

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
│   ├── main/          # windows, IPC, authorized paths, keychain,
│   │                  # MCP authorization and CLI supervision
│   ├── preload/       # the only `contextBridge` surface (index.ts)
│   └── renderer/      # editor shell and remaining screens; composes Feature libs
├── tests/             # integration tests against the product-procurement fixture
└── forge.config.mjs   # main and preload entries plus the staged CLI
```

The folder per process mirrors Electron's runtime boundaries: `main/` may import
`node:*`, `preload/` talks to `electron` and `desktop-contracts`, and `renderer/`
is plain DOM. Only the application shell reads `window.evidenceAPI`; feature hooks
receive narrow, typed API ports explicitly.
Forge names the preload bundle after its entry, so `vite.preload.config.mjs`
pins `preload.js` — the name `windows.ts` loads.

Renderer behavior is shared through Nx libraries:

| Renderer concern                                                   | Source of truth                                                              |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| read-only graph, story projections, diagnostic reports and indices | `@evidence/model-core` (universal)                                           |
| read-only projection, edit requests and selection                  | `@evidence/model-session/view` (universal)                                   |
| canonical delivery addressing and What-If evaluation               | `@evidence/fulfillment` (universal)                                          |
| IPC DTOs and channel constants                                     | `@evidence/desktop-contracts`                                                |
| layout, viewport                                                   | `@evidence/canvas-interaction`                                               |
| companion canvas and selection actions                             | `@evidence/desktop-feature-canvas`                                           |
| story, delivery, modeling agent UI/hooks                           | `desktop-feature-story`, `desktop-feature-delivery`, `desktop-feature-agent` |
| business glossary                                                  | `desktop-feature-ledger`                                                     |
| chat thread and message parts                                      | `desktop-ui-chat`                                                            |
| browser agent stream event DTOs                                    | `@evidence/agent/browser`                                                    |
| domain story acceptance compilation                                | `@evidence/acceptance-compiler`                                              |
| shared scripted API/renderer fixtures                              | `@evidence/desktop-testing` (tests only)                                     |

The feature libraries own their colocated tests. `EditorScreen` still coordinates
selection, layout and cross-feature behavior. Electron main owns windows, system authorization and IPC registration.

The editor assembles the five features through callbacks and slots. Story owns
navigation, comparisons and the review inbox. Delivery owns one chain session
per workspace and indexes findings by step. Canvas computes layout and displays
the session snapshot. Agent adapts the chat thread and imported drafts. Ledger
owns row projection, filtering and CSV downloads.

Only main imports the four entries of `@evidence/desktop-native`. The project
catalog lives in `/projects`, local settings in `/config`, MCP bridge
management in `/mcp` and provider settings and ACP installation in `/ai`. The
CLI session bound to each editor delegates model writes and publication to
Runtime.

No library imports application files. Node agent/acceptance implementations are never imported as
runtime code by a browser feature. Runtime coordinates `evidence-delivery-pipeline` and `evidence-sensors`. Renderer diagnostics consume `SensorReport` over the typed bridge.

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
Editor intent → preload → main window authorization → bundled CLI app-server
Terminal command ───────────────────────────────────→ @evidence/runtime
                                                       ├─ ModelSession and history
                                                       ├─ persistence and disk digest
                                                       └─ diagnostics and delivery
```

Electron starts the bundled `cli-host/dist/cli.js app-server --stdio` in Node mode. Desktop and CLI handshake using the paired build ID and app-server protocol 3.0 over Content-Length frames. Replace or restore both together.
Keep the RunAsNode fuse enabled. Startup verifies resources and negotiates a build
and protocol version. The desktop works without a separate installation of Node,
the CLI or oasdiff. Both development and packaged builds use the CLI host's
installed oasdiff package. Each window receives an opaque handle. Edits carry the expected
revision and an operation ID. Only the runtime holds the workspace write lock.

Choose **关于 Evidence Modeling** from the macOS application menu or press
**F1** on Windows/Linux for the desktop version, embedded CLI version, RPC
protocol and host build ID. Copy these details when reporting a difference with CI. The
terminal CLI is installed separately; updating it does not update the desktop.

Use `feat(desktop)` or `fix(desktop)` for desktop-only changelog entries.
See the [changelog rules](../../.github/cli-release.md#coordinating-a-desktop-release)
for shared changes and commits without a product scope.

Desktop `v…` and CLI `cli-v…` tags advance independently. A UI-only release can
reuse the same CLI. For a change to the shared engine or its resources, publish
the CLI first. Public desktop releases verify the exact version in
`apps/cli/package.json` against npm and the CLI release checksums, compare the
host and CLI on a common model, and require every installer to carry that build.
The desktop release notes record both commits, protocol, CLI archive checksum
and build ID. Stable desktop versions require a stable CLI; a desktop RC can use
an RC or stable CLI. Local builds and draft rehearsals use the workspace host.

If the host disconnects, the canvas stays locked and unconfirmed writes have an
unknown outcome. The View menu and its reload shortcuts cannot replace a
disconnected canvas. **重新加载** compares the canvas revision with a read-only copy
of the project on disk. Use **复制画布草稿** to keep the current model as JSON.
Cancel to stay on the canvas, or choose **放弃修改并重新加载** to adopt the
checked version. If the files change again, inspect them again. Reconnecting
never resubmits edits.
Reopen with a complete matching build. Never mix a different CLI into the app.
For rollback, preserve unsaved material, close all writers and first test a copy
of the project with the previous complete desktop distribution.

- There is no Save button. `Cmd/Ctrl+S` flushes queued edits immediately or
  regenerates artifacts for an already persisted model. Normal close and quit
  drain writes. If saving fails, return to the editor, explicitly retry, save
  a separate copy, or discard. A conflict blocks retry. An unknown outcome
  allows only returning to the editor or explicitly discarding the draft.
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
  relationship to select it. Click empty canvas to clear the selection.
- In **工程视角**, the companion graph's selection bar lets you rename a node or
  relationship, set or clear endpoint cardinalities, and request AI role
  isolation for a direct cross-contract connection. A selected node can link
  to its aggregate, stories or glossary where applicable. Delete a node from
  its **更多操作** menu; **Delete** or **Backspace** on the canvas deletes a
  selected relationship when its references allow it. **Cmd/Ctrl+Z** undoes the edit.

Type a business example on an empty canvas to sketch evidence cards in
lifecycle order. Command search is available from the header or **Cmd/Ctrl+K**.
Paste material into the dashboard composer, or drop a Markdown, plain text or
Word (.docx) document. On a return visit, press **Cmd/Ctrl+I** to expand the
composer. Local matching shows the same candidates, evidence and questions as
modeling bootstrap for the same text. **开始 AI 起草** opens a temporary draft
and submits the material. Without AI, **打开草稿** brings the material into the
workbench without sending it.

Browse **从业务模式开始** to open a complete offline model with **使用模板** or
prepare an editable outline with **填入主线**. Expand the catalog to filter by
one or more fulfillment patterns. **按所选模式起草** works even when no single
archetype covers the whole combination. **查看案例** opens the reference in the
system browser. **Cmd/Ctrl+N** opens the template picker.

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
**在画布中推演** to focus **如果违约或超时** at the request's declared scenario step.
If the request has no flow example yet, use **定位** to find its card and add
an example to a business flow to enable playback for that request.

## Agent and sensors

The main process authorizes a workspace and supplies the selected provider's
launch configuration. The CLI runtime runs the ACP conversation, approves or
rejects operations against the current revision and keeps turn checkpoints.
The editor follows events and reloads a snapshot after a gap. Undo and checkpoint
restoration send commands back to that same session. Inquiries are read-only.

- Key data that still owes a provider decision is a warning, not a static error,
  but it keeps `isStageGateReady` false — the model can be saved, the gate stays
  shut.
- Modeling turns run one at a time. Canvas inquiries, MCP writes and simulated
  breach branches share the review card. Model edits, history, the glossary and
  the delivery center become available once the active turn and its review are
  settled. Only kept changes reach persistence and delivery projections.

## Key data, CEL and fulfillment editing (phase 4)

- Key data in a request step's **工程契约 X 光** can be locked as caller input.
  Use the field's AI action to discuss the calculation and review a CEL derivation patch.
- Each key data row shows the provider the sensor engine classifies: contract
  term, domain source, negotiation source, result fact, request formation input,
  derived rule — or "decision owed". Nothing is stored for it; the badge is derived
  from the model, so it cannot drift from the glossary.
- The central step contract displays CEL invariants, fulfillment decisions and
  matching counterexamples. The sensor engine reports
  syntax and reference problems independently of model persistence.
- In the delivery center, **AI 生成验收场景** returns to the canvas to discuss
  negative cases for the selected story or an end-to-end scenario for the model.
  After you accept the patch, the delivery pipeline regenerates acceptance cases.
- A `fulfillment_request` exposes its completion condition, the confirmation that
  decides it and the breach condition. In playback, **和 AI 一起续写异常分支** opens a
  canvas conversation about the request or selected hypothesis and lets you review a branch patch.

## MCP transport

Cursor uses authenticated loopback HTTP. Claude Desktop uses the bundled
`mcp --stdio --bridge` command. **文件 → 注册或更新 MCP 客户端…** previews each
change before writing the managed entry. Repeat after restarting the desktop
because its endpoint and token rotate. **文件 → 恢复 MCP 注册…** restores a
matching registration from the private `userData/mcp-backups` directory.
See [client migration](../docs/en/how-to/ai-and-mcp.md) for custom commands.

The desktop provides window authorization and captures the selected canvas.
The runtime checks revisions and executes MCP tools using the same editor
history. For an independent session, close the project and use
`evidence mcp --stdio --workspace .`. Canvas capture requires a connected editor.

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
