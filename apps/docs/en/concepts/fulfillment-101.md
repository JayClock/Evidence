---
title: Fulfillment Modeling & Cross-Contract plays_role
description: 'Core Fulfillment Modeling principles: separating business vs. domain logic, moment vs. interval evidence, duty segregation, and plays_role bindings.'
docType: concept
---

# Fulfillment Modeling & Cross-Contract `plays_role`

<script setup>
import { withBase } from 'vitepress'
</script>

When an API caller updates an order's `status` column to `PAID`, why should a warehouse ship goods? When a product adds a new payment channel or links two independent agreements, how do teams keep core business rules decoupled from external systems while preserving end-to-end accountability?

**Fulfillment Modeling (FM)** starts from **verifiable obligations and immutable business evidence** rather than mutable database state flags—isolating domain calculations, framing contracts explicitly, and using roles to encapsulate business variation points.

---

## 1. Separate Business Logic from Domain Logic

Treating "the domain" as one catch-all bucket mixes commercial obligations with technical algorithms and third-party integrations. Fulfillment Modeling separates **Business Logic** from **Domain Logic** on purpose:

| Dimension                       | Business Logic                                                                                    | Domain Logic                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Origin & Nature**             | Driven by how an organization operates and settles value: **domain-neutral, operation-specific**. | Driven by intrinsic problem-domain rules: **operation-neutral, domain-specific**.                        |
| **Primary Focus**               | Revenue streams, cost structures, compliance, contracts, and performance commitments.             | Algorithms, scheduling, pricing engines, inventory optimization, or risk scoring that produce decisions. |
| **Change Drivers & Elasticity** | Shifts with business models, signing channels, counterparties, or SLA terms.                      | Evolves with technical/domain sophistication; acts as a **variation point** behind business contracts.   |
| **Representation in Evidence**  | **`pre_contract`** (negotiation) and **`contract`** contexts.                                     | **`domain`** contexts and boundary roles isolating internal/external capabilities.                       |

A **business system** uses business logic to run operations and leverages domain logic to create value. Keeping them distinct prevents domain data structures from dictating contractual boundaries and preserves clean scaling/elasticity boundaries.

A Domain Context sits outside the business clock and owns resource writes, state changes and permissions. Evidence projects internal read-only contracts for these resources. A channel entry with one mandatory `1..1` Domain participant reference can nest under its detail URI; a multi-subject entry stays top-level. A channel can also consume domain capabilities through `role.domain`.

---

## 2. Evidence Thinking & Immutability (CR, Not CRUD)

Operational chatter and decision-making processes are forgotten once a transaction ends; what remains for audits, reconciliation, and legal accountability is **business evidence**.

Two axioms follow directly:

1. **A business workflow is a trail of traceable evidence**: Every valid progression must be justified by prior receipts and explicit confirmations—never by overwriting a status flag.
2. **Business evidence is immutable and non-discardable**: Just as accounting corrections require issuing an offsetting entry and a corrected voucher rather than erasing a posted ledger entry, **business evidence supports Create and Read (CR) only—never in-place Update or Delete (UD)**.

::: warning Why Business APIs Expose CR Instead of CRUD
In Evidence's projected OpenAPI 3.1 contracts, every signing, request, and confirmation exposes explicit creation and read endpoints. Mistakes or breaches produce new offsetting or compensating evidence rather than mutating historical records.
:::

---

## 3. Contract Perspective & the 5-Stage Lifecycle

Real commercial activity operates within contractual boundaries. Every contract (including binding agreements and internal performance commitments) consists of three elements:

- **Parties**: The bound counterparties (multi-party agreements decompose legally into bilateral obligations and are modeled as distinct bilateral contract contexts).
- **Clauses**: Terms specifying obligations and key data (money, deadlines, counts, goods, quality criteria, locations) backed by verifiable evidence.
- **Breach Remedies**: Fallback obligations triggered when a party fails to deliver on time, quantity, or quality—chaining into compensation requests up to terminal legal remedies (litigation, arbitration, or contract termination).

Around the moment a contract is signed, an end-to-end business journey unfolds across **five stages**:

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/fulfillment-en.svg')" alt="Fulfillment Modeling 5-Stage Lifecycle and Context Boundaries" />
  <div class="ev-diagram-caption">RFP (duration) → Proposal (duration) → Contract (moment) → Request (duration) → Confirmation (moment), separated from domain boundaries</div>
</div>

### Why Durations vs. Moments Matter

