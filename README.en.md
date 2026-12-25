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

Download the installer and SHA-256 checksum for your platform from [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases). You can also start the desktop from source with Node.js 22.22.2 or newer in the 22.x line and pnpm 12.16.1.

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install
pnpm desktop
```

1. From the home screen, create a project from the **Procurement** template or use **Open Local Project** (`Cmd/Ctrl+O`) to open a folder containing `.evidence/`.
2. Press `Cmd/Ctrl+3` to open **Business Flows**, select a story and play its simulation.
3. Read a step’s inputs, computed fields and supporting evidence. Open the Delivery Center to review the projected contract and acceptance plan.
4. Paste your business text on the home screen and start AI drafting. Follow progress in the conversation, open a story to check business state changes and pending decisions, or restore a checkpoint before saving the draft locally.
5. To record an earlier event, select the original document and tell the assistant which story to update, which dates are known, and which times it may simulate. After saving, open that story to check the new steps and replay result.

| Assistant                   | How to Connect                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Built-in Pi**             | Select a provider and model, or add a local OpenAI-compatible endpoint such as Ollama (`http://127.0.0.1:11434/v1`) without an API key.  |
| **Local ACP CLI**           | Install and authenticate `claude-agent-acp`, `codex-acp`, or `opencode acp`, test the handshake in Settings, and enable the preset.      |
| **Cursor / Claude Desktop** | Open the editor, choose **文件 → 注册或更新 MCP 客户端…**, confirm registration and reload the client. Repeat after restarting Evidence. |

### Option 2: Run the CLI Loop in Your Terminal

Install the CLI and run these commands from a workspace containing `.evidence/model/`, such as a project saved from the desktop’s built-in procurement template.

```sh
npm install -g @evidence-modeling/cli@next
evidence --version
evidence check
evidence story
evidence export
evidence export --verify
```

After editing the model, regenerate deliverables with `evidence export` and review them with `git diff`. A full export publishes stories and journeys in `.evidence/stories/stories.json`, with input digests and scope in `.evidence/markdown.json`. Run `evidence render` from the workspace to regenerate Markdown from the published JSON. To regenerate one redacted report, run `evidence render --report <stage>`.

If `export --verify` reports a missing published `openapi.json`, run a full export from the original model. The CLI restores the contract only if it can reproduce the recorded digest. If the model has changed, restore the previous contract from version control before reviewing changes.

