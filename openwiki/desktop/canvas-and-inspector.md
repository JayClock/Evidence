---
type: architecture
title: Business canvas and object inspector
description: How Evidence computes domain layouts, renders the React Flow viewport, attaches diagnostics, and presents field lineage and story-specific API behavior.
tags: [desktop, canvas, inspector, react-flow, fulfillment]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-8e402d467433b1e5f7f64178
    resource: repo://apps/desktop/src/renderer/screens/editor/EditorCanvasStage.tsx
  - id: openwiki-source-96a079588b63921b28e88d4d
    resource: repo://apps/desktop/src/renderer/screens/editor/EditorDetailsRail.tsx
  - id: openwiki-source-bcda79c0fdad4cd5c098911b
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasQuickMutations.ts
  - id: openwiki-source-269b4334df0f0e56a2b6595b
    resource: repo://apps/desktop/src/renderer/screens/EditorPlayback.integration.spec.tsx
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-50f41d92dd610018f85692d8
    resource: repo://apps/desktop/src/renderer/state/useGraphLayout.ts
  - id: openwiki-source-c3f380ab8a670460d9653b41
    resource: repo://libs/desktop/feature-canvas/src/ArchitectureRoutes.tsx
  - id: openwiki-source-0e9598c3f82a767e6ca10632
    resource: repo://libs/desktop/feature-canvas/src/CanvasViewport.tsx
  - id: openwiki-source-f061fbcec05a0bf931e07581
    resource: repo://libs/desktop/feature-canvas/src/colors.ts
  - id: openwiki-source-6e68c0c1e5717ade71a301bb
    resource: repo://libs/desktop/feature-canvas/src/DiagnosticMarkers.tsx
  - id: openwiki-source-4627c03fe3c69aaf82172492
    resource: repo://libs/desktop/feature-canvas/src/FulfillmentEdge.tsx
  - id: openwiki-source-7a1228eb46af6c602fefd762
    resource: repo://libs/desktop/feature-canvas/src/NodeCard.tsx
  - id: openwiki-source-6d874554d1c41740fadb809b
    resource: repo://libs/desktop/feature-canvas/src/useReactFlowAdapter.ts
  - id: openwiki-source-000b39f31699cab4b8d68ff9
    resource: repo://libs/desktop/feature-inspector/src/inspector/AttributeDataGrid.tsx
  - id: openwiki-source-124f96739a75992558c391b8
    resource: repo://libs/desktop/feature-inspector/src/inspector/cel/CelCodeMirrorViewer.tsx
  - id: openwiki-source-a53a7bfdf40eccf7935bee73
    resource: repo://libs/desktop/feature-inspector/src/inspector/EntityInspectorPane.tsx
  - id: openwiki-source-eeff197f4f41b9f080a458eb
    resource: repo://libs/desktop/feature-inspector/src/inspector/EntityRoutesSection.tsx
  - id: openwiki-source-f7e8d09c3ed8fd5b35774669
    resource: repo://libs/desktop/feature-inspector/src/inspector/FlowChainTable.tsx
  - id: openwiki-source-2705304ded6d7ebcd7c41094
    resource: repo://libs/desktop/feature-inspector/src/inspector/FulfillmentPairSection.tsx
  - id: openwiki-source-907db0a62784e18d1d287ccf
    resource: repo://libs/desktop/feature-inspector/src/inspector/KeyDataProvenanceView.tsx
  - id: openwiki-source-da741239faf5a3e93227cf13
    resource: repo://libs/desktop/feature-inspector/src/inspector/resolveEntityApiView.spec.ts
  - id: openwiki-source-329e2fdd1b963b693d975c9a
    resource: repo://libs/desktop/feature-inspector/src/RightInspector.tsx
  - id: openwiki-source-db81cea437d1fb6bd56596be
    resource: repo://libs/evidence-api/src/projection/entityApiView.ts
  - id: openwiki-source-9ee70d5240554c9ba831c12f
    resource: repo://libs/evidence-canvas-interaction/src/adapter/domainToLayoutTree.ts
  - id: openwiki-source-83718bb983fce0c284abb003
    resource: repo://libs/evidence-canvas-interaction/src/adapter/layoutTreeToGraph.ts
  - id: openwiki-source-933a43e088b5330b0086d177
    resource: repo://libs/evidence-canvas-interaction/src/engine/fulfillmentLayout.spec.ts
  - id: openwiki-source-66c9e1fc070aed34ca49ed14
    resource: repo://libs/evidence-canvas-interaction/src/engine/fulfillmentLayout.ts
  - id: openwiki-source-7df3ae17b1f14e113dbe0f71
    resource: repo://libs/evidence-canvas-interaction/src/engine/libavoidRouter.spec.ts
  - id: openwiki-source-0ae760ad3a5c96a106b90cc0
    resource: repo://libs/evidence-canvas-interaction/src/layout/serializable.ts
  - id: openwiki-source-66b7977509885454f014f8d1
    resource: repo://libs/evidence-canvas-interaction/src/overlay/devOverlay.ts
  - id: openwiki-source-8d0ffb3d7528805a524ee47f
    resource: repo://libs/evidence-canvas-interaction/src/selection/contextScope.ts
  - id: openwiki-source-40ed2cf21089af3de30a0699
    resource: repo://libs/evidence-canvas-interaction/src/selection/hoverHighlight.ts
  - id: openwiki-source-05bd80aa003f94bffd3e3ef4
    resource: repo://libs/evidence-model-core/src/diagnostics/diagnosticIndex.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Business canvas and object inspector

