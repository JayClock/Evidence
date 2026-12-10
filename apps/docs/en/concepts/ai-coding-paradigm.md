---
title: 'Macro Determinism, Micro Flexibility: The AI-Era Backend Control Plane'
description: How Evidence divides labor across humans, formal contracts, and coding agents—locking down What, Order, and Verification while leaving How free.
docType: concept
---

# Macro Determinism, Micro Flexibility: The AI-Era Backend Control Plane

On a Wednesday afternoon, a coding assistant spends three minutes opening an 800-line pull request for an order service—controllers, service layer, database migrations, and 18 passing unit tests. A reviewer skims the diff and clicks Approve. A week later, reconciliation catches a bug: anyone sending `"total_amount_minor": 1` in the order request body writes a one-cent order straight into production with HTTP `201`.

This failure mode has become routine as AI code generation accelerates. Once writing implementation code takes minutes, the real bottleneck shifts to **aligning upstream intent** and **verifying results independently**. Reviewers cannot inspect hundreds of generated lines per turn without turning into tired rubber-stampers, while asking the same assistant to read a prose spec, implement the service, and write its own unit tests invites self-justifying coverage.

Evidence acts as a **control plane built on macro determinism and micro flexibility**: lock down the external business boundaries and grading suite upfront, then give engineers and coding agents complete freedom over internal implementation.

## 1. Why Faster Code Generation Makes Backends Slip Faster

Compare three ways teams organize backend delivery:

| Dimension                  | Traditional Hand-Coded Delivery                              | Prose Spec + Unconstrained AI                                   | Macro-Deterministic Control Plane (Evidence)                                          |
| -------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Source of Truth**        | Scattered across tickets, PRDs, and ORM annotations          | Long Markdown specs drifting over long chats                    | **Typed Fulfillment Model (`.evidence/model/`)** + CEL rules                          |
| **Boundary Enforcement**   | Caught intermittently during manual code review              | Prompt reminders ("never trust client totals") that still leak  | **Derived inputs stripped from OpenAPI 3.1** + fixed 6-step HTTP pipeline             |
| **Human Review Focus**     | Reading boilerplate handlers and SQL migrations line by line | Rubber-stamping large diffs from sheer review fatigue           | **Auditing contracts and edge branches** (`Keep` / `Revert` turns and What-If probes) |
| **Test Independence**      | Service and unit tests authored by the same developer        | Same session writes code and tests that match each other's bugs | **External black-box HTTP exam** exported before coding (`evidence test` + Bruno)     |
| **Implementation Freedom** | Coupled to existing framework boilerplate                    | Free at first, but lacks a regression baseline during refactors | **Zero lock-in on `How`**: pass the HTTP suite in any language or ORM                 |

Most AI-assisted backend projects lose coherence not because models write bad syntax, but because teams never separate "what must be true externally" from prompts and application code.

## 2. Three-Way Division of Labor: Humans, Evidence, and Coding Agents

In a clean delivery loop, each participant holds one clear layer:

- **Humans own the macro decisions**: what business evidence the system must record (**What**), the causal order and async seams across contexts (**Order**), and the Fulfillment Modeling method used to align multi-party obligations (**Methodology**).
- **Evidence locks the boundary and the exam**: FM v12 schemas and CEL expressions formalize agreements into repository files, then deterministically project extension-free OpenAPI 3.1 contracts, dependency-aware endpoint slices, and an immutable black-box HTTP acceptance suite (**Verification**). For how Evidence constrains its own modeling runtime, see [Agent Harness & Self-Evolution Loop](/en/architecture/agent-harness).
- **Coding agents and engineers own the micro implementation**: every internal choice (**How**)—TypeScript, Go, Java, or Rust; relational tables or document stores; hexagonal layers or modular monolith—stays open. As long as HTTP routes, HAL `_links`, status codes, and server-derived values pass the black-box suite, internal code can evolve freely.

