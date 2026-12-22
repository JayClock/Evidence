<div align="center">

<img src="apps/docs/public/logo.svg" alt="Evidence Logo" width="72" height="72" />

# Evidence

**The Pencil for Backend Architecture** · AI-Native Business Modeling & Black-Box Verification Workbench

[中文](README.md) · [Documentation](https://evidence-modeling.github.io/Evidence/en/) · [5-Min Quickstart](https://evidence-modeling.github.io/Evidence/en/guide/quickstart) · [Examples](docs/examples.en.md) · [Releases](https://github.com/evidence-modeling/Evidence/releases)

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/evidence-modeling/Evidence/actions/workflows/ci.yml/badge.svg)](https://github.com/evidence-modeling/Evidence/actions/workflows/ci.yml)
[![Docs](https://github.com/evidence-modeling/Evidence/actions/workflows/docs.yml/badge.svg)](https://evidence-modeling.github.io/Evidence/en/)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.22.2-339933?logo=node.js&logoColor=white)](ENVIRONMENT.md)
[![pnpm](https://img.shields.io/badge/pnpm-12.16.1-F69220?logo=pnpm&logoColor=white)](pnpm-workspace.yaml)

</div>

---

Even with full-stack engineers fluent in both React and Java—or AI coding assistants writing code faster than ever—software delivery still stalls at two bottlenecks: **1) reaching consistent requirement definitions**, and **2) verifying whether the code actually implements them**. Take a CRM system: management asks for KPI dashboards, frontline sales ask which form fields capture their work, and engineers focus on database tables and CRUD. Everyone is talking, yet talking past one another.

Reframe the problem around its core business agreement: a CRM is fundamentally a **KPI agreement** between management and sales. Daily client visits and contact logs are **evidence** proving progress toward those targets, and quarterly or annual reviews simply **reference** those receipts to compute results. Centered on **"Agreement → Evidence → Reference & Calculation"**, leadership, frontline staff, and engineering immediately share the same mental model (see the runnable [Sales Performance Agreement example](https://github.com/evidence-modeling/example-performance-agreement)).

**Evidence** is a modeling workbench that **intentionally does not write application code**. Constrained by an underlying **Schema core protocol (FM + CEL)**, it structurally captures what core evidence records a system must keep, how records reference one another, and how server-side rules calculate results—yielding an unambiguous model. From that same model, it projects standard **OpenAPI 3.1 contracts** and **end-to-end HTTP acceptance suites** to keep any backend implementation honest.

<div align="center">
  <a href="https://evidence-modeling.github.io/Evidence/en/#overview">
    <picture>
      <source type="image/jpeg" srcset="apps/docs/public/media/overview.jpg" />
      <img src="apps/docs/public/diagrams/workflow-en.svg" alt="After a ¥39 charge, what lets the publisher grant access?" width="90%" />
    </picture>
  </a>
  <br />
  <a href="https://evidence-modeling.github.io/Evidence/en/#overview">Watch · After a ¥39 charge, what lets the publisher grant access?</a>
</div>

---

## Why "The Pencil for Backend Architecture"?

Frontend design-to-code tools such as **Pencil** bridge visual design and pixel-accurate code through an underlying UI DSL. Evidence applies that same protocol-driven closed loop to business modeling and backend architecture:

| Loop Stage                              | Frontend Design-to-Code (e.g., Pencil)                          | Evidence (Business & Backend Architecture)                                                                                                                                                          |
| --------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Underlying Core Protocol**         | `.pen` UI DSL contract specification                            | **Core Schema protocol**: formally defines core evidence records, cross-record references, and CEL rules                                                                                            |
| **2. Visual Overview & AI Co-Creation** | Canvas renders the DSL; AI edits the DSL indirectly             | **React Flow** renders a deterministic business map for fast human review; AI models and answers questions via conversation                                                                         |
| **3. Downstream Engineering Contract**  | Generates frontend UI code from the DSL                         | Standard **OpenAPI 3.1** with optional TypeScript types and story replay over HTTP or MSW                                                                                                           |
| **4. Automated Verification Loop**      | Vision model compares screenshots against the design to iterate | Compiles a **black-box HTTP E2E verification pipeline** (`evidence test`, inspired by declarative HTTP pipelines like Hurl, plus generated Bruno collections) to iteratively verify implementations |

## Why Evidence?

| Dimension                 | Traditional Hand-Coded CRUD                          | Natural-Language Spec + Unconstrained AI                               | Evidence Fulfillment Modeling                                                                          |
| ------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Abstraction**           | Entities coupled to an ORM or language; docs drift   | Relies on prose Specs that invite ambiguity and prompt drift           | **Language-independent primitives**: contexts, roles, contracts, requests, confirmations, and evidence |
| **Security & Derivation** | Checks scattered in services; easy to miss overrides | Relies on prompt reminders; still exposes totals or statuses as inputs | **Stripped API inputs + 422 cases**: derived fields stay `readOnly`, overrides rejected by contract    |
| **Human-AI Loop**         | No shared visual contract                            | Maintaining bloated Markdown Specs while reviewing code line by line   | **Story review and batch comments** with applied turns and checkpoint history                          |
| **Coding Acceptance**     | Coupled to self-written unit tests                   | Same agent reads prose Spec and writes self-justifying tests           | **Executable API as the external exam**: OpenAPI 3.1 + HTTP E2E acceptance + `oasdiff` & dual gates    |

## End-to-End Workflow

```mermaid
flowchart LR
  A[Business Agreements / Needs] --> B[AI Modeling & Schema Protocol]
  B --> C[React Flow Map & Chat Review]
  C -->|Apply and review Story/Journey| D[Static Checks & Story Replay]
  C -->|Comment or restore checkpoint| B
  D --> E["Publish OpenAPI 3.1, tasks and the HTTP acceptance plan"]
  E --> F[Implement client and service from cards and interactions]
  E --> G[Check API compatibility]
  F --> H[HTTP acceptance on test deployment]
  H -->|Service assertions| F
  E --> I[Rebuild Markdown offline from published JSON]
```

> Frontend and backend teams share a business model. Evidence verifies permissions, calculations and rejections over HTTP. Product teams choose their stack and maintain interfaces and UI tests in their own repositories.
>
> Further reading: [Macro Determinism, Micro Flexibility (Paradigm Overview)](https://evidence-modeling.github.io/Evidence/en/concepts/ai-coding-paradigm) · [Driving AI Coding with Evidence (Workflow)](https://evidence-modeling.github.io/Evidence/en/how-to/ai-coding-workflow)

## Core Capabilities

- **Assumption-driven story review**. Draft the business flow from notes, clauses, or a blueprint. Confirm consequential assumptions, verify dispute evidence, and try a second example. Confirmed steps progress through contract validation in the background. [Modeling guide](https://evidence-modeling.github.io/Evidence/en/how-to/ingestion-and-progressive-modeling)
- **AI-Native Workbench & Typed Operators**: Connect built-in Pi (cloud models or keyless local OpenAI-compatible endpoints such as Ollama), local ACP CLIs (`claude-agent-acp`, `codex-acp`, `opencode acp`), or external MCP clients (Cursor / Claude Desktop via the desktop MCP bridge). All writes execute as atomic reviewable patches. [AI & MCP Setup](https://evidence-modeling.github.io/Evidence/en/how-to/ai-and-mcp)
- **Story Replay & What-If Breach Simulation**: Replay business stories offline with explicit business clocks and `narration`; trigger five local breach hypotheses (overdue non-delivery, late confirmation, quantity/amount shortfall, failed outcome, missing supporting evidence) to inspect frozen downstream steps and co-author remedies with AI. [Story & What-If](https://evidence-modeling.github.io/Evidence/en/how-to/story-and-whatif)
- **CEL Derivation & Capability Discipline**: Record evidence facts with `fact` and trace upstream attributes with `reference`. Declare totals, deadlines, and completion predicates with CEL, and bind boundary operation results with `capability-output`. Exported API schemas keep derived and capability outputs read-only, while acceptance compilation derives HTTP `422` / `409` and capability-error checks alongside rule `counterexamples`. [CEL & Capability Outputs](https://evidence-modeling.github.io/Evidence/en/how-to/cel-derivation)
- **Client and service delivery**. Start at `.evidence/INDEX.md` to pick up tasks and follow the capability card and interaction guide. Browse the standard HAL OpenAPI 3.1 contract in offline Scalar and replay mapped requests with the official Bruno CLI. Run `evidence test` for service acceptance. Desktop saves and `evidence export --watch` sync the publication. [Workspace layout and migration](https://evidence-modeling.github.io/Evidence/en/reference/workspace-layout)
- **Opt-In OTLP / Langfuse Observability & Promptfoo Evals**: Disabled by default; inspect `invoke_agent evidence-pi` turns and `execute_tool` spans, attribute implicit human review feedback, and import candidate traces into Promptfoo suites. [Observability](https://evidence-modeling.github.io/Evidence/en/how-to/observability)

---

## 5-Minute Quick Start

### Option 1: Explore the Desktop Workbench

- **Prebuilt Installers**: Download platform installers and SHA-256 checksums from [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases) (macOS Apple Silicon / Intel, Windows x64, Linux x64). On the [Commodity RFP repository](https://github.com/evidence-modeling/example-commodity-rfp), choose **Code → Download ZIP** and extract the archive.
- **Run from Source** (requires **Node.js ≥ 22.22.2** and **pnpm 12.16.1**):

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install
pnpm examples:fetch commodity-rfp
pnpm desktop
```

1. Choose **Open Local Project** (`Cmd/Ctrl+O`) and select the extracted folder containing `.evidence/`, or `examples/commodity-rfp` in the source checkout.
2. Press `Cmd/Ctrl+3` to open **Business Flows**, select `order-from-quotation`, and play the simulation across inquiry, quotation, order, payment, delivery, and invoicing.
3. Expand the server-computed fields on the order step to verify the derived total (`15,000` minor units), and press `Alt+D` to inspect projected OpenAPI interfaces and acceptance coverage.
4. Paste your business text on the home screen and start AI drafting. Review the Story or Journey, submit batch comments, or restore a checkpoint, then save the draft to a local project.

| Assistant                   | How to Connect                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Built-in Pi**             | Select a provider and model, or add a local OpenAI-compatible endpoint such as Ollama (`http://127.0.0.1:11434/v1`) without an API key.  |
| **Local ACP CLI**           | Install and authenticate `claude-agent-acp`, `codex-acp`, or `opencode acp`, test the handshake in Settings, and enable the preset.      |
| **Cursor / Claude Desktop** | Open the editor, choose **文件 → 注册或更新 MCP 客户端…**, confirm registration and reload the client. Repeat after restarting Evidence. |

### Option 2: Run the CLI Loop in Your Terminal

Clone Evidence and run `pnpm install` as above. Run the CLI and reference service commands from the Evidence root. The fetch command checks out the example at the commit in [examples.lock.json](examples.lock.json).

```sh
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence inspect --workspace examples/commodity-rfp
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```

Expected key output:

```text
商品询价与订单签约 (commodity-rfp) — 27 entities, 24 relationships, 11 rules
Model: commodity-rfp
PASSED: static model checks (not HTTP acceptance)
...
Deliverables synchronized (exact byte comparison; no files written).
```

After editing a model, run `pnpm evidence export --workspace examples/commodity-rfp` to regenerate deliverables and review changes with `git -C examples/commodity-rfp diff`. A full export publishes stories and journeys in `.evidence/stories/stories.json`. `.evidence/markdown.json` records the scope and input digests. Keep the JSON from one publication at its original relative paths and run `evidence render --workspace <dir>` to rebuild Markdown offline for that scope. Use `evidence render --workspace <dir> --report <stage>` to rebuild one report from its redacted JSON without accessing the model or service. [Migration and rollback](https://evidence-modeling.github.io/Evidence/en/reference/workspace-layout#migrate-an-existing-workspace)

A full export generates three managed GitHub Actions workflows by default. Use `evidence export --github-only` to refresh them alone. CI runs HTTP acceptance against an authorized test service and writes reports under `.evidence/reports/`. [CI gates and authorization inputs](https://evidence-modeling.github.io/Evidence/en/how-to/ci-gates)

### Try signing before backend deployment

Development outputs default to off. The commodity example enables all three targets under `delivery.development` in `.evidence/config.json`. In your own workspace, [choose types, HTTP or MSW](apps/docs/en/reference/workspace-layout.md#optional-development-outputs) independently.

```sh
pnpm evidence export --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence mock --workspace examples/commodity-rfp --flow direct-order --port 4010
```

Follow the [procurement walkthrough](apps/docs/en/guide/examples.md#procurement-with-typescript-http-and-msw) to use `delivery/development/types/api.d.ts` and replay the 4,500 order and the `422` rejection for a supplied total over HTTP or MSW. OpenAPI defines the types. The matching acceptance plan supplies the sequence and example facts. Stop replay and switch to the test service’s address and credentials for acceptance. Responses marked `X-Evidence-Mock: 1` fail service verification. [Re-export older plans](apps/docs/en/reference/workspace-layout.md#migrate-an-existing-workspace) even with generation disabled.

### Run Black-Box HTTP Acceptance

`examples/commodity-rfp` ships with a zero-dependency Node.js reference backend so you can run the full HTTP acceptance suite locally in under a minute:

```sh
# Terminal 1: start the zero-dependency reference server (default port 8080)
pnpm example:commodity-rfp:server

# Terminal 2: load local-only test subject profiles and run black-box HTTP acceptance
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --tier smoke --tier happy
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field
```

Both signing requests include the SKU, quantity and unit price. For a quoted order, follow the HAL link on the quotation and submit the agreed terms. The server computes the totals, 4,500 and 15,000 minor units respectively, and rejects a caller-supplied `total_amount_minor` with HTTP 422.

Run `pnpm example:commodity-rfp:accept` to replay HTTP acceptance on an ephemeral port. The runner follows `Location` and HAL links and checks the statuses and amounts for both signing paths. For your own service, use `--target` with its base URL.

Follow `delivery/implementation/tasks.md` from `.evidence/INDEX.md` and use `plan.json` for assignments. Frontend developers can read `interactions.md` or run `pnpm evidence context 'direct-order#sign' --flow direct-order --workspace examples/commodity-rfp --audience frontend` to check which fields the buyer submits, which results they can read and what can happen next. Use the current HAL links for available actions. [Product tests](apps/docs/en/how-to/ai-coding-workflow.md) cover when and how the page displays the total.

---

## Compare Normal & Breach Outcomes in One Model

In `examples/freight-dispatch`, unloading receipts in the transport contract drive settlement and invoicing across contract boundaries:

| Actual Unloading Time                    | Settled Outcome in Story                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| **8 hours early** (`on-time-settlement`) | Freight `85,000` minor units, deduction `0`, invoice `85,000`.                              |
| **26 hours late** (`late-settlement`)    | Two started 24-hour windows deduct `2,500` each (`5,000` total); invoice drops to `80,000`. |

<div align="center">
  <a href="https://evidence-modeling.github.io/Evidence/en/how-to/story-and-whatif#freight">
    <picture>
      <source type="image/jpeg" srcset="apps/docs/public/media/freight.jpg" />
      <img src="apps/docs/public/diagrams/workflow-en.svg" alt="How does a 26-hour delay reduce freight from ¥850 to ¥800 after sign-off?" width="90%" />
    </picture>
  </a>
  <br />
  <a href="https://evidence-modeling.github.io/Evidence/en/how-to/story-and-whatif#freight">Watch · How does a 26-hour delay reduce freight from ¥850 to ¥800 after sign-off?</a>
</div>

---

## Business Examples

The [example index](docs/examples.en.md) links to 14 independent business repositories and two engineering workflows. To run the commands below, fetch all examples with `pnpm examples:fetch` from the Evidence root. Run `pnpm examples:verify` to check models, stories, OpenAPI 3.1 contracts and HTTP acceptance suites.

| Level                                                      | Example                                                                                                 | Patterns Demonstrated                                                                                                                                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · Starter**                                           | [Commodity RFP & Order](https://github.com/evidence-modeling/example-commodity-rfp)                     | Dual signing entry points (quoted vs. direct), CEL total derivation, HTTP 422 override rejection                                                                                            |
| **L2 · Time Windows**                                      | [Venue Booking & Cancellation](https://github.com/evidence-modeling/example-venue-booking-cancellation) | Tiered refunds at 72 and 24 hours, no cancellation after check-in, and upgrades with compensation for overbooking.                                                                          |
| **L2 · 1-to-Many**                                         | [Sprint Delivery](https://github.com/evidence-modeling/example-sprint-delivery)                         | Single backlog confirmation linked to multiple user story confirmations with uniqueness rules                                                                                               |
| **L2 · Many-to-1**                                         | [Sales Performance Agreement](https://github.com/evidence-modeling/example-performance-agreement)       | One key account signing receipt counts toward both quarterly and annual sales KPIs. Locking the quarter before review returns HTTP 409.                                                     |
| **L2 · Rule Counterexamples**                              | [Website Redesign and Source Files](https://github.com/evidence-modeling/example-network)               | Check deposit, approval and final payment requirements and the limit of two free revisions across a 17-step journey.                                                                        |
| **L2 · Usage Billing**                                     | [SaaS Usage Billing](https://github.com/evidence-modeling/example-saas-usage-billing)                   | Aggregate usage by cycle, price tiered overage, suspend delinquent accounts, and resume after payment.                                                                                      |
| **L3 · Evidence Review**                                   | [Insurance Claims](https://github.com/evidence-modeling/example-insurance-claim)                        | Cross-check reports, assessments, and invoices, calculate capped payouts and reconsider denied claims after supplementation.                                                                |
| **L3 · Multi-Contract Collaboration & Evidence Role-Play** | [Column Subscription Ecosystem](https://github.com/evidence-modeling/example-column-subscription)       | Decoupled `role.payment-proof` via `plays_role` across third-party & prepaid channels; `pre_contract` sample threshold, royalty settlement, editor review & discontinuation breach boundary |
| **L3 · Shared Subject & Roles**                            | [Video VIP Membership](https://github.com/evidence-modeling/example-video-vip-membership)               | Shared plan subject matter, `Party → role.party` & `Evidence → role.evidence` multi-period renewal, and cooling-off refund branch                                                           |
| **L3 · Cross-Contract Settlement**                         | [Freight Dispatch](https://github.com/evidence-modeling/example-freight-dispatch)                       | Direct cross-contract unloading & sign-off references driving tiered late-delivery deductions                                                                                               |
| **L3 · Multi-Channel Negotiation**                         | [Multi-Channel Retail](https://github.com/evidence-modeling/example-multi-channel-retail)               | Multi-SKU pricing, B2B counteroffers, a shared purchase order, overdue refunds and HTTP 422 override rejection                                                                              |
| **L3 · Domain Aggregates and Cross-Context Journeys**      | [Home Renovation Bidding and Delivery](https://github.com/evidence-modeling/example-home-renovation)    | Start a design tender from the property URI, then sign and accept the winning proposal with owner-scoped writes and aggregate ETags.                                                        |
| **L3 · Async Testing**                                     | [Third-Party Testing Commission](https://github.com/evidence-modeling/example-lab-testing-commission)   | Qualification and custody gates, delegated callbacks and result polling, and retesting tied to the original sample.                                                                         |
| **L4 · Multi-Party Settlement**                            | [Prescription Transfer & Coverage](https://github.com/evidence-modeling/example-outpatient-dispensing)  | Trace an external prescription across three agreements. Reuse the insurer’s decision as proof of the fund share and verify the personal balance before dispensing.                          |

## Engineering Workflows

- [Ingestion playground](https://github.com/evidence-modeling/example-ingestion-playground): draft from public contract clauses, a service blueprint, or an ambiguous spoken requirement.
- [Order evolution](https://github.com/evidence-modeling/example-order-evolution): run `pnpm example:order-evolution:diff` for the contract diff and `pnpm example:order-evolution:accept` for the regression and incremental gates.
- [Scoped service acceptance](https://github.com/evidence-modeling/example-freight-dispatch): use `pnpm example:freight-dispatch:accept-scoped` to test settlement while routing waybill dependencies to an HTTP stub.
- [Cross-language acceptance](https://github.com/evidence-modeling/example-commodity-rfp): run `pnpm example:commodity-rfp:accept-python` against the Python standard-library backend using the same suite.

---

## Documentation & Repository Map

### Online Handbook (Bilingual)

Browse the full documentation at [https://evidence-modeling.github.io/Evidence/en/](https://evidence-modeling.github.io/Evidence/en/) (or preview locally with `pnpm docs:dev`):

| Topic                | English                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 中文                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation & Setup | [Installation](https://evidence-modeling.github.io/Evidence/en/guide/installation)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | [安装指南](https://evidence-modeling.github.io/Evidence/guide/installation)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Tutorials            | [5-Min Quickstart](https://evidence-modeling.github.io/Evidence/en/guide/quickstart) · [First Model](https://evidence-modeling.github.io/Evidence/en/guide/first-model) · [AI Coding Walkthrough](https://evidence-modeling.github.io/Evidence/en/guide/ai-coding-walkthrough)                                                                                                                                                                                                                                                                                                                                                                                           | [五分钟体验](https://evidence-modeling.github.io/Evidence/guide/quickstart) · [建立第一个模型](https://evidence-modeling.github.io/Evidence/guide/first-model) · [AI Coding 端到端实录](https://evidence-modeling.github.io/Evidence/guide/ai-coding-walkthrough)                                                                                                                                                                                                                                                                                                                                                                                  |
| Core Concepts        | [Macro Determinism](https://evidence-modeling.github.io/Evidence/en/concepts/ai-coding-paradigm) · [Storytelling & FM](https://evidence-modeling.github.io/Evidence/en/concepts/domain-storytelling-and-fm) · [Fulfillment Modeling & `plays_role`](https://evidence-modeling.github.io/Evidence/en/concepts/fulfillment-101) · [Language, Model to API](https://evidence-modeling.github.io/Evidence/en/concepts/model-to-api-binding) · [Canvas Philosophy](https://evidence-modeling.github.io/Evidence/en/concepts/philosophy) · [Three Gates](https://evidence-modeling.github.io/Evidence/en/concepts/three-gates)                                                 | [宏观确定性，微观灵活性](https://evidence-modeling.github.io/Evidence/concepts/ai-coding-paradigm) · [领域故事与履约建模法融合](https://evidence-modeling.github.io/Evidence/concepts/domain-storytelling-and-fm) · [履约建模法与 `plays_role`](https://evidence-modeling.github.io/Evidence/concepts/fulfillment-101) · [统一语言、模型到 API 绑定](https://evidence-modeling.github.io/Evidence/concepts/model-to-api-binding) · [画布哲学](https://evidence-modeling.github.io/Evidence/concepts/philosophy) · [三道关卡](https://evidence-modeling.github.io/Evidence/concepts/three-gates)                                                    |
| How-To Guides        | [AI & MCP](https://evidence-modeling.github.io/Evidence/en/how-to/ai-and-mcp) · [Story-First Modeling](https://evidence-modeling.github.io/Evidence/en/how-to/ingestion-and-progressive-modeling) · [CEL & Capabilities](https://evidence-modeling.github.io/Evidence/en/how-to/cel-derivation) · [Story & What-If](https://evidence-modeling.github.io/Evidence/en/how-to/story-and-whatif) · [AI Coding Workflow](https://evidence-modeling.github.io/Evidence/en/how-to/ai-coding-workflow) · [CI Gates](https://evidence-modeling.github.io/Evidence/en/how-to/ci-gates) · [Troubleshooting](https://evidence-modeling.github.io/Evidence/en/how-to/troubleshooting) | [AI 与 MCP](https://evidence-modeling.github.io/Evidence/how-to/ai-and-mcp) · [故事优先建模](https://evidence-modeling.github.io/Evidence/how-to/ingestion-and-progressive-modeling) · [CEL 与能力输出](https://evidence-modeling.github.io/Evidence/how-to/cel-derivation) · [故事与 What-If](https://evidence-modeling.github.io/Evidence/how-to/story-and-whatif) · [用 Evidence 驱动 AI Coding](https://evidence-modeling.github.io/Evidence/how-to/ai-coding-workflow) · [CI 门禁](https://evidence-modeling.github.io/Evidence/how-to/ci-gates) · [排错 FAQ](https://evidence-modeling.github.io/Evidence/how-to/troubleshooting)            |
| References           | [CLI](https://evidence-modeling.github.io/Evidence/en/reference/cli) · [DSL & Schema](https://evidence-modeling.github.io/Evidence/en/reference/dsl-schema) · [Shortcuts](https://evidence-modeling.github.io/Evidence/en/reference/desktop-shortcuts) · [Workspace](https://evidence-modeling.github.io/Evidence/en/reference/workspace-layout) · [MCP Tools](https://evidence-modeling.github.io/Evidence/en/reference/mcp-tools)                                                                                                                                                                                                                                      | [CLI](https://evidence-modeling.github.io/Evidence/reference/cli) · [DSL & Schema](https://evidence-modeling.github.io/Evidence/reference/dsl-schema) · [快捷键](https://evidence-modeling.github.io/Evidence/reference/desktop-shortcuts) · [工作区结构](https://evidence-modeling.github.io/Evidence/reference/workspace-layout) · [MCP 工具](https://evidence-modeling.github.io/Evidence/reference/mcp-tools)                                                                                                                                                                                                                                  |
| Architecture (C4)    | [Overview](https://evidence-modeling.github.io/Evidence/en/architecture/) · [Schema & IO](https://evidence-modeling.github.io/Evidence/en/architecture/schema-and-io) · [Model & CEL](https://evidence-modeling.github.io/Evidence/en/architecture/model-and-derivation) · [API Projection](https://evidence-modeling.github.io/Evidence/en/architecture/api-projection) · [Acceptance](https://evidence-modeling.github.io/Evidence/en/architecture/acceptance-and-gates) · [Living C4](https://evidence-modeling.github.io/Evidence/en/architecture/living-docs) · [Agent Harness](https://evidence-modeling.github.io/Evidence/en/architecture/agent-harness)         | [系统架构总览](https://evidence-modeling.github.io/Evidence/architecture/) · [Schema 与 IO](https://evidence-modeling.github.io/Evidence/architecture/schema-and-io) · [模型与 CEL](https://evidence-modeling.github.io/Evidence/architecture/model-and-derivation) · [OpenAPI 投影](https://evidence-modeling.github.io/Evidence/architecture/api-projection) · [验收与门禁](https://evidence-modeling.github.io/Evidence/architecture/acceptance-and-gates) · [Living C4 治理](https://evidence-modeling.github.io/Evidence/architecture/living-docs) · [Agent Harness](https://evidence-modeling.github.io/Evidence/architecture/agent-harness) |

![Evidence system context showing modelers, engineers, CI, and external systems](https://evidence-modeling.github.io/Evidence/diagrams/c4/static/en/index.png)

[Explore the English system context in LikeC4](https://evidence-modeling.github.io/Evidence/diagrams/c4/en/index.html#/view/index/)

### Repository Layout

```text
├── apps/
│   ├── cli/          # Unified `evidence` CLI (`check`, `story`, `export`, `test`, `diff`)
│   ├── desktop/      # Electron + React Flow modeling workbench
│   └── docs/         # Bilingual VitePress site (including bilingual C4 diagrams)
├── libs/             # Layered TypeScript libraries (see docs/architecture/ for C4 model)
├── examples.lock.json # Commits for the example repositories fetched into examples/
├── docs/             # LikeC4 single source of truth (docs/architecture/) & engineering specs
└── openwiki/         # Generated source-code architecture wiki
```

---

## Contributing & Community

- [Contributing Guide](CONTRIBUTING.en.md) ([中文](CONTRIBUTING.md)) · [Environment](ENVIRONMENT.md) · [Source Wiki](openwiki/quickstart.md) · [Agent Evals](libs/evidence-evals/README.md)
- [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security Policy](SECURITY.md) · [Support](SUPPORT.md)
- Released under the [MIT License](LICENSE).