| Stage                           | DSL `kind`                 | Temporal Nature                            | Semantics                                                                                                         |
| ------------------------------- | -------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| **1. RFP**                      | `rfp`                      | **Duration** (`started_at` ~ `expired_at`) | Inquiry or solicitation window inside a `pre_contract` negotiation context.                                       |
| **2. Proposal**                 | `proposal`                 | **Duration** (`started_at` ~ `expired_at`) | Formal offer responding to an RFP (`1:N` rounds supported); still non-binding prior to signing.                   |
| **3. Contract**                 | `contract`                 | **Moment** (`signed_at`)                   | Binding agreement locking clauses and roles; separates pre-contract scaling/elasticity from contract fulfillment. |
| **4. Fulfillment Request**      | `fulfillment_request`      | **Duration** (`started_at` ~ `expired_at`) | Specific obligation claim (`fulfillmentAction`) opening an asynchronous waiting window.                           |
| **5. Fulfillment Confirmation** | `fulfillment_confirmation` | **Moment** (`confirmed_at`)                | Concrete receipt recording settled amounts/quantities/timestamps and closing the request.                         |

- **Fulfillment is inherently asynchronous**: Every request (a time window) expects one or more confirmations (moments). Until a confirmation arrives within the deadline, the obligation remains pending; missing, late, short, or failed confirmations constitute breaches that trigger compensating obligations rather than silent state edits.
- **Only moment evidence can play evidence roles**: Duration-based documents represent open windows, not settled facts. Only **moment** receipts (`fulfillment_confirmation`, etc.) may bind to cross-contract `role.evidence` slots via `plays_role`.

---

## 4. Three Element Categories & Five Role Kinds

Across the canvas legend and [entity.schema.json](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/entity.schema.json), models compose three element categories:

1. **Evidence (Rose)**: Immutable business records (`rfp`, `proposal`, `contract`, `fulfillment_request`, `fulfillment_confirmation`, plus supporting `other_evidence` with `created_at`).
2. **Participant (Green)**: Contract-independent entities, including concrete parties (`party`) and subject matters (`thing`).
3. **Role (Yellow)**: Abstractions encapsulating actors and variation points using five specialized kinds:

| Role `kind`   | Semantics & Purpose                                                                                                                    | Typical Examples                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `party`       | **Party Role**: Personified contractual counterparty inside a context (`responsibleRoleRef` points here).                              | Inquirer, Supplier, Buyer, Member, Renewing Subscriber. |
| `domain`      | **Domain Role**: Isolates internal engines (pricing, inventory, scoring) behind a clean boundary.                                      | Pricing Calculator, Warehouse Accounting Service.       |
| `third_party` | **Third-Party System Role**: Represents external service providers or callback actors (`callbackRoleRefs`).                            | Tax Invoicing System, Payment Channel.                  |
| `context`     | **Context Role**: Placeholder for an external/unexpanded contract context (`expand_context_role`).                                     | Payment Context, Fulfillment Warehouse Context.         |
| `evidence`    | **Evidence Role**: Declares an expected confirmation slot inside a contract so external moment proofs can fulfill it via `plays_role`. | `Recharge Confirmation`, `Payment Proof`.               |

> [!TIP] Capability Contracts vs. `role.evidence` Roleification
> When a contract only needs computed outputs or external gateway calls (such as entitlement windows, trace IDs, or channel fees), define operations on `role.domain` / `role.third_party` (`define_role_capability`) and bind `capability-output` sources. Reserve `role.evidence` + `plays_role` for cases where a core contract must accept moment confirmations from **multiple interchangeable supporting contracts** ([see Integrated Practice](./domain-storytelling-and-fm)).

---

## 5. Three Cross-Contract Patterns & Unified `plays_role` Projection

Depending on whether you need to isolate variation points, two contract contexts collaborate in one of three standard ways:

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/cross-contract-en.svg')" alt="Three Cross-Contract Collaboration Patterns" />
  <div class="ev-diagram-caption">Direct moment-evidence references, shared participant bridges, and dependency-inverting plays_role</div>
</div>

### Pattern 1: Direct Moment-Evidence Reference

When two contracts share a stable link with no need for polymorphic substitution, a downstream contract references an upstream moment confirmation directly (e.g., in `examples/freight-dispatch`, freight settlement directly references unloading and sign-off confirmations to compute deductions).

### Pattern 2: Shared Participant Bridge

Multiple contracts anchor around the same `Thing` (subject matter) or `Party` within a shared domain boundary. In `examples/video-vip-membership`, both the membership agreement and the auto-renewal agreement reference `thing.membership-plan`, while one subscriber party plays both `个人会员` and `续费订户` via `Party --plays_role--> role.party`.

### Pattern 3: Evidence Role-Playing (`plays_role`) for Dependency Inversion

Core business agreements (subscriptions, orders) often depend on supporting payment or fulfillment agreements. Hardcoding dependencies from the core agreement to every new payment provider couples core logic to supporting infrastructure.

