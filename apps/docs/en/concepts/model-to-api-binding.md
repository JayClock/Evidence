---
title: From Ubiquitous Language and Domain Models to RESTful APIs
description: Why Ubiquitous Language, domain models, and APIs drift apart after the first iteration, and how Evidence binds all three through a typed Repository-as-Spec source.
docType: concept
---

# From Ubiquitous Language and Domain Models to RESTful APIs

Teams practicing Domain-Driven Design (DDD) know the familiar arc. In week one, domain experts and architects sketch clean bounded contexts, a shared glossary, and event timelines on a whiteboard. Two weeks into coding, persistence has settled into wide database tables, and HTTP routes look like `POST /orders`, `PATCH /orders/{id}` with an all-purpose `status` field, and `PUT /orders/{id}`. After the first requirement change, the whiteboard snapshot, the wiki glossary, the entity classes, and the API documentation quietly diverge until nobody trusts any of them.

The drift comes from **scattered truth** and **implicit conventions**: the Ubiquitous Language lives in prose, the domain model lives in code and ORM annotations, and the API contract lives in handwritten YAML or controller decorators. Maintained by different people in separate places, they break apart on the first iteration.

Evidence takes a direct route: **write the Ubiquitous Language directly into a checkable domain model, then compile that model deterministically into RESTful APIs and black-box HTTP tests so nobody transcribes the same rules twice.**

## 1. Why the Three Layers Separate After Iteration One

Traditional delivery forces two manual translations between business intent and running endpoints:

1. **Discussion → Model**: Business stakeholders explain a rule—for example, _"Operations records a handover achievement to credit both quarterly and annual KPI targets, and cannot lock the quarter without a review receipt."_ Someone summarizes this in meeting notes or a diagram, then translates it into database tables and classes. Invariants such as immutability and prerequisite receipts end up buried inside service `if` branches.
2. **Model → API**: When exposing HTTP routes, engineers naturally model around tables. Immutable commitments and confirmations collapse into a mutable record updated via `PATCH`, while server-calculated fields leak into request DTOs with only a comment asking clients not to send them.

As long as those two translations depend on manual sync, every requirement change widens the gap. Adding an AI coding assistant on top of drifting prose only scales the inconsistency faster.

## 2. The Deterministic Binding Chain

Keeping Ubiquitous Language, domain models, and RESTful APIs aligned requires structural correspondence rather than naming conventions.

### Step 1: Ubiquitous Language → Fulfillment Model

In `examples/performance-agreement`, the domain vocabulary comes from sales KPI tracking in a CRM:

- A sales manager and a sales representative sign an annual sales performance agreement;
- The representative confirms both quarterly and annual targets;
- A single key account signing receipt references and credits both targets;
- The quarter cannot be locked without the sales manager’s review receipt.

In Evidence, those terms are not wiki definitions. They live under `.evidence/model/` as typed entities and relationships: `Party`, `role.*`, `Contract`, time-window `Request`, point-in-time `Confirmation`, immutable `Evidence`, explicit `references`, and cross-contract `plays_role` links. Rules such as `rule.review-before-lock` live in `.evidence/model/rules/*.json` alongside CEL expressions. To see how stories converge into these primitives, read [Storytelling & FM in Practice](/en/concepts/domain-storytelling-and-fm) and [Fulfillment Modeling & `plays_role`](/en/concepts/fulfillment-101).

### Step 2: Fulfillment Model → RESTful API (HAL-Only Projection)

Once the model is settled, the API is projected rather than hand-crafted, following immutable Create/Read (CR) evidence semantics and state-driven hypermedia:

