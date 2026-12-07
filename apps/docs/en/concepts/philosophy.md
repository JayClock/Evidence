---
title: Why Evidence, Canvas Philosophy & Human Review Gate
description: Why Evidence acts as "The Pencil for Backend Architecture"—generating zero app code while aligning teams via deterministic canvas views and human review gates.
docType: concept
---

# Why Evidence, Canvas Philosophy & Human Review Gate

## Why Build Evidence? Solving Two Collaboration Bottlenecks

Full-stack teams often assume that hiring engineers who know both React and Java—or accelerating code generation with AI—will automatically make delivery smooth. In practice, faster coding still leaves teams stuck on two structural bottlenecks:

1. **Consistent requirement definitions**: Different roles look at different abstractions and struggle to converge on shared business truth;
2. **Independent verification**: Once code is written, teams lack an objective way to verify that the implementation actually matches the requirements.

Take a typical CRM system. Management cares about target setting and progress visibility, so they ask for visual dashboards. Frontline sales reps care about whether their daily work is properly recorded, so they ask for specific form fields. Engineers focus on database tables, schemas, and CRUD endpoints. Everyone is talking, yet talking past one another.

Looked at through a different lens, the core of a CRM is actually a **KPI agreement** between management and sales. Daily client visits and contact logs uploaded by sales reps are **evidence** proving progress toward those targets; quarterly and annual reviews simply **reference** those visit logs and prior quarterly assessments to calculate final outcomes. Around **"Agreement → Evidence → Reference & Calculation"**, leadership, frontline staff, and engineering immediately share one unambiguous anchor.

**Evidence Framework intentionally does not write application code.** Instead, it standardizes the upstream path from agreement analysis to system contracts. Governed by an underlying **Schema core protocol (FM v11 + CEL)**, it structures what core records a system must keep, how records reference one another (for example, how annual review records reference quarterly reviews and contact logs), and how server-side rules calculate values—producing an unambiguous model before a line of service code is written.

## From Pencil to Evidence: Protocol-Driven Closed Loop

Evidence is **"The Pencil for Backend Architecture"** because it brings the protocol-driven closed loop of frontend design-to-code tools (such as **Pencil**) to business logic and backend systems:

| Engineering Loop             | Frontend Design-to-Code (e.g., Pencil)                                            | Evidence Framework (Business & Backend Architecture)                                                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Underlying Core Protocol** | `.pen` UI DSL contract specification                                              | **Core Schema protocol (FM v11)**: formally constrains core evidence, cross-record references, and CEL rules                                                                                                |
| **Canvas & AI Co-Creation**  | Canvas renders the DSL; AI edits the DSL to adjust designs indirectly             | **React Flow** renders a deterministic business overview so humans grasp the flow quickly and co-author or ask questions via conversational AI                                                              |
| **Downstream Contract**      | Generates frontend UI code directly from the DSL                                  | Projects standard, extension-free **OpenAPI 3.1** (ready for frontend/backend typegen and mock data; native generation tracked on the [Roadmap](https://github.com/JayClock/Evidence/blob/main/ROADMAP.md)) |
| **E2E Verification Loop**    | Vision model compares screenshots against designs for iterative pixel-level fixes | Compiles a **black-box HTTP E2E pipeline** (`evidence test`, inspired by declarative HTTP pipelines like Hurl, plus optional Bruno collections) to iteratively verify any backend stack                     |

Does "delivered" mean the driver unloaded at the dock, or that the consignee inspected and signed off? In freight settlement, that distinction changes penalty deductions and invoice totals. Reviewing a request card, its expected confirmation, and its timestamps on a React Flow domain canvas surfaces these ambiguities long before database migrations or controllers are written.

## Grounded in Immutable Evidence & Async Fulfillment

Fulfillment Modeling treats business records as **immutable and non-discardable (CR rather than CRUD)** and models every obligation from request (duration) to confirmation (moment) as **inherently asynchronous**. Missing, late, short, or failed confirmations cannot silently mutate history—they trigger new compensating obligations.

That philosophy shapes the entire workbench:

- Projected **OpenAPI contracts** expose explicit creation and read endpoints instead of generic `PATCH /status` mutators.
- In **Business Flows**, clicking a **What-If breach hypothesis** highlights frozen downstream steps and opens AI continuation for a new compensating branch.

## Why Deterministic Auto-Layout?

Manual diagramming breaks down as soon as a model grows or an AI assistant adds multiple documents in one turn. Evidence builds a **deterministic layout engine** on top of **React Flow**, turning the canvas into a readable business overview rather than a whiteboard you have to arrange by hand:

1. **Visual Layout Encodes Semantics**:
   - Contexts render as grouping containers separating business boundaries (`pre_contract` / `contract`) from domain boundaries (`domain`);
   - Each fulfillment request (duration) shares a row with its exclusive confirmations (moment) and supporting evidence, while shared outcomes align naturally to the right;
   - Cross-context links render as dashed lines, and only `plays_role` relationships carry arrows so structural role bindings never look like temporal transitions.
2. **Human Effort Focuses on High-Leverage Decisions**:
   - Humans never waste time nudging box coordinates; manual intervention is focused on toggling the **Engineering Lens (`Shift+D`)** to inspect evolution stability tiers (core skeleton / domain policy / volatile edge), locate unisolated cross-contract links, and cycle cardinalities, auditing field provenance, and keeping or reverting AI turns.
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

**Why a Deterministic Harness Instead of Prompt Rules Alone?** Prompt-only warnings such as "do not corrupt JSON" or "remember to validate after edits" still drift over long conversations or untrusted material. Evidence moves those guarantees into code: Pi sessions disable built-in shell/filesystem tools (`noTools: 'builtin'`) and workspace skill/context discovery (`noSkills` / `noContextFiles`), funnel every write through `.strict()` Zod-validated operators, verify changes with in-process native sensors, and feed human Keep/Revert and overwrite signals back into offline Promptfoo regression and ablation suites—see [Agent Harness & Self-Evolution Loop](/en/architecture/agent-harness).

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
