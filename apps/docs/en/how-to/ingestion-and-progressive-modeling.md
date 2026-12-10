---
title: Draft from Text, Blueprints & Progressive Modeling
description: Start modeling from ambiguous conversations, contracts, service blueprints, or starter templates.
docType: how-to
nxProjects:
  - evidence-agent
  - desktop
nxTargets:
  - evidence-agent:test
  - desktop:test
covers:
  - libs/evidence-agent/src/prompts/workflow.ts
  - apps/desktop/src/renderer/components/dashboard/DashboardAiComposer.tsx
---

# Draft from Text, Blueprints & Progressive Modeling

Real-world requirements rarely arrive as tidy contract clauses. Evidence supports starting from **ambiguous conversations, raw contracts, service blueprint tables, or starter templates**, following a consistent rhythm: **align facts through a domain story first, then formalize progressively on the canvas**. Confirmed evidence stubs can be saved while details are still open.

---

## 1. Four Starting Points & When to Use Each

### 1. Ambiguous Ideas or Greenfield Discovery: Story-First Co-Creation

When you only have rough notes (e.g., _"suppliers sometimes send a quote, sometimes ship directly"_) or paste or load a file in the dashboard composer and choose **创建并 AI 起草** (Create and draft with AI):

1. The assistant first responds with a **step-by-step domain story**, tagging each step as **Source Fact (`原文事实`)** or **Pending Completion (`待确认补全`)** and listing decision branches—**calling zero write operators until you confirm**.
2. Once confirmed, it uses `batch_add_evidence_stubs` to lay down named evidence stubs across `rfp` → `proposal` → `contract` → `fulfillment`, and records the story with `create_story`.
3. Contexts, roles, timestamps, and attributes may remain open at this stage so brainstorming never turns into premature form-filling.

### 2. Read contracts and policies directly

Paste the agreement into the dashboard composer, or try the **Cloud Procurement Contract** preset. Ask the agent to set aside purely legal or procedural clauses such as jurisdiction, dispute resolution, force majeure, confidentiality, and notice delivery. Identify who owes what to whom as candidate evidence. Keep rates, discounts, tiers, limits, validity periods, and eligibility criteria as candidates for domain rules. If one sentence contains both a fulfillment action and a formula, keep both. Do not combine alternative clauses or guess missing values.

### 3. Read a workshop service blueprint

Load or paste a Markdown or CSV table, or use the **Service Blueprint** preset on the dashboard. Read all rows together: use the agreement row to distinguish pre-contract negotiation from the main contract. Map job titles such as “Party A Finance” to the corresponding contract party role. Keep supporting systems out of the evidence list until a real collaboration or variation point has been confirmed. If the table starts with an agreement, do not invent an earlier negotiation.

### 4. Four Built-In Desktop Starter Templates

When creating a project directly on the start screen, choose from four templates:

- `blank`: Empty `model.json` for greenfield modeling;
- `procurement`: B2B procurement with inquiry/quote, contract, delivery, payment, and invoicing;
- `subscription`: Column subscription with separate payment contract and suspension compensation;
- `service_blueprint`: Minimal Stage-to-FM chain (`Service RFP → Service Agreement → Service Delivery & Acceptance`).

---

## 2. Iterative Clarification on the Canvas

Select any card or edge on the canvas and press `/` for selection-scoped clarification. `get_canvas_focus_context` returns `flowReadiness` hints to guide one concrete question at a time without forcing a rigid checklist:

1. **Separate Channel Negotiation from Fulfillment**: Link quotes to inquiries (`link_channel_response`) and bind pre-contract roles (`bind_party_role`). Never invent fulfillment obligations or breach remedies for inquiries or proposals.
2. **Pair Claims with Deliveries**: Confirm who claims what from whom and which document proves completion, then use `split_evidence_to_pair` to promote the existing card (preserving its UUID) into a `fulfillment_confirmation` paired with a `fulfillment_request`. Supporting attachments stay `other_evidence`.
3. **Assign Contract Ownership, Roles & Subject Matters**: Group requests, confirmations, and local remedies under one contract with `assign_fulfillment_context`, bind counterparties via `bind_party_role`, and attach `domain` objects via `identify_subject_matter`.
4. **Lock Key-Data Sources & Capability Boundaries**: Use `bind_key_data_source` in the Total Ledger (`Cmd/Ctrl+1`); for complex calculations or external gateways, define operations via `define_role_capability` and bind `capability-output` fields (see [Lock Server-Side Derivation & Capability Outputs](./cel-derivation)).
5. **Direct Edits on Mature Models**: Once an intent is explicit (e.g., renaming a field label or adding a `before_emit` guard rule), instruct AI directly—it applies `update_attribute`, `create_rule`, or `rename_entity` and verifies with `run_sensors` without re-drafting a full story.

---

## 3. Using Model Health (`Cmd/Ctrl+2`) & Naming Advisories Properly

Press `Cmd/Ctrl+2` (or invoke `scan_model_health`) to inspect four non-blocking modeling dimensions:

| Dimension            | What It Probes                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **`fulfillment`**    | Evidence missing from stories, requests lacking breach paths, unhedged compensation chains, missing breach rules   |
| **`boundary`**       | Fulfillment pairs missing a linked subject matter, or unreferenced domain objects                                  |
| **`variation`**      | Direct cross-contract confirmation references (candidates to evaluate for roleification), unbound evidence sockets |
| **`responsibility`** | Missing `responsibleRoleRef`, unbound party roles, or incomplete start/deadline/occurrence timestamps              |

Static checks also surface non-blocking advisories for readability:

- **Actor-like `role.domain` Naming**: Name domain roles as capability actors (e.g., `价格计算器` / Pricing Calculator) rather than implementation terms (`定价算法` / Pricing Algorithm);
- **Contract Context Connectivity**: Flags isolated contract contexts when two or more contracts share no links or subject matters, prompting you to check for missing collaboration or split workspaces.

::: warning Health Probes Are Clues, Not Mandatory Zero-Score Targets
`scan_model_health` findings are **advisory prompts for human discussion**. They never block saving or API stage gates:

- Standalone domain records do not need artificial edges;
- Unagreed remedies should never be fabricated;
- Stable cross-contract references without polymorphism can remain direct links (as in `examples/freight-dispatch`).
  :::

---

Use the [ingestion playground](https://github.com/JayClock/Evidence/tree/main/examples/workflows/ingestion-playground) to try public contract clauses, a repair service blueprint, and an ambiguous request, with a checklist for each.

## Next Steps

- See how stories and FM constraints fit together conceptually: [Domain Storytelling & Fulfillment Modeling in Practice](../concepts/domain-storytelling-and-fm)
- Practice the end-to-end tutorial: [Build Your First Model in 15 Minutes](../guide/first-model)
- Replay stories and probe failures: [Stories & What-If Simulation](./story-and-whatif)