1. **No generic `PATCH /status`**: Every request, confirmation, or evidence type projects to explicit `POST` (create) and `GET` (read) endpoints. Historical facts stay immutable; exceptions append new compensation or handoff records rather than overwriting history.
2. **Aggregate roots shape URIs**: Public paths name domain aggregate roots (such as `/performance-agreements/{contractId}/confirmations/achievements`) and distinguish singletons from collections by cardinality, avoiding internal table or deployment prefixes in URLs.
3. **HAL `_links` encode valid next actions**: Successful representations always use `application/hal+json`, exposing `_links` (`ev:request-payment`, `ev:request-delivery`, etc.) filtered by state, caller role, and business clock.
4. **Field provenance locks request boundaries**: Attributes marked as CEL `derived`, `service-time`, or `service-id` are stripped from `POST` request schemas (`additionalProperties: false`), marked `readOnly: true` in responses, and compiled into HTTP `422` (`input.forbiddenField`) and `409` (such as missing-review lock rejection) test cases.

For the internal projection pipeline (`buildProjection`, aggregate addressing, and document-local `$ref`s), see [Module 3: OpenAPI 3.1 Projection](/en/architecture/api-projection).

## 3. Separating Inferential Work from Computable Projection

The cleanest boundary across this chain separates **where a model may interpret intent** from **where deterministic code must calculate outcomes**:

| Stage                                                               | Nature              | Why the Split Matters                                                                          | Mechanism                                                     |
| ------------------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **Upstream Clarification**: prose / chat → `.evidence/model/`       | **Inferential**     | Business text carries omissions and ambiguity; LLMs help extract structure for human review    | Desktop typed MCP operators + turn-level `Keep` / `Revert`    |
| **Midstream Checks**: consistency & story timelines                 | **100% Computable** | Scope completeness, missing field provenance, and clock ordering cannot rely on prose judgment | `evidence check` and `evidence story` static & offline checks |
| **Downstream Projection & Gates**: model → OpenAPI 3.1 + HTTP suite | **100% Computable** | Deterministic transformation produces byte-identical outputs for identical models              | `evidence export`, `--verify`, `oasdiff`, and `evidence test` |

AI stays upstream where semantic interpretation helps turn messy business notes into structured stories and models. Once a human confirms the model in `.evidence/model/`, routes, HAL links, stripped inputs, examples, and HTTP assertions are computed deterministically—never improvised by a language model.

## 4. Repository as Spec

In an Evidence project, the model, stories, published contracts, and acceptance suite are versioned together in Git:

- `.evidence/model/` — single source of truth for domain commitments and rules;
- `.evidence/stories/` — human-readable offline story reports;
- `.evidence/delivery/release/` — extension-free OpenAPI 3.1 entry and `topology.json`;
- `.evidence/acceptance/` contains the HTTP acceptance plan, mapped Bruno collection, client acceptance plan, and binding template.
- `.evidence/delivery/implementation/` and `.evidence/delivery/docs/` — capability cards and the offline Scalar reference.

When a business rule changes, the pull request shows the model change, the `evidence diff` contract impact, and the updated acceptance suite together. If someone edits the model and forgets to re-export, `evidence export --verify` catches the mismatch before merge.

## Boundaries and Tradeoffs

This binding assumes your service's external behavior can be expressed as **immutable evidence records and state-driven resource actions**. If you are building a binary streaming gateway, real-time WebRTC signaling, or a collaborative rich-text document editor where users freely mutate arbitrary fields in place, forcing CR evidence semantics adds friction without benefit.

In domains governed by commitments, receipts, ledgers, settlements, and compliance rules—orders, fulfillment, billing, and multi-party agreements—anchoring Ubiquitous Language directly inside the typed model keeps requirements, APIs, and acceptance tests synchronized throughout the lifecycle.

## Further Reading

- [Macro Determinism, Micro Flexibility: The AI-Era Backend Control Plane](/en/concepts/ai-coding-paradigm) — Why this binding acts as the control plane for human-AI collaboration.
- [Storytelling & FM in Practice](/en/concepts/domain-storytelling-and-fm) — How rough business prose converges into a Fulfillment Model.
- [Module 3: OpenAPI 3.1 Projection](/en/architecture/api-projection) — Deep dive into `evidence-api` projection rules and self-contained contract layout.
