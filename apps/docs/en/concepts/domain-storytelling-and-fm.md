---
title: Domain Storytelling & Fulfillment Modeling in Practice
description: How Evidence fuses Domain Storytelling for alignment and timeline replay with Fulfillment Modeling for formal boundaries and verifiable contracts.
docType: concept
---

# Domain Storytelling & Fulfillment Modeling in Practice

Teams often get stuck at one of two extremes: jumping straight into entity/attribute tables modeled after database schemas (which business experts struggle to verify), or sketching informal **Domain Stories** that leave asynchronous deadlines, breach remedies, and server-side calculations underspecified for backend implementers.

Evidence fuses **Domain Storytelling** and **Fulfillment Modeling (FM)** into a single **dual-wheel co-creation loop**: stories drive discovery, shared language, and timeline verification, while FM supplies formal boundaries, immutable evidence semantics, and executable contracts.

---

## 1. Why Combine Both Methods?

| Dimension               | Domain Storytelling Alone                                        | Fulfillment Modeling Alone (Abstract Upfront)                               | Integrated Practice (Stories + Progressive FM)                                                                                               |
| ----------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cold-Start Friction** | Stakeholders naturally explain who sends what to whom.           | Asking for contexts, roles, and fields immediately feels like form-filling. | Discuss unresolved branches in chat; for a clear agreement or blueprint, build a minimum bilateral skeleton for review on the first turn.    |
| **Async & Breaches**    | Linear flows easily overlook deadlines and remedies.             | Separates `request` (duration) from `confirmation` (moment).                | Replay any request step to launch **What-If breach probes**, turning failure stories into compensation pairs.                                |
| **Boundary Discipline** | Business actions, pricing logic, and external APIs mix together. | Separates `pre_contract` / `contract` / `domain` and five role kinds.       | Stories record cross-role **business evidence** only; algorithms & external gateways live behind `role.domain` / `third_party` capabilities. |
| **Delivery Alignment**  | Stops at workshop diagrams requiring manual PRDs.                | Immutable CR resources map cleanly to OpenAPI endpoints.                    | Story steps drive **Flow Review** in the Delivery Center and compile directly into black-box HTTP acceptance suites.                         |

---

## 2. The End-to-End Dual-Wheel Loop

```text
  1. Bilateral Skeleton ──▶ 2. Canvas Clarification ──▶ 3. Playback & What-If ──▶ 4. Story-Driven HTTP Verification
     (Chat if unclear)        (Trace data and close gaps)  (Narration + forks)       (Flow review + 422/409 suite)
               ▲                                                              │
               └────────────── Surface missing proofs / remedies / rules ─────┘
```

1. **Storming**: For incomplete or ambiguous scenarios, outline the story and open branches in chat without changing the canvas. When an agreement or blueprint makes the obligations clear, build the contract context, two party roles, explicit subject matter, known records and fulfillment pairs in the first turn. If terms name a compensation request without saying what confirms it, link the request and leave the confirmation missing. In the same turn, draft the mainline story from the records already on the canvas. Leave unknown business clocks and example values empty; do not invent outcome records or guess complex CEL. Use `Cmd/Ctrl+Enter` to keep the turn or `Cmd/Ctrl+Backspace` to revert it.
2. **Progressive Clarification**: Select a result and press `/` to trace key fields, deadline start events and obligations upstream. From a request, ask what proves delivery or closes compensation. The assistant stages confirmed facts without another request to write. Use the dashed gaps on the receipt to add confirmed clocks, dependencies, and example values to the draft. Model health (`scan_model_health`) offers clues rather than gates.
3. **Playback & What-If**: Review the timeline and `narration`. Hypothetical rehearsal is read-only. For a reconciliation, price adjustment, or settlement dispute, trace the existing evidence and timestamps to see what each side can substantiate and which earlier record or rule is missing. Once the applicable breach condition and response are confirmed, stage the branch (`fork_story` / `record_breach_outcome`) and verify what closes delivery, compensation, or escalation.
4. **Story-Driven Delivery & Acceptance**: Compilation starts at step 1 and stops at the first gap. Later steps remain playable but do not appear in OpenAPI examples or Bruno cases until the gap is resolved. Review the generated artifacts in the Delivery Center (`Alt+D`), then run `evidence test` against your service.