In short, Evidence freezes the outside boundary and leaves the inside open. For the canvas design philosophy behind this separation, see [Why Evidence & Canvas Philosophy](/en/concepts/philosophy).

## 3. Why Markdown Artifacts Alone Cannot Carry the Pipeline

Many AI coding setups try to chain every stage with Markdown templates: requirements become one Markdown file, architecture turns into another, and a coding agent consumes those prose documents to generate services and tests.

That works on small prototypes, but as soon as a domain spans multiple contexts, role-based authorization, and cross-period calculations, plain text breaks down in three ways:

1. **Silent spec drift**: Someone updates a sentence—"reject confirmations 24 hours past the deadline and apply tiered penalties"—but forgets to update sample payloads or downstream notes, leaving the agent with contradictory instructions.
2. **No computable pre-code checks**: Prose cannot verify whether an annual review references quarterly confirmations or whether a derived field is excluded from `POST` payloads. Parsing Markdown with regex scripts breaks whenever a heading moves.
3. **Context decay across stages**: Dumping thousands of prose words into an implementation prompt causes later endpoints to drop constraints stated at the top.

Evidence keeps natural-language ambiguity **upstream in the modeling stage**. Once conversations and story drafts settle into structured JSON under `.evidence/model/`, downstream engineering receives machine-checkable contracts, isolated slice cards, and an executable HTTP exam rather than prose to reinterpret.

## 4. Human Gates Without Rubber-Stamping

Full autonomy without checkpoints lets subtle business mistakes ship silently; prompting a human to approve every ten lines of generated code causes review fatigue until approvals become meaningless rubber stamps.

The fix is not more approvals—it is moving human judgment to **high-leverage, irreversible business commitments**:

- **Fact-checking drafts**: Discuss unresolved branches in chat. When the main flow is clear, the assistant can lay down known evidence for people to review and keep or revert on the canvas.
- **Turn-level atomic Keep / Revert**: On the desktop canvas, each AI edit executes as a single transaction. Reviewers check visual deltas, key-data provenance, and diagnostics, pressing `Cmd/Ctrl+Enter` to keep or `Cmd/Ctrl+Backspace` to revert cleanly instead of hand-patching JSON.
- **What-If breach decisions**: Humans decide how overdue deliveries, partial quantities, or missing evidence trigger remedy branches before backend handlers are written.
- **Delivery route selection**: Teams explicitly choose which routes publish externally (saved in `.evidence/delivery/selection.json`) and guard compatibility with `evidence diff`.

When humans spend their attention on contracts and breach rules rather than boilerplate diffs, downstream coding can lean confidently on automated black-box gates.

## 5. When Not to Use This Approach

This model carries real upfront structure. If you are building plain single-table CRUD admin screens, one-off internal scripts, or pure technical libraries without multi-party obligations, modeling fulfillment timelines and CEL rules adds unnecessary work.

The investment pays off when a system manages multi-party commitments, audit-grade evidence chains, server-computed totals or deadlines, and APIs that must survive repeated iterations across human and AI contributors.

## Reading Roadmap

Choose your next page by role:

- **Ready to drive a coding assistant with `.evidence/` slices**: Read [Driving AI Coding with Evidence: Context Slicing & Incremental Black-Box Acceptance](/en/how-to/ai-coding-workflow).
- **Want the theory behind binding Ubiquitous Language, Domain Models, and RESTful APIs**: Read [From Ubiquitous Language and Domain Models to RESTful APIs](/en/concepts/model-to-api-binding).
- **Curious about the canvas layout and spatial pointer design**: Read [Why Evidence & Canvas Philosophy](/en/concepts/philosophy).
- **Want to see an end-to-end failure catch and green run on `commodity-rfp`**: Read [End-to-End Walkthrough: Delivering a Verifiable Backend](/en/guide/ai-coding-walkthrough).
- **Interested in how Evidence constrains its own modeling agent**: Read [Agent Harness & Self-Evolution Loop](/en/architecture/agent-harness).
