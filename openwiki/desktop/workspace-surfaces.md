---
type: workflow
title: Workspace, ledger, playback and delivery surfaces
description: Where the desktop shows model objects, diagnostics, business stories and delivery review, and what those actions change or leave read-only.
tags: [desktop, workspace, ledger, story, delivery]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-50653d85dd136bcea03c759a
    resource: repo://apps/desktop/README.md
  - id: openwiki-source-5d33672c45ec58cd29dce507
    resource: repo://apps/desktop/src/main/main.ts
  - id: openwiki-source-c61f941f447e2e736df88948
    resource: repo://apps/desktop/src/main/settingsIpc.ts
  - id: openwiki-source-2ff5ad29deef1166ab3731d6
    resource: repo://apps/desktop/src/renderer/components/canvas/CanvasFloatingHud.tsx
  - id: openwiki-source-29f60f1a4fe3d6d3c2e49178
    resource: repo://apps/desktop/src/renderer/components/layout/ActivityRail.tsx
  - id: openwiki-source-ec2d5807f3d43cd3519b5a27
    resource: repo://apps/desktop/src/renderer/components/settings/SettingsModal.tsx
  - id: openwiki-source-8e48283f038c8d59905f24b7
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasNavigation.ts
  - id: openwiki-source-119225238141237a7ade4a1f
    resource: repo://apps/desktop/src/renderer/screens/editor/useEditorModeling.ts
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
  - id: openwiki-source-cd0c9b3dd84e3af20289b703
    resource: repo://apps/desktop/src/renderer/state/useWorkspaceViewMode.ts
  - id: openwiki-source-8a70012bfb7949156b756611
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/DeliveryStatusBar.tsx
  - id: openwiki-source-5edd69f07528f82233853953
    resource: repo://libs/desktop/feature-delivery/src/components/delivery/FlowReviewWorkspace.tsx
  - id: openwiki-source-42551ef7554748ac06244f9a
    resource: repo://libs/desktop/feature-ledger/src/useEntityLedger.ts
  - id: openwiki-source-245f4a200cbde2a0d89ec4b6
    resource: repo://libs/desktop/feature-story/src/state/useStoryPlayback.ts
  - id: openwiki-source-5b1a81337036eb5d89c61daa
    resource: repo://libs/evidence-api/src/projection/deliveryMeta.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Workspace, ledger, playback and delivery surfaces

The editor composes a header, two-entry activity rail, canvas or ledger, resizable details rail and bottom status. The horizontal layout persists under `evidence-studio-horizontal-v2`. Missing or failed project opens show a full message screen; a live-bridge failure appears as an alert above the studio. Surface changes do not fork the model session.

## Canvas, ledger and playback

The activity rail provides model compliance and business flows; the header opens the ledger, while modeling chat is on the canvas. The canvas HUD fits and zooms the view and exposes lens controls. The engineering lens shows more technical detail without changing the model. Ledger filters and search act on the current model, and CSV exports the current results. Locate an object from the ledger to return to the canvas and focus it. Problem navigation can focus an attribute, context or edge; coverage findings can lead to clarification.

Business flow playback follows an authored story and coordinates the camera and step details. Switching to the ledger pauses it without losing the flow or step. What-If is a local model and rule rehearsal, not HTTP acceptance. When a business breach is confirmed, the agent can continue from the focused trigger to author the follow-up branch. Technical rejections are derived separately for acceptance review.

## Delivery and settings

Delivery Hub is a read-only preview. It exposes candidate routes and context boundaries, reachability and broken-chain information, baseline compatibility findings, and saved pipeline states. The flow review distinguishes rule counterexamples from automatically derived defenses and lets users inspect the trigger and expected response. Fuzz readiness is a contract check for `ErrorResponse` and declared POST 400 responses; it offers a copyable CLI command, not evidence that a backend passed fuzzing.

Settings groups workspace delivery and acceptance options separately from local AI providers, ACP assistants and workbench preferences. Saving valid workspace settings asks main to regenerate artifacts; local lens preferences propagate across windows. Settings are opened via the header or `Mod+,`.

`Mod+K` opens commands and search, `Mod+S` flushes pending persistence, and Escape backs out of the active interaction. Review shortcuts (`Mod+Enter` keep, `Mod+Backspace` retract) apply only to an eligible pending turn; a permission prompt has priority. Tests cover shortcut routing, preview and derived checks, and settings navigation.

See [canvas and inspector](./canvas-and-inspector.md), [renderer state](./renderer-state.md), [patch review](./ingestion-and-patch-review.md), and [delivery routing](../contracts/delivery-routes-and-diff.md).