The acceptance frontier distinguishes model specification gaps from missing rehearsal data. Clarify roles, confirmations, standard time attributes, field sources, and causality with the business owner first. When only rehearsal data is missing, choose **Draft rehearsal data** to have AI propose timestamps and required example values for the consecutive steps whose specifications are ready. Keep or discard the draft in the round review. These samples are for exercising rules and acceptance tests; they do not change the specification or represent actual transactions.

When a non-empty canvas has no story, it plays a read-only structural walkthrough. Toggle between the receipt and object properties or explore which downstream records a missing confirmation would block. Structural What-If does not evaluate clocks or CEL rules and does not write model data.

---

## 3. Domain Storytelling Rules Inside FM

To keep stories readable for domain experts while compiling cleanly into black-box HTTP tests, [story.schema.json](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/schemas/story.schema.json) and the modeling instructions enforce five conventions:

### 1. Start at the First Cross-Role Evidence — Keep Setup in `fixtures`

- Every story begins at the **first cross-role business document** (`rfp`, standalone `proposal`, or `contract`).
- Declare existing domain resources in `fixtures`. `pathParameters` can bind their IDs from the seed values. Steps begin with cross-role evidence such as an RFP, a standalone proposal or a contract.

### 2. One Step = Role + Pure Verb + Concrete Evidence

- **Actors (`actorRef` / `targetActorRef`)**: Point to contextual roles; when participants play roles via `plays_role`, the projector renders `Role (Party)` automatically.
- **Activity (`activity`)**: Keep to a concise verb (e.g., issue, sign, submit, confirm) without repeating actor or document names.
- **Work Object (`workObjectRef`)**: Reference a concrete business document or a local `role.evidence` slot that receives a provider’s confirmation.
- **Clock & Causality (`asOf` / `basedOn`)**: Drafts can omit `asOf` and `values`. Acceptance requires a timezone-aware business clock and resolvable causal prerequisites (`basedOn`, using `storyId#stepId` across branches). Never confuse temporal adjacency with causality.

### 3. Inline Projection for `plays_role`

Both `Party → role.party` and `Evidence → role.evidence` are **structural bindings**, never standalone activities. Evidence roleification applies to point-in-time records such as confirmations, not `fulfillment_request`:

- A confirmation fulfilling a foreign slot (such as `自动代扣确认` in `examples/video-vip-membership`) carries an inline role badge (`扮演：充值确认`) on its document card;
- Causal references in `basedOn` and step `values` close each cycle's request independently, lighting up the exact `party_link` and `roleify_link` edges on the canvas.

### 4. Three kinds of short stories and Journey composition

Each `stories/*.json` file anchors its local steps to one context with `primaryContextRef`.

| Short story      | Anchor                                                                    | Scope                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pre-contract     | `primary` in a `pre_contract` context                                     | Keep rounds of negotiation for the same proposed contract together. Record responses with `link_channel_response`.                                                 |
| Normal flow      | `primary` in a `contract` context                                         | Cover one fulfillment sequence, an independently triggered phase, or a supporting agreement that consumes `inputs`.                                                |
| Exceptional flow | `breach_branch` with `forkedFrom`, or `primary` under a separate contract | Continue from a fulfillment request's trigger through compensation or escalation. A separate recovery story uses `prerequisites` to reference the breach evidence. |

Start with one core contract and its normal flow. Add a pre-contract story when a signing gate becomes explicit, and introduce a support contract when a separate provider and its evidence are known. After one fulfillment sequence closes, give the next phase its own story when it has new external prerequisites, a different cadence, or independent acceptance. Keep the fulfillment window of an open request and revisions or resubmissions toward the same objective together.

