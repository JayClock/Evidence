---
type: workflow
title: Story review, model health and delivery surfaces
description: Where the desktop shows model objects, diagnostics, business stories and delivery review, and what those actions change or leave read-only.
tags: [desktop, workspace, ledger, story, delivery]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-c61f941f447e2e736df88948
    resource: repo://apps/desktop/src/main/settingsIpc.ts
  - id: openwiki-source-ec2d5807f3d43cd3519b5a27
    resource: repo://apps/desktop/src/renderer/components/settings/SettingsModal.tsx
  - id: openwiki-source-ae69653639dab2eaebe86524
    resource: repo://apps/desktop/src/renderer/screens/editor/modelHealthFindings.ts
  - id: openwiki-source-ab8c1816a4711b686ef81b71
    resource: repo://apps/desktop/src/renderer/screens/editor/ProjectLoader.tsx
  - id: openwiki-source-8e48283f038c8d59905f24b7
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasNavigation.ts
  - id: openwiki-source-74158507676a0014907d29c4
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.spec.tsx
  - id: openwiki-source-9459ee1a8fc917f2d94619ce
    resource: repo://apps/desktop/src/renderer/screens/EditorScreen.tsx
  - id: openwiki-source-febf1dc4c40bace9f81ae6c9
    resource: repo://apps/desktop/src/renderer/state/commandRegistry.ts
  - id: openwiki-source-bb6258935fdbbe2efa81dede
    resource: repo://apps/desktop/src/renderer/state/useEditorShortcuts.spec.tsx
  - id: openwiki-source-e4eff0404180d86ccc5c9300
    resource: repo://apps/desktop/src/renderer/state/useEditorShortcuts.ts
  - id: openwiki-source-5c9b3359cf58a8175a7e8c84
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceLayoutState.ts
  - id: openwiki-source-88c2cf158d909847e6c52c0d
    resource: repo://apps/docs/en/reference/desktop-shortcuts.md
  - id: openwiki-source-5edd69f07528f82233853953
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/FlowReviewWorkspace.tsx
  - id: openwiki-source-42551ef7554748ac06244f9a
    resource: repo://libs/desktop/feature-ledger/src/useEntityLedger.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-5b1a81337036eb5d89c61daa
    resource: repo://libs/evidence-api/src/projection/deliveryMeta.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Story review, model health and delivery surfaces

The workbench puts story review and the AI composer in the main stage. The flow navigator and companion graph have independent visibility and widths, with splitters between panes. Domain focus and variation comparison can replace the story view without creating a second session. `ProjectLoader` handles opening failures; a live-model synchronization error appears as an alert in the companion graph.

## Review a story or locate a problem

Choose a flow and select a step to inspect its evidence. Review is step-driven, not an autoplay sequence. What-If rehearses model rules locally; it does not contact a backend. Switch business and engineering lenses with `Shift+D` without losing the current selection or camera. `Mod+B` toggles navigation. `Mod+1` opens the ledger dialog over the session. Filter by category or search, inspect technical columns, export the results as CSV or locate an object on the canvas.

`Mod+2` opens global model checks. Validation, route cuts, sensor findings, story gaps and background hardening status feed one list. The same flow or entity and label share an entry; a blocker wins over a suggestion. A finding can target a story step, entity, field, context or relationship. Route restoration is disabled while delivery is loading or stale, persistence is pending or files conflict.

## Delivery and settings

`Mod+E` opens the delivery sheet. Inspect route selection, context boundaries, compatibility changes and saved pipeline status separately from the live preview. Review distinguishes rule counterexamples from derived defenses. Fuzz readiness requires `ProblemDetails`, at least one POST and a declared 400 response on every POST. The suggested Schemathesis command is not a test result.

Settings groups workspace delivery and acceptance options separately from local AI providers, ACP assistants and workbench preferences. Saving valid workspace settings asks main to regenerate artifacts; local lens preferences propagate across windows. Settings are opened via the header or `Mod+,`.

`Mod+K` opens commands and search, `Mod+Shift+K` opens the composer and `Mod+S` flushes pending persistence. A consumed key is not dispatched twice. Outside dialogs and the engineering drawer, Escape closes active canvas AI first, then exits the flow or clears selection. Ordinary text fields keep their own Escape. See the [shortcut reference](../../apps/docs/en/reference/desktop-shortcuts.md).

See [canvas and inspector](./canvas-and-inspector.md), [renderer state](./renderer-state.md), [patch review](./ingestion-and-patch-review.md), and [delivery routing](../contracts/delivery-routes-and-diff.md).
