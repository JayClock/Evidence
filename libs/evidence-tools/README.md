# Shared model tools

Nx project: `evidence-tools`; package: `@evidence-poc/evidence-tools`.

A universal, in-memory domain tool registry. It has no Pi SDK, MCP SDK, Electron,
filesystem or HTTP dependency. `createModelTools(ports)` supplies the shared name,
label, description, Zod input schema, write-safety annotations and execution path
for:

- `apply_model_patch`
- `batch_add_evidence_stubs`
- `split_evidence_to_pair`
- `link_proposal_to_rfp`
- `identify_subject_matter`
- `bind_party_role`
- `bind_key_data_source` (optional enrichment)
- `assign_fulfillment_context`
- `inspect_fulfillment_request` (read-only)
- `record_breach_outcome`
- `roleify_and_invert_dependency`

Every `run(input)` validates before invoking a host port. Recipes resolve against
the host's current document, build a standard patch batch without mutating that
document, and submit it once through `applyModelPatch`. Invalid references and
host refusals remain tool errors, not partial writes or passing results.

The host retains authorization, static guards, transaction/undo history and stale
snapshot protection. Write annotations are deliberately destructive and
**non-idempotent**; a registry is not a new persistence or permission layer.

`evidence-mcp` exposes the registry through MCP for built-in Pi and external ACP
agents. Canvas screenshots, sensor runs and API projection use the same MCP server.

```bash
pnpm exec nx run-many -t lint,typecheck,test -p evidence-tools,evidence-agent,evidence-mcp
```

Registry tests cover validation-before-I/O, one-batch mutation, source immutability
and guard refusals. Adapter tests verify shared schemas and descriptions, while
`pnpm boundaries:drill` rejects a reverse dependency on an SDK adapter.