For a fixed earlier phase or a single signing channel, declare `prerequisites` on the story and cite completed evidence with `storyId#stepId` or `alias#stepId`. For in-flight delegation, place a local `role.evidence` slot in the caller and declare the required `inputs` on the provider. A fragment with unbound slots or inputs needs assembly before it can run in acceptance.

Create an explicit journey in `journeys/*.json` to switch channels, delegate work, demonstrate a cross-contract sequence or rehearse multiple instances. Set `rootStoryId`, select channels and rehearsal parameters in `prerequisiteBindings`, and bind reachable slots in `roleBindings`. The `story.md` report groups short stories by context. Only explicit journeys appear in `journeys.md`. A journey containing a breach branch anywhere in its expansion appears under exceptions and remedies, even when it starts from a regular settlement story in a different contract.

Build outward from the core contract. For business review, open with the Journey's act overview and follow its handoff receipts into each short story. Individual stories collapse earlier facts. Bruno executes the dependency order and binds evidence IDs returned by the backend.

Acceptance derives HTTP rejections. To verify a CEL eligibility, amount, or other decision boundary, add `counterexamples` to the relevant rule.

### 5. Business-Language `narration` Discipline

Every new or edited step should carry two or three sentences of `narration` in business language. Describe who did what, when, for whom, and which documents, amounts, quantities, or deadlines mattered. Use only the step's facts, its direct `basedOn` predecessors, and the business relationships directly attached to its document. Do not turn chronological order into causation or include UUIDs, field names, JSON, hashes, or rule IDs.

Describe relevant supporting documents and services in the narration. For reusable prerequisite stories, use neutral language that applies to every instance. For example, say that the supplier relied on a dispatch note issued by the warehouse service. Leave internal domain roles (`role.domain`) out of the prose and report only their business results, such as the quoted unit price.

During playback, the canvas highlights the supporting nodes, internal domain roles, and their existing links for the current step. These secondary highlights clear when playback moves on and do not add route numbers.

---

## 4. Decision Matrix for Variation Points & Computations

When a story reaches pricing formulas, external gateways, or cross-contract dependencies, choose the right FM primitive instead of over-engineering upfront:

| Modeling Need                                                           | Recommended Mechanism                                                                   | Guidance & Examples                                                                                                                 |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Deterministic arithmetic or deadline rules**                          | **Inline CEL (`derivation` / `completion` / `breach`)**                                 | `commodity-rfp` order total (`quantity * unit_price_minor`); `freight-dispatch` 24-hour late deduction windows.                     |
| **Complex domain engines or external service gateways**                 | **`role.domain` / `role.third_party` + `define_role_capability` + `capability-output`** | `video-vip-membership` entitlement calculator & payment channel; declares `inputs`, `outputs`, and typed errors (`502`/`503`).      |
| **Carry forward an upstream attribute**                                 | **`reference` with `entityRef` and `attribute`**                                        | `commodity-rfp` inherits quotation terms through the selected signing route.                                                        |
| **Stable cross-contract evidence reference (no polymorphism needed)**   | **Direct Cross-Contract Link (`link_cross_context_evidence`)**                          | `freight-dispatch` settlement referencing transport unloading and sign-off confirmations directly.                                  |
| **Core contract inverting dependency across interchangeable providers** | **`role.evidence` + `plays_role` (`roleify_and_invert_dependency`)**                    | `column-subscription` & `video-vip-membership` recharge slots; apply **only after both agreements and confirmations are concrete**. |

::: tip Hold Off When Rules Are Still Unspecified
If stakeholders mention "we might add another payment vendor later" or "within three business days" without an agreed provider contract or business calendar, keep the condition open—never invent placeholder supporting contracts or fabricate calendar math in CEL.
:::

---

## Next Steps

- Walk through drafting from text, service blueprints, and iterative clarification: [Draft from Text, Blueprints & Progressive Modeling](../how-to/ingestion-and-progressive-modeling)
- Review FM primitives and the 5-stage lifecycle: [Fulfillment Modeling & `plays_role`](./fulfillment-101)
- Explore playback and What-If breach probing: [Stories & What-If Simulation](../how-to/story-and-whatif)
