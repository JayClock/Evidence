---
title: Comparisons with Other Tools
description: Objective comparison of Evidence Framework against TypeSpec/Smithy, Cucumber/Hurl/Pact, and Miro/EventStorming—covering positioning, complements, and trade-offs.
docType: concept
---

# Comparisons with Other Tools

Evidence Framework is positioned as **"The Pencil for Backend Architecture"**: it generates zero application code, instead anchoring product, domain, and engineering teams on **Agreement → Evidence → Reference & Calculation**, then projecting OpenAPI 3.1 contracts and black-box HTTP acceptance suites from that single source of truth.

When evaluating Evidence, teams most often compare it with three mature categories: **API contract DSLs**, **BDD/HTTP/contract testing tools**, and **collaborative modeling whiteboards**. Below is a direct breakdown of where each tool shines and when to use them instead.

## At-a-Glance Matrix

| Dimension                    | Evidence Framework                                                               | TypeSpec / Smithy                                     | Cucumber / Hurl / Pact                                               | Miro / EventStorming                                    |
| :--------------------------- | :------------------------------------------------------------------------------- | :---------------------------------------------------- | :------------------------------------------------------------------- | :------------------------------------------------------ |
| **Core Abstraction**         | Fulfillment agreements, evidence (moments/intervals), `plays_role`, CEL rules    | HTTP routes, resource shapes, payload schemas         | Scenario steps, HTTP assertions, consumer-provider contracts         | Sticky notes, swimlanes, domain event timelines         |
| **Primary Problem Solved**   | Eliminating drift across business consensus, API contracts, and acceptance tests | Authoring and governing large-scale API specs as code | Automating API tests or guarding microservice compatibility          | Facilitating cross-role workshops and early discovery   |
| **Hand-Author HTTP Routes**  | No—projected from fulfillment contexts and evidence relationships                | Yes—explicit route and operation definitions          | Yes—hand-written or recorded paths and assertions                    | Not applicable                                          |
| **Machine-Verifiable Gates** | Static model checks + offline story replay + HTTP black-box suite                | Schema validation and OpenAPI/SDK generation          | Runtime test execution and contract broker verification              | None (visual canvas drifts immediately after workshops) |
| **Relationship to Evidence** | Upstream fulfillment model & projection workbench                                | **Alternative for API-first teams**                   | **Complementary or downstream execution** (Hurl-inspired acceptance) | **Upstream discovery complement**                       |

## 1. vs. TypeSpec / Smithy (Contract-First API DSLs)

**What they share**: Both treat typed models as the source of truth for generating clean OpenAPI 3.1 specifications rather than hand-editing raw YAML.

**Key differences**:

- **TypeSpec / Smithy are API-centric**: You author operations, paths, headers, and response payloads directly. They excel at enforcing API style guides, supporting multiple protocols (REST/gRPC), and generating multi-language SDKs—but they do not model _why_ a client is forbidden from supplying a derived total, whether request and confirmation roles are segregated, or how a breach branches into compensation.
- **Evidence is fulfillment-centric**: You model contracts, evidence documents, responsible roles, CEL derivation rules, and domain stories. OpenAPI 3.1 is a **read-only projection**—for example, server-derived fields locked by a `derivation` rule are automatically stripped from request schemas and paired with 422 rejection test cases without manual duplication.

**When to choose which**:

- **Use TypeSpec / Smithy directly** when building infrastructure APIs, public developer SDKs, or CRUD-heavy services where fine-grained HTTP control matters most and business fulfillment rules are simple.
- **Use Evidence** when your core complexity lives in **transactions, obligations, settlements, multi-party responsibilities, and breach paths**, and you want OpenAPI plus black-box verification projected from business rules.
- **Using them together**: Evidence emits **extension-free OpenAPI 3.1**, so downstream teams can still plug into `openapi-typescript`, `orval`, or standard OpenAPI tooling for types and mocks.

## 2. vs. Cucumber / Hurl / Pact (BDD, HTTP & Contract Testing)

**What they share**: All verify service behavior across black-box boundaries. Evidence's declarative HTTP acceptance format is explicitly inspired by Hurl's simplicity and determinism.

**Key differences**:

- **Cucumber (BDD)**: Expresses scenarios in natural-language Gherkin, but requires hand-written step-definition glue code that frequently drifts or rots. Evidence domain stories bind directly to typed entities and CEL rules, replay offline, and compile into HTTP acceptance manifests with zero glue code.
- **Hurl**: An excellent declarative HTTP test runner, but Hurl scripts are authored and maintained manually alongside your OpenAPI spec. Evidence keeps the fulfillment model as the single source of truth, projects both OpenAPI and acceptance manifests, and guards sync with `evidence export --verify`.
- **Pact**: Focuses on **consumer-driven contract (CDC)** testing to prevent breaking changes between microservices. It verifies request/response wire compatibility rather than multi-step business clocks, breach remedies, or server-side value derivations.

**When to choose which**:

- **Use Hurl / Pact directly** when your API contracts are already stable and you need lightweight HTTP smoke scripts (Hurl) or service-to-service wire compatibility checks (Pact).
- **Use Evidence** when you want **business stories, OpenAPI contracts, and black-box test suites to evolve from one source**—especially when iterating on backend code with AI coding assistants against an objective, tamper-resistant test suite.

## 3. vs. Miro / EventStorming (Collaborative Modeling Whiteboards)

**What they share**: Both align business stakeholders, product managers, and engineers around a shared visual narrative early in a project.

**Key differences**:

- **Miro / EventStorming optimize for divergence**: Sticky notes have near-zero friction during discovery workshops, but the artifact decays the moment the workshop ends—a board cannot statically check missing data provenance, validate a calculation, or gate a CI pipeline.
- **Evidence optimizes for convergence and execution**: Its deterministic React Flow canvas and conversational AI workflow converge unstructured requirements into a strict FM v11 schema stored as Git-reviewable JSON, backed by static checks, offline story replay, and What-If simulation.

**When to choose which**:

- **Complementary workflow (recommended)**: Run a fast EventStorming session on Miro when the domain is wide open, or start from raw contracts/blueprints; then feed the notes or source documents into Evidence's progressive ingestion workflow to lock them into an executable, CI-gated model.
- **Stay on a whiteboard** for one-off organizational alignment, strategy roadmaps, or high-level talks that never need to become API contracts.

## Related Reading

- [Why Evidence & Canvas Philosophy](/en/concepts/philosophy) — why Evidence deliberately avoids generating application code.
- [The Three Independent Gates](/en/concepts/three-gates) — how static checks, offline story replay, and HTTP acceptance divide verification.
- [5-Minute Quickstart](/en/guide/quickstart) — run the end-to-end procurement loop from model to black-box HTTP acceptance.
