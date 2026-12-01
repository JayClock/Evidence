# Agent feature

Nx project: `desktop-feature-agent`; package: `@evidence-poc/desktop-feature-agent`.

Owns node inquiry and patch review. The [official assistant-ui Thread](../ui-chat/src/assistant-ui/README.md)
handles the transcript, reasoning, tool disclosures, and composer. An external-store
adapter projects Pi's message snapshots into the Thread; it does not run a second
agent or persist chat history. Pi sessions and model loading live in `evidence-agent`. Native checks live in
`evidence-agent-sensors`.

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
