---
type: architecture
title: Business canvas and object inspector
description: How Evidence computes domain layouts, renders the React Flow viewport, attaches diagnostics, and presents field lineage and story-specific API behavior.
tags: [desktop, canvas, inspector, react-flow, fulfillment]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-8e402d467433b1e5f7f64178
    resource: repo://apps/desktop/src/renderer/screens/editor/EditorCanvasStage.tsx
  - id: openwiki-source-bcda79c0fdad4cd5c098911b
    resource: repo://apps/desktop/src/renderer/screens/editor/useCanvasQuickMutations.ts
  - id: openwiki-source-f0f06a0981a7ca97c510b44d
    resource: repo://apps/desktop/src/renderer/state/useEditorSession.ts
  - id: openwiki-source-50f41d92dd610018f85692d8
    resource: repo://apps/desktop/src/renderer/state/useGraphLayout.ts
  - id: openwiki-source-0e9598c3f82a767e6ca10632
    resource: repo://libs/desktop/feature-canvas/src/CanvasViewport.tsx
  - id: openwiki-source-6e68c0c1e5717ade71a301bb
    resource: repo://libs/desktop/feature-canvas/src/DiagnosticMarkers.tsx
  - id: openwiki-source-4627c03fe3c69aaf82172492
    resource: repo://libs/desktop/feature-canvas/src/FulfillmentEdge.tsx
  - id: openwiki-source-6d874554d1c41740fadb809b
    resource: repo://libs/desktop/feature-canvas/src/useReactFlowAdapter.ts
  - id: openwiki-source-c68ce38a9d309f3c3458aa39
    resource: repo://libs/desktop/feature-delivery/src/model/buildFlowReviewTree.ts
  - id: openwiki-source-000b39f31699cab4b8d68ff9
    resource: repo://libs/desktop/feature-inspector/src/inspector/AttributeDataGrid.tsx
  - id: openwiki-source-124f96739a75992558c391b8
    resource: repo://libs/desktop/feature-inspector/src/inspector/cel/CelCodeMirrorViewer.tsx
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
  - id: openwiki-source-8d0ffb3d7528805a524ee47f
    resource: repo://libs/evidence-canvas-interaction/src/selection/contextScope.ts
  - id: openwiki-source-40ed2cf21089af3de30a0699
    resource: repo://libs/evidence-canvas-interaction/src/selection/hoverHighlight.ts
  - id: openwiki-source-05bd80aa003f94bffd3e3ef4
    resource: repo://libs/evidence-model-core/src/diagnostics/diagnosticIndex.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Business canvas and object inspector

`@evidence/canvas-interaction` computes business-lane geometry without React or the DOM. The layout groups by context and fulfillment pair, aligns contracting parties and uses libavoid to route orthogonal segments. Its serialized tree preserves local and world coordinates. The desktop canvas adapts parent/child geometry and routed polylines to React Flow; the editor keeps model and selection in `ModelSession`, not in the viewport. Contexts sit under a synthetic root and other objects nest under their owner. Missing endpoints are skipped when building the tree, but a missing route during flattening is an error. Flattening offsets local points into world space. The editor memoizes geometry by graph, so selection, lens and step changes do not trigger a new layout.

React Flow handles pan, zoom (0.1–2) and viewport fitting, not free-form node dragging or relationship creation. Clicking the empty canvas or context background clears selection. Switching scope refits to scoped bounds; within a scope, ordinary changes preserve the camera when possible. New review targets can request framing. The floating dock uses viewport controls supplied through the HUD. Scoping masks existing geometry rather than laying it out again.

Relationship styles layer diagnostics, cardinality and step highlights on the routed points. `plays_role` carries direction; fulfillment edges use the declared pairs. Focus includes neighboring objects and responsibility links. Diagnostics attach only to explicitly referenced current entities, edges or known contexts, deduplicate by finding ID, and render only in scope. The engineering lens supplies route labels and diagnostic markers; selecting a finding can open the issues view.

## Inspector data and actions

The right pane switches between object details, relationships, multi-selection and the overview. Inline quick edits use typed session commands; fulfillment sections show the declared confirmation and role relationships and can hand richer modeling intent to the agent. The fields grid reads API origin categories from the shared classifier and provider status from the key-data ledger instead of maintaining its own lineage. The CEL viewer runs native analysis of the current model's expressions and displays its diagnostics.

For a story step, the API view presents prerequisite reads, the write, and result reads. A domain fixture becomes a prerequisite only if the active step actually consumes it (for example as a path parameter, derivation reference or causal dependency). Successful fulfillment-request creation shows `requestState: open` in write and read summaries and existing examples without fabricating missing JSON examples. Confirmation processing presents the applicable `on_emit` rules for the request, including `open → completed` and `open → breached`. The delivery review tree combines route counterexamples and compiled negative defenses via `routeNegativeCasesOf`; this is design evidence, not a runtime result.

Layout, libavoid and React Flow adapter tests protect geometry; inspector and playback tests cover the I/O chain, request state, field sources and scoped rendering. See [renderer state](./renderer-state.md), [key-data provenance](../language/key-data-and-provenance.md), and [delivery and contract diffs](../contracts/delivery-routes-and-diff.md).
