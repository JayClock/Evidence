# Deterministic Canvas & Human Review Gate

Does "delivered" mean the driver unloaded at the dock, or that the consignee inspected and signed off? In freight settlement, that distinction changes penalty deductions and invoice totals. Reviewing a request card, its expected confirmation, and its timestamps on a domain canvas surfaces these ambiguities long before database migrations or controllers are written.

## Grounded in Immutable Evidence & Async Fulfillment

Fulfillment Modeling treats business records as **immutable and non-discardable (CR rather than CRUD)** and models every obligation from request (duration) to confirmation (moment) as **inherently asynchronous**. Missing, late, short, or failed confirmations cannot silently mutate history—they trigger new compensating obligations.

That philosophy shapes the entire workbench:

- Projected **OpenAPI contracts** expose explicit creation and read endpoints instead of generic `PATCH /status` mutators.
- In **Business Flows**, clicking a **What-If breach hypothesis** highlights frozen downstream steps and opens AI continuation for a new compensating branch.

## Why Deterministic Auto-Layout?

Manual diagramming breaks down as soon as a model grows or an AI assistant adds multiple documents in one turn. Evidence uses a **deterministic layout engine**:

1. **Visual Layout Encodes Semantics**:
   - Contexts render as grouping containers separating business boundaries (`pre_contract` / `contract`) from domain boundaries (`domain`);
   - Each fulfillment request (duration) shares a row with its exclusive confirmations (moment) and supporting evidence, while shared outcomes align naturally to the right;
   - Cross-context links render as dashed lines, and only `plays_role` relationships carry arrows so structural role bindings never look like temporal transitions.
2. **Human Effort Focuses on High-Leverage Decisions**:
   - Humans never waste time nudging box coordinates; manual intervention is focused on assigning responsible roles, toggling the **Engineering Lens (`Shift+D`)** to inspect evolution stability tiers (core skeleton / domain policy / volatile edge), locate unisolated cross-contract links, and cycle cardinalities, auditing field provenance, and keeping or reverting AI turns.
   - Inside the **Delivery Center (`Alt+D`)**, reviewers can audit either the API candidate checklist or step-by-step **Flow Review**, aligning every domain story step directly with its projected OpenAPI route and positive/negative examples.

## Spatial Selection & Turn-Level Atomic Review

Making AI-assisted modeling reliable requires both unambiguous context and reversible edits:

- **Selection-Scoped Questions (Spatial Pointer)**: Select one or more cards or a relationship edge and press `/` to ask AI. The runtime gathers the selected entities, context neighborhood, and any active What-If hypothesis (`get_canvas_focus_context`) so the assistant never drifts off-topic.
- **Typed Model Operators**: AI never edits `.evidence/model/*.json` files as raw text. Every write goes through typed domain operators (such as `split_evidence_to_pair`, `bind_party_role`, `roleify_and_invert_dependency`) or schema-guarded RFC 6902 `apply_model_patch` transactions.
- **Atomic Keep / Revert Gate**:
  - Each AI turn commits an atomic `PatchTransaction` in the Electron main process;
  - While a turn is pending review, manual edits pause so human and AI state never interleave;
  - Pressing `Cmd/Ctrl+Enter` **keeps** the turn as a single undoable entry (`Cmd/Ctrl+Z`) and flushes it to disk;
  - Pressing `Cmd/Ctrl+Backspace` **reverts** the entire turn cleanly to the pre-turn snapshot.

## Why Executable API Contracts Instead of Natural-Language Specs?

A common AI coding pattern feeds long Markdown specs to an agent and asks it to generate both the service and its tests. That workflow breaks down in four structural ways:

| Dimension                 | Natural-Language Spec Design                                                                            | API Design as Coding Acceptance Criteria                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Precision**             | Prose leaves room for interpretation around deadlines, idempotency, and validation rules.               | **OpenAPI 3.1 + JSON Schema**: URIs, hypermedia links, `additionalProperties: false`, and `readOnly` fields are machine-checked.                |
| **Security & Derivation** | Telling an agent in prose "never trust client totals" still leaves writable inputs exposed.             | **Stripped inputs + negative steps**: derived fields never appear in request schemas, and `422` / `409` adversarial steps fail unless rejected. |
| **Test Independence**     | When the coding agent writes both code and tests from prose, tests validate implementation assumptions. | **External black-box exam**: `evidence-acceptance.json` is projected from the model before coding starts—implementers cannot edit the exam.     |
| **Freedom & Evolution**   | Specs bloat with internal DB/framework instructions and drift as requirements evolve.                   | **Locks What, Frees How**: any stack or internal design works as long as `export --verify`, `oasdiff`, and `dod` gates pass.                    |

In Evidence, **natural language stays upstream as modeling input**. After human review on the canvas, the artifact handed to implementation is an executable API contract paired with a black-box HTTP acceptance suite.

## Keeping Models Independent of Implementation

Evidence separates what the business guarantees from how the service is coded:

- **Stack-Agnostic Deliverables**: Exported OpenAPI 3.1 contracts and HTTP acceptance suites make no assumptions about your ORM, database, or language runtime — any coding agent or team can implement the backend cleanly.
- **Controlled Contract Evolution**: Pinned native `oasdiff` checks catch breaking API changes before merge.
- **Git-Auditable Truth**: Models, CEL rules, stories, and deliverables live as structured JSON/Markdown files in Git, ready for standard PR review.