Generated GitHub Actions workflows install the exact CLI version committed in the business repository’s `.evidence-cli-version`. Use `evidence export --github-only` to refresh the workflows. [CI gates and authorization inputs](https://evidence-modeling.github.io/Evidence/en/how-to/ci-gates)

### Try signing before backend deployment

Enable the development targets you need under `delivery.development` in `.evidence/config.json`, then run `evidence export` from the workspace. [Optional development outputs](apps/docs/en/reference/workspace-layout.md#optional-development-outputs)

Follow the [procurement walkthrough](apps/docs/en/guide/examples.md#procurement-with-typescript-http-and-msw) to use `delivery/development/types/api.d.ts` and replay the 4,500 order and the `422` rejection for a supplied total over HTTP or MSW. OpenAPI defines the types. The matching acceptance plan supplies the sequence and example facts. Stop replay and switch to the test service’s address and credentials for acceptance. Responses marked `X-Evidence-Mock: 1` fail service verification. [Re-export older plans](apps/docs/en/reference/workspace-layout.md#migrate-an-existing-workspace) even with generation disabled.

### Run Black-Box HTTP Acceptance

For the complete application and its service and browser acceptance, use the instructions in the [procurement README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme).

For your own service, enter the workspace root and run `evidence test --target "$TEST_URL"` with its test credentials. Start at `.evidence/INDEX.md` for the implementation tasks and acceptance plan.

---

## Compare Normal & Breach Outcomes in One Model

In the freight dispatch example, unloading receipts in the transport contract drive settlement and invoicing across contract boundaries:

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

Browse the independent model repositories in the [example index](docs/examples.en.md). Follow each repository’s README to download, run and verify its examples.

| Level                                                      | Example                                                                                                                           | Patterns Demonstrated                                                                                                                                                                       |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **L1 · Starter**                                           | [Commodity RFP & Order](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557) | Dual signing entry points (quoted vs. direct), CEL total derivation, HTTP 422 override rejection                                                                                            |
| **L2 · Time Windows**                                      | [Venue Booking & Cancellation](https://github.com/evidence-modeling/example-venue-booking-cancellation)                           | Tiered refunds at 72 and 24 hours, no cancellation after check-in, and upgrades with compensation for overbooking.                                                                          |
| **L2 · 1-to-Many**                                         | [Sprint Delivery](https://github.com/evidence-modeling/example-sprint-delivery)                                                   | Single backlog confirmation linked to multiple user story confirmations with uniqueness rules                                                                                               |
| **L2 · Many-to-1**                                         | [Sales Performance Agreement](https://github.com/evidence-modeling/example-performance-agreement)                                 | One key account signing receipt counts toward both quarterly and annual sales KPIs. Locking the quarter before review returns HTTP 409.                                                     |
| **L2 · Rule Counterexamples**                              | [Website Redesign and Source Files](https://github.com/evidence-modeling/example-network)                                         | Check deposit, approval and final payment requirements and the limit of two free revisions across a 17-step journey.                                                                        |
| **L2 · Usage Billing**                                     | [SaaS Usage Billing](https://github.com/evidence-modeling/example-saas-usage-billing)                                             | Aggregate usage by cycle, price tiered overage, suspend delinquent accounts, and resume after payment.                                                                                      |
| **L3 · Evidence Review**                                   | [Insurance Claims](https://github.com/evidence-modeling/example-insurance-claim)                                                  | Cross-check reports, assessments, and invoices, calculate capped payouts and reconsider denied claims after supplementation.                                                                |
| **L3 · Multi-Contract Collaboration & Evidence Role-Play** | [Column Subscription Ecosystem](https://github.com/evidence-modeling/example-column-subscription)                                 | Decoupled `role.payment-proof` via `plays_role` across third-party & prepaid channels; `pre_contract` sample threshold, royalty settlement, editor review & discontinuation breach boundary |
| **L3 · Shared Subject & Roles**                            | [Video VIP Membership](https://github.com/evidence-modeling/example-video-vip-membership)                                         | Shared plan subject matter, `Party → role.party` & `Evidence → role.evidence` multi-period renewal, and cooling-off refund branch                                                           |
| **L3 · Cross-Contract Settlement**                         | [Freight Dispatch](https://github.com/evidence-modeling/example-freight-dispatch)                                                 | Direct cross-contract unloading & sign-off references driving tiered late-delivery deductions                                                                                               |
| **L3 · Multi-Channel Negotiation**                         | [Multi-Channel Retail](https://github.com/evidence-modeling/example-multi-channel-retail)                                         | Multi-SKU pricing, B2B counteroffers, a shared purchase order, overdue refunds and HTTP 422 override rejection                                                                              |
| **L3 · Domain Aggregates and Cross-Context Journeys**      | [Home Renovation Bidding and Delivery](https://github.com/evidence-modeling/example-home-renovation)                              | Start a design tender from the property URI, then sign and accept the winning proposal with owner-scoped writes and aggregate ETags.                                                        |
| **L3 · Async Testing**                                     | [Third-Party Testing Commission](https://github.com/evidence-modeling/example-lab-testing-commission)                             | Qualification and custody gates, delegated callbacks and result polling, and retesting tied to the original sample.                                                                         |
| **L4 · Multi-Party Settlement**                            | [Prescription Transfer & Coverage](https://github.com/evidence-modeling/example-outpatient-dispensing)                            | Trace an external prescription across three agreements. Reuse the insurer’s decision as proof of the fund share and verify the personal balance before dispensing.                          |

## Engineering Workflows

- The ingestion playground provides public contract clauses, a service blueprint and a spoken requirement for drafting practice. [Ingestion playground README](https://github.com/evidence-modeling/example-ingestion-playground#readme)
- Order evolution compares `v1` with `v2` and exercises regression and Definition of Done gates. [Order evolution README](https://github.com/evidence-modeling/example-order-evolution#readme)
- Scoped freight acceptance checks settlement with a waybill dependency on a separate HTTP endpoint. [Freight dispatch README](https://github.com/evidence-modeling/example-freight-dispatch#readme)
- The complete procurement application provides the service and browser acceptance entry point. [Procurement README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme)

For order evolution and freight acceptance, use Node.js 22.22.2 or newer in the 22.x line. From each example repository root, run `scripts/install-evidence` and `scripts/evidence --version`. The output must match `evidence/<version>` for the exact version in the root `.evidence-cli-version`. Follow the example’s README for its commands and test setup.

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
├── docs/             # LikeC4 single source of truth (docs/architecture/) & engineering specs
└── openwiki/         # Generated source-code architecture wiki
```

---

## Contributing & Community

- [Contributing Guide](CONTRIBUTING.en.md) ([中文](CONTRIBUTING.md)) · [Environment](ENVIRONMENT.md) · [Source Wiki](openwiki/quickstart.md) · [Agent Evals](libs/evidence-evals/README.md)
- [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security Policy](SECURITY.md) · [Support](SUPPORT.md)
- Released under the [MIT License](LICENSE).