Instead, invert the dependency: declare a `role.evidence` slot inside the core contract and let upstream moment confirmations fulfill it via `Evidence --plays_role--> role.evidence`.

### Storytelling & Canvas Boundaries for `plays_role`

Both `Party → role.party` and `Evidence → role.evidence` are **structural bindings**, never standalone business actions:

- **No fabricated steps**: Story steps always name the concrete document in `workObjectRef` (e.g., `自动代扣确认`), never a separate step for role assignment.
- **Full party projection on every step**: Both initiator and recipient surface their contextual role alongside their underlying party (e.g., `个人会员（订阅用户） → 会员服务商（视频服务商）`), highlighting both `party_link` edges on the canvas.
- **Causal expectation & multi-period closure**: In `examples/video-vip-membership`, step 5 (`充值申请`) expects `充值确认` (fulfilled by `自动代扣确认`) with its exact deadline; steps 7 and 12 annotate `扮演：充值确认` and link back via `viaRole` to close first-period and renewal requests independently—highlighting each period's exact `roleify_link` edge without cross-cycle bleed.

---

## 6. Three Practical Paths to Model from Scratch

In day-to-day practice, Domain Storytelling and Fulfillment Modeling work as a single iterative loop rather than separate sequential phases ([see Integrated Practice](./domain-storytelling-and-fm)):

### Path A: Progressive Modeling in Chat and on the Canvas

1. **Choose a starting point**: Work through vague scenarios, incomplete information, or open branches with a read-only story draft.
2. **Build the skeleton before saving a story**: For a clear agreement or blueprint, stage the known contracts, roles, subject matter, evidence, fulfillment pairs and remedies for the modeler to keep or revert. Leave unknown result records and rules for clarification. Save a story once you have facts for a specific instance.
3. **Clarify Incrementally on the Canvas**: Use `/` on specific cards to link proposals (`link_channel_response`), pair requests and confirmations (`split_evidence_to_pair`), assign contract contexts and party roles, attach subject matters, and follow non-blocking hints from `scan_model_health` (`Cmd/Ctrl+2`).
4. **Close the Loop with Playback & What-If**: Replay stories, probe failure branches to uncover breach pairs and CEL rules, then review projected routes flow by flow in the Delivery Center ([walkthrough: Draft from Text, Blueprints & Progressive Modeling](../how-to/ingestion-and-progressive-modeling)).

### Path B: Contract-Driven 7-Step Deductive Method (When Clear Written Contracts Exist)

1. **Identify contracts and pre-contract channels**: Read the agreement directly and set aside legal and procedural boilerplate and partition `pre_contract` channels from bilateral `contract` contexts.
2. **Extract primary fulfillment pairs**: Break contractual obligations into asynchronous `fulfillment_request` (duration) and `fulfillment_confirmation` (moment) pairs.
3. **Chain breach remedies**: Ask what happens when each request is overdue, late, short, failed, or missing proof; model confirmed `breach_compensation` branches and leave the confirmation missing when it is not known. Clarify what closes each remedy or leads to terminal escalation.
4. **Trace evidence & lock key-data provenance**: Connect supporting documents. Use `fact` for facts established by the evidence itself, `reference` for upstream fields, and `capability-output` for boundary operations. Define calculations and completion criteria with CEL `derivation` and `completion` rules.
5. **Extract participants & domain boundaries**: Move shared `Party` and `Thing` entities into `domain` contexts.
6. **Introduce roles to isolate variation points**: Bind all five `Role` kinds, using `role.evidence` + `plays_role` to invert cross-contract dependencies where providers may vary.
7. **Continuously verify with stories & HTTP gates**: Author `stories/*.json` covering `fixtures`, positive/negative probes, and breach branches, then run `check`, `story`, and black-box HTTP `test`.

### Path C: Inductive Fallback (When No Written Contract Exists Yet)

When neither clear stories nor written contracts exist initially, consult domain/legal stakeholders or draft the agreement terms first. If starting strictly from existing forms or event logs, ask three questions about every document:

1. **Is this a business evidence artifact that must be retained and audited?** (Filter out transient logs.)
2. **Which counterparties' rights and obligations does this document prove?** (Reconstruct the `request` and `confirmation` pair.)
3. **If a party defaults, which contract governs accountability?** (Anchor the pair to its governing `contract` context.)

---

## Next: See Every Pattern Running

- [5-Minute Quickstart](../guide/quickstart): Walk through `pre_contract` → `contract`, locked CEL totals, and HTTP `422` rejection in `commodity-rfp`.
- [Examples and Workflows](../guide/examples): Compare `column-subscription` (`plays_role`), `video-vip-membership` (shared `Thing`, dual `plays_role`, multi-period closure), and `freight-dispatch` (cross-contract direct references and deduction branching).
