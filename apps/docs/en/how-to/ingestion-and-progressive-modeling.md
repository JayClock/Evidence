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

An empty canvas need not wait for a complete story. **Build a minimum bilateral skeleton when the main flow and obligations are clear; discuss unresolved branches in chat when they are not.** The skeleton captures the contracts, roles, records and relationships already established by the material. Missing confirmations and data sources remain visible as gaps.

---

## 1. Four Starting Points & When to Use Each

### 1. Rough scenarios: draft a story in chat

With rough notes, incomplete material, or an unresolved branch (such as “suppliers sometimes send a quote, sometimes ship directly”), the assistant outlines a story in chat, distinguishing known facts from open branches **without changing the canvas**. After you confirm a part of the flow, it can stub the known evidence and leave unresolved branches in chat. You can also explicitly ask for a draft without changes.

### 2. Clear contracts and policies: build a bilateral skeleton on the first turn

Paste an agreement into the dashboard composer or try the **Cloud Procurement Contract** preset, then choose **创建并 AI 起草** (Create and draft with AI). If the main obligations are clear, review these changes on the first turn:

- **Contract and party roles**: `create_contract_context` adds the context, two party roles and a root contract with a signing time field. Link explicit subject matter with `identify_subject_matter`.
- **Known records and links**: `batch_add_evidence_stubs` records known ownership, responsible roles, standard time fields and key data. Link explicit negotiation steps, and pair obligations with their known confirmations. Leave unknown sources for amounts or rates unset.
- **Agreed remedies**: `record_breach_outcome` can create a compensation request and breach edge without a confirmation. For example, keep the request if an agreement names a refund application but does not say what proves repayment. Name requests from explicit obligations; do not invent names for unknown confirmations.

Draft the mainline story from confirmed records in the same turn. Leave unknown business clocks and example values empty. Do not roleify cross-contract evidence or write CEL for unmodeled capabilities such as a business calendar on the first turn. Set aside purely legal or procedural clauses, and do not combine alternative terms with baseline terms. Use `Cmd/Ctrl+Enter` to keep the turn or `Cmd/Ctrl+Backspace` to revert it. If AI is not configured, the dashboard puts the text into the editor without sending it.

### 3. Read a workshop service blueprint

Load or paste a Markdown or CSV table, or use the **Service Blueprint** preset on the dashboard. Read all rows together to identify the two parties’ obligations, map job titles such as “Party A Finance” to the relevant contract role, and link known records and subject matter. For example, an after-sales repair blueprint can show the customer, repair shop, and device, plus two pairs: inspection request and inspection report, and return request and signed receipt. Do not create evidence for supporting systems or invent negotiation steps missing from the blueprint.

### 4. Four Built-In Desktop Starter Templates

When creating a project directly on the start screen, choose from four templates:

- `blank`: Empty `model.json` for greenfield modeling;
- `procurement`: B2B procurement with inquiry/quote, contract, delivery, payment, and invoicing;
- `subscription`: Column subscription with separate payment contract and suspension compensation;
- `service_blueprint`: Minimal Stage-to-FM chain (`Service RFP → Service Agreement → Service Delivery & Acceptance`).

### Decide whether the problem calls for a contract

- **External trade** has a commercial cash flow. Model the two parties and their actual obligations.
- **Internal performance or workflow agreements** usually have no cash flow. Model goal setting and progress checks. The person requesting approval for a goal is the claimant; the person responsible for deciding can reject it. Fixed annual negotiations can sit in `pre_contract`; iterative goal setting can be fulfillment inside a `contract`.
- **Domain-only systems** belong in a `domain` context. Do not invent a contract.
- **Tooling or glue** needs no business model.

A contract has two parties. If a third party such as a payment processor or carrier has a separate obligation, model it in its own bilateral contract first. Then connect their stories through shared subject matter and cross-contract evidence references.

---

## 2. Iterative Clarification on the Canvas

**Work from the gaps in the skeleton.** Select a result and press `/` to trace it upstream: which agreement or record fixes the amount, rate, or quantity? What event starts the deadline? From a request, trace downstream: what proves delivery or compensation? Once the compensation confirmation is known, use `split_evidence_to_pair` in `reuse` mode to close the existing request. Ask at most two business questions per turn, not about upload screens or notifications. Save the story and its narration once the main flow is clear and you have concrete facts for an instance.

Inspecting a selection, asking a question, and rehearsing a hypothesis are read-only. When you give a concrete fact during modeling clarification, the assistant stages the corresponding edit and checks it with `run_sensors`; you do not need to ask it to write. The `flowReadiness` hints from `get_canvas_focus_context` are not a checklist:

1. **Separate Channel Negotiation from Fulfillment**: Link quotes to inquiries (`link_channel_response`) and bind pre-contract roles (`bind_party_role`). Never invent fulfillment obligations or breach remedies for inquiries or proposals.
2. **Pair Claims with Deliveries**: Confirm who claims what from whom and which document proves completion, then use `split_evidence_to_pair` to promote the existing card (preserving its UUID) into a `fulfillment_confirmation` paired with a `fulfillment_request`. Supporting attachments stay `other_evidence`.
3. **Assign Contract Ownership, Roles & Subject Matters**: Group requests, confirmations, and local remedies under one contract with `assign_fulfillment_context`, bind counterparties via `bind_party_role`, and attach `domain` objects via `identify_subject_matter`.
4. **Trace Key Data & Capability Results**: `clarify_key_data_lineage` points to data whose business origin is unresolved. Use `bind_key_data_source` with `fact` for a fact established by the evidence itself or `reference` for an upstream field. Check the binding in the Total Ledger (`Cmd/Ctrl+1`). For complex calculations or external gateways, define operations via `define_role_capability` and bind `capability-output` fields (see [Lock Server-Side Derivation & Capability Outputs](./cel-derivation)).
5. **Direct Edits on Mature Models**: Once an intent is explicit (e.g., renaming a field label or adding a `before_emit` guard rule), instruct AI directly—it applies `update_attribute`, `create_rule`, or `rename_entity` and verifies with `run_sensors` without re-drafting a full story.

---

## 3. Using Model Health (`Cmd/Ctrl+2`) & Naming Advisories Properly

Press `Cmd/Ctrl+2` (or invoke `scan_model_health`) to inspect four non-blocking modeling dimensions:

| Dimension            | What It Probes                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **`fulfillment`**    | Evidence missing from stories, requests lacking breach paths, unhedged compensation chains, missing breach rules           |
| **`boundary`**       | Fulfillment pairs missing a linked subject matter, or unreferenced domain objects                                          |
| **`variation`**      | Direct cross-contract confirmation references (candidates to evaluate for roleification), unbound evidence sockets         |
| **`responsibility`** | Missing fulfillment responsibilities, parties, timestamps, or declared sources for key amounts and rates within a contract |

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

Use the [drafting playground](https://github.com/JayClock/Evidence/tree/main/examples/workflows/ingestion-playground) to try an agreement, a service blueprint, and an ambiguous request, with a checklist for each.

## Next Steps

- See how stories and FM constraints fit together conceptually: [Domain Storytelling & Fulfillment Modeling in Practice](../concepts/domain-storytelling-and-fm)
- Practice the end-to-end tutorial: [Build Your First Model in 15 Minutes](../guide/first-model)
- Replay stories and probe failures: [Stories & What-If Simulation](./story-and-whatif)
