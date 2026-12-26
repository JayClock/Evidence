# Agent feature

Nx project `desktop-feature-agent`, package `@evidence/desktop-feature-agent`.

`EditorCanvasStage` owns a single `ExternalThreadProvider` for the editor. Its adapter dispatches canvas prompts, cancels runs, regenerates the selected reply and supplies suggestions for the current selection or What-If focus. The provider stays mounted during ledger visits so typed drafts survive. The transcript, suggestion row and composer share its runtime. Imported source text seeds that composer and the first sketch retains its original instructions when retried.

`useAgentConversation` consumes the runtime's Pi-derived conversation events in order, publishes at most one running snapshot per animation frame, and writes the final snapshot on IPC settlement. Regeneration starts a fresh turn with the chosen user message and its original focus. Earlier turns keep their navigation targets.

`EvidenceAgentThread` supplies the message focus badge, locate action, and tool cards. `toolNarratives.ts` maps Evidence tools to business titles and progress summaries. The modeling cards show the labels of concepts and relationships changed by each action. In the engineering lens, cards offer a separate disclosure for the original tool name, arguments, and result. [Thread registry and local patches](../ui-chat/src/assistant-ui/README.md)

The editor sends turn requests to the bundled CLI. The runtime owns the writable
session, checkpoint history and ordering of MCP writes. The feature displays the
confirmed revision and requests a restore through the same session.
The feature uses the injected `EvidenceAgentApi` from
`desktop-contracts/agentIpc`; it has no application import or global IPC lookup.

```bash
pnpm exec nx run-many -t test,typecheck,lint -p desktop-feature-agent
```
