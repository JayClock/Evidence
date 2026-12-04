# Agent feature

Nx project `desktop-feature-agent`, package `@evidence-poc/desktop-feature-agent`.

`EditorCanvasStage` owns a single `ExternalThreadProvider` for the editor. Its adapter dispatches canvas prompts, cancels runs, regenerates the selected reply and supplies suggestions for the current selection or What-If focus. The provider stays mounted during ledger visits so typed drafts survive. The transcript, suggestion row and composer share its runtime. Imported source text seeds that composer and the first sketch retains its original instructions when retried.

`useAgentConversation` consumes ACP events in order, publishes at most one running snapshot per animation frame, and writes the final snapshot on IPC settlement. Regeneration starts a fresh turn with the chosen user message and its original focus. Earlier turns keep their model-review and navigation targets.

`EvidenceAgentThread` supplies the message focus badge, inline patch review and locate action. `EvidenceToolUis` registers standalone `makeAssistantToolUI` renderers for `run_sensors` and the names in `MODEL_WRITE_OPERATOR_NAMES`. The modeling tools return the labels of entities and relationships changed by that call. New tool presentations belong here. Unregistered tools use the registry disclosure. [Thread registry and local patches](../ui-chat/src/assistant-ui/README.md)

The editor supplies a prompt function that publishes its current revision and
replays the main process's committed transactions into its local `ModelSession`.
`usePatchReview` reads the pending turn's ordered transactions and compares its
opening and latest snapshots to mark the canvas. The editor can keep the turn
as one history entry or restore the opening snapshot. Story branches and MCP
writes use the same review.
The feature uses the injected `EvidenceAgentApi` from
`desktop-contracts/agentIpc`; it has no application import or global IPC lookup.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-agent
```
