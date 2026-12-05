# evidence-schema

Typed contracts for the 履约建模法 model format (FM v10), shared by the desktop
client, the model core and the MCP tools. Entity `id` is a lowercase UUID used
for references. The model-wide unique `key` determines derived routes and file
names. Use `rename_entity` to change it and migrate story path parameters in
the same transaction. Other source IDs retain the domain ID grammar.

- `primitives/` (L0) — closed vocabularies, identifiers, value types, HTTP value
  payload schemas, JSON guards, canonical serialization and JSON Patch.
- `model/` (L1) — entity, relationship, rule, story, capability, clause,
  provenance and document syntax AST types with narrow guards, mirroring
  `schemas/*.json` field for field. Those JSON Schemas ship beside the code as
  the published contract; the types are the executable form of them.
- `queries/` (L2) — pure read-only AST queries and derived domain concepts
  (lifecycle stages, key-data sources, domain hierarchy, domain participants,
  story lineage and story work objects).
- `validation/` (L3) — `strictValidateDomainModel` and `DomainModelDocumentSchema`
  hold the static FM checks (ids, category contracts, context ownership,
  responsibility, relationship endpoints, derivation symmetry, story lineage and
  step references). Traceability, key-data providers, scope completeness and CEL
  evaluation are separate passes in `evidence-model-core` and `evidence-cel`.
  The desktop inspector owns its group, editor and reference-picker metadata.
- `contracts/` (L4) — external collaboration inputs (ingestion drafts and
  agent/MCP operator/growth tool inputs).

Reading path for newcomers:

1. `src/primitives/vocabulary.ts` — closed-set vocabulary primitives.
2. `src/model/document.ts` & `src/model/entity.ts` — document envelope and core entity ASTs.
3. `src/queries/lifecycle.ts` & `src/validation/validateDocument.ts` — derived lifecycle queries and static graph validation orchestration.

Each story file declares its own steps. A local step ID refers to the story
that authored the reference. Use `storyId#stepId` to reference an inherited
step through the parent’s `forkedFrom` anchor.

```bash
nx build evidence-schema
nx test evidence-schema
```

`tests/fixtures/product-procurement/` is a snapshot of a real FM model source
tree; validator tests mutate clones of it instead of editing fixtures.