`@evidence/canvas-interaction` computes business-lane geometry without React or the DOM. The layout groups by context and fulfillment pair, aligns contracting parties and uses libavoid to route orthogonal segments. Its serialized tree preserves local and world coordinates. The desktop canvas adapts parent/child geometry and routed polylines to React Flow; the editor keeps model and selection in `ModelSession`, not in the viewport.

React Flow handles pan, zoom (0.1–2) and viewport fitting, not free-form node dragging or relationship creation. Clicking the empty canvas or context background clears selection. Switching scope refits to scoped bounds; within a scope, ordinary changes preserve the camera when possible. New review targets can request framing. Story playback computes callout placement and camera follow against the model geometry.

Occurrence-bearing evidence is shown as an instant, other evidence as a span, and non-evidence as ordinary cards. Relationship styles can layer diagnostics, cardinality, changes and playback; `plays_role` carries direction, while dashed fulfillment-pair lines visualize declared pairings. Diagnostics attach only to explicitly referenced current entities, edges or known contexts, deduplicate by finding ID, and render only in scope. The engineering lens adds route counts, entrypoint labels and reachability or pruning diagnostics to the canvas and inspector.

## Inspector data and actions

The right pane switches between object details, relationships, multi-selection and the overview. Inline quick edits use typed session commands; fulfillment sections show the declared confirmation and role relationships and can hand richer modeling intent to the agent. The fields grid reads API origin categories from the shared classifier and provider status from the key-data ledger instead of maintaining its own lineage. The CEL viewer runs native analysis of the current model's expressions and displays its diagnostics.

For a story step, the API view presents prerequisite reads, the write, and result reads. A domain fixture becomes a prerequisite only if the active step actually consumes it (for example as a path parameter, derivation reference or causal dependency). Successful fulfillment-request creation shows `requestState: open` in write and read summaries and existing examples without fabricating missing JSON examples. Confirmation processing presents the applicable `on_emit` rules for the request, including `open → completed` and `open → breached`. For each POST, the engineering view can disclose business counterexamples and compiled negative defenses via `routeNegativeCasesOf`; this is design evidence, not a runtime result.

Layout, libavoid and React Flow adapter tests protect geometry; inspector and playback tests cover the I/O chain, request state, field sources and scoped rendering. See [renderer state](./renderer-state.md), [key-data provenance](../language/key-data-and-provenance.md), and [delivery and contract diffs](../contracts/delivery-routes-and-diff.md).
