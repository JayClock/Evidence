# 产品路线图 / Roadmap

[中文](#当前能力与后续方向) · [English](#current-capabilities--upcoming-directions)

## 当前能力与后续方向

Evidence 已支持从业务原文起草模型、审阅假设和推演异常。团队可以从同一份模型导出 OpenAPI 3.1、实现任务和验收计划，用 `evidence impact` 分析变更影响，用 `evidence diff` 检查接口兼容性，再用 `evidence test` 验收 HTTP 服务。详见[用 Evidence 驱动 AI Coding](apps/docs/how-to/ai-coding-workflow.md)。

下一阶段优先让团队能按业务能力接手验收规格。开发者和外部编码助手从一张能力卡就能查到 HTTP 服务的验收条件、预期结果及其对应的规则和故事步骤。前端团队根据角色权限、字段责任与 HAL 链接，在产品仓库编写和运行界面测试。

**交接成功的标准**是业务规则变更后，新会话仅凭变更前后的交付物就能找出受影响的场景和验收条件，并用团队选定的工具复测，无需原对话或历史运行报告。

### 设计原则与范围

- 业务方确认规则。Evidence 从模型导出契约、验收条件和可执行计划。团队可以用自己的测试框架读取规格，也可以用 Evidence 的验证工具核对单次运行结果。
- 开发团队自行拆分和分配任务、跟踪进度、安排自测与 QA、管理环境和历史报告，并决定发布门禁与放行标准。
- 工作区支持本地离线建模和 Git 协作。团队自主选择编程语言、框架、数据库和编码助手。通用 Agent 编排和完整业务应用的代码生成交给下游工具。

### 如何跟踪进展

P0 至 P2 表示优先级。跟踪 Issue 记录范围、决策和验收标准。探索中的方向仍在收集场景，已规划的方向已有明确范围。开发中、暂停和已发布分别表示正在实施、暂缓推进和已有可用版本。具体交付以[版本记录](CHANGELOG.md)和发布说明为准。

[产品看板](https://github.com/users/JayClock/projects/2/views/1) · [开发任务](https://github.com/users/JayClock/projects/2/views/2) · [发布计划](https://github.com/users/JayClock/projects/2/views/3)

在[跟踪 Issue](https://github.com/evidence-modeling/Evidence/issues?q=is%3Aissue+label%3Aroadmap)中补充使用场景，或按[贡献指南](CONTRIBUTING.md)认领子任务。尚未建立 Issue 的方向保留在本页。

### P0 · 保障工作台可靠运行与安全升级

- **桌面会话可靠性与异常恢复** [#12](https://github.com/evidence-modeling/Evidence/issues/12)。在联调、AI 对话、审阅、保存和故事回放中切换目标、取消操作或断线时，旧回执不能覆盖新会话，已发送的写请求不得自动重放。保存失败时保留草稿，结果未知时提示用户核对后再恢复。
- **跨平台发布可靠性与升级保障** [#18](https://github.com/evidence-modeling/Evidence/issues/18)。在受支持的平台上用实际安装包验证新旧工作区的默认交付、桌面与 CLI 配套升级、HTTP 服务验收和下游 CI。演练发布中断与回退，保护用户文件，并公开迁移步骤、已验证范围和已知限制。

### P0 · 让团队独立使用业务规格

- **按业务能力交付验收条件** [#5](https://github.com/evidence-modeling/Evidence/issues/5)。按场景列出 HTTP 调用的前置条件、输入、操作和可观察的预期结果，覆盖正常与异常路径。每项条件都有稳定标识，可追溯到规则和故事步骤。标出缺少可验证条件的规则，支持离线读取和比较规格变更。
- **独立分发 MCP Server** [#6](https://github.com/evidence-modeling/Evidence/issues/6)。在没有桌面窗口的 IDE、终端或 CI 中，外部助手显式绑定工作区后即可读取模型和实现上下文。受控写入仍须通过 Schema 校验，并留下可审阅、可追溯的补丁记录。
- **按职责查阅业务约束与验收条件** [#7](https://github.com/evidence-modeling/Evidence/issues/7)。围绕同一业务场景，前端可查当前角色可用的操作、可读结果和字段要求，后端可查核算与拒绝规则，测试人员可查 HTTP 验收条件和规格缺口。分别说明能力依赖与场景所需的测试数据，供团队安排工作。

### P1 · 追踪业务决策与实现偏差

- **业务决策历史** [#8](https://github.com/evidence-modeling/Evidence/issues/8)。从一条规则回查当时的争议、备选方案与选择依据。规则修订后，可以定位受影响的故事、实现任务和验收义务。
- **对照业务约定与运行结果** [#9](https://github.com/evidence-modeling/Evidence/issues/9)。对照同一次调用的故事预期、服务端返回值和 HTTP 断言。指出核算偏差，无法关联时说明缺少哪项证据。结论仅适用于本次调用。
- **外部编码助手交接案例** [#10](https://github.com/evidence-modeling/Evidence/issues/10)。用[商品询价与订单签约](https://github.com/evidence-modeling/example-commodity-rfp)演示新会话如何独立读取验收规格。修改一条业务规则后，仅凭两版交付物定位受影响的条件，在授权测试部署上复现偏差、修复并复测。
- **OpenAPI 类型与场景回放** [#11](https://github.com/evidence-modeling/Evidence/issues/11)。按需从 OpenAPI 3.1 导出 TypeScript 类型，按同版 HTTP 验收计划发布可供本地 HTTP 和 MSW 回放的场景。用[采购案例](apps/docs/guide/examples.md#采购签约与场景回放)检查只读总价、`422` 禁填和 `409` 重复请款。`evidence export --verify` 核验产物，服务验收只认可真实测试部署。

### P2 · 简化下游工程起步

- **SQL DDL 投影**。从已审阅的模型生成数据库结构草稿。表、字段和约束可与模型实体、属性及字段来源规则双向追溯。
- **多语言服务端路由骨架**。按已发布的 OpenAPI 契约与业务拓扑生成路由和 DTO。不同语言的实现补齐持久化与业务逻辑后，应通过同一套 HTTP 黑盒验收。

欢迎提交[功能建议](https://github.com/evidence-modeling/Evidence/issues/new?template=feature_request.yml)，说明你的业务场景和交付限制。

---

## Current Capabilities & Upcoming Directions

Evidence supports drafting models from business text, reviewing assumptions and simulating exceptions. Teams can export OpenAPI 3.1, implementation tasks and acceptance plans from one model, assess changes with `evidence impact`, check API compatibility with `evidence diff` and verify the HTTP service with `evidence test`. See the [AI coding workflow](apps/docs/en/how-to/ai-coding-workflow.md).

Our next priority is handing off acceptance criteria by business capability. A developer or coding agent should be able to open one capability card, identify HTTP service acceptance criteria and trace expected outcomes to the relevant rules and story steps. Frontend teams use role permissions, field ownership and HAL links to write and run UI tests in their product repository.

**A successful handoff** lets a fresh session identify affected scenarios and criteria from the deliverables before and after a rule change, then rerun checks with the team's chosen tools. It requires no previous conversation or run history.

### Design principles and scope

- Business stakeholders confirm the rules. Evidence derives contracts, acceptance criteria and executable plans from the model. Teams can read the specifications with their own test frameworks or use Evidence validators to check individual runs.
- Development teams break down and assign work, track progress, organize developer testing and QA, manage environments and report history, and decide release gates and approvals.
- Teams can model offline, collaborate through Git and choose their own languages, frameworks, databases and coding agents. Downstream tools handle general agent orchestration and generation of complete business applications.

### Tracking progress

P0 through P2 indicate priority. Tracking issues record scope, decisions and acceptance criteria. Exploring means we are collecting scenarios. Planned means the scope is defined. In Progress, Paused and Shipped indicate active work, work on hold and availability in a release. See the [changelog](CHANGELOG.md) and release notes for what shipped.

[Product Roadmap](https://github.com/users/JayClock/projects/2/views/1) · [Development Board](https://github.com/users/JayClock/projects/2/views/2) · [Release Planning](https://github.com/users/JayClock/projects/2/views/3)

Add a scenario to a [tracking issue](https://github.com/evidence-modeling/Evidence/issues?q=is%3Aissue+label%3Aroadmap) or follow the [contribution guide](CONTRIBUTING.en.md) to pick up a sub-issue. Early ideas can stay on this page until they need a tracking issue.

### P0 · Keep desktop sessions reliable and upgrades safe

- **Reliable desktop sessions and recovery** [#12](https://github.com/evidence-modeling/Evidence/issues/12). Switching targets, cancelling or disconnecting during debugging, AI conversations, review, saving or story playback must never let stale results affect a new session or automatically replay writes. Preserve drafts after a failed save and prompt users to check uncertain outcomes before resuming.
- **Cross-platform release readiness and upgrade safety** [#18](https://github.com/evidence-modeling/Evidence/issues/18). Test installed builds on supported platforms with new and existing workspaces. Verify default deliverables, paired desktop and CLI upgrades, HTTP service acceptance, and downstream CI. Rehearse interrupted releases and rollback, protect user files and publish migration steps, verified scope and known limitations.

### P0 · Help teams use business specifications independently

- **Acceptance criteria by capability** [#5](https://github.com/evidence-modeling/Evidence/issues/5). For each scenario, list preconditions, inputs, actions and observable outcomes for HTTP calls, including success and rejection paths. Give each criterion a stable ID and trace it to rules and story steps. Flag rules without verifiable criteria and support offline use and comparison across revisions.
- **Standalone MCP server** [#6](https://github.com/evidence-modeling/Evidence/issues/6). Let external agents explicitly bind a workspace and read the model and implementation context from an IDE, terminal or CI without a desktop window. Guarded writes must still pass schema validation and produce reviewable, traceable patches.
- **Business constraints and acceptance criteria by role** [#7](https://github.com/evidence-modeling/Evidence/issues/7). For the same scenario, show frontend developers which actions and results their role can access and which fields they supply, backend developers calculation and rejection rules, and testers HTTP acceptance criteria and specification gaps. Distinguish capability dependencies from test data prerequisites so teams can plan their work.

### P1 · Trace decisions and identify implementation gaps

- **Business decision history** [#8](https://github.com/evidence-modeling/Evidence/issues/8). Trace a rule back to the original disagreement, alternatives and rationale. When the rule changes, identify affected stories, implementation tasks and acceptance obligations.
- **Expected and observed behavior** [#9](https://github.com/evidence-modeling/Evidence/issues/9). Compare story expectations, service responses and HTTP assertions for a single invocation. Identify calculation errors and explain any missing or unmatched evidence. Limit the conclusion to that invocation.
- **External coding agent handoff example** [#10](https://github.com/evidence-modeling/Evidence/issues/10). Use the [commodity procurement example](https://github.com/evidence-modeling/example-commodity-rfp) to show how a fresh session can read the acceptance specification independently. After a rule changes, identify affected criteria from the two sets of deliverables alone, then reproduce the discrepancy, fix it and rerun checks on an authorized test deployment.
- **OpenAPI types and scenario replay** [#11](https://github.com/evidence-modeling/Evidence/issues/11). Opt into TypeScript types from OpenAPI 3.1 and local HTTP or MSW replay from the matching HTTP acceptance plan. The [procurement example](apps/docs/en/guide/examples.md#procurement-with-typescript-http-and-msw) covers the read-only total, `422` forbidden input and `409` duplicate billing. Use `evidence export --verify` to check the publication. Service acceptance requires a real test deployment.

### P2 · Simplify downstream implementation

- **SQL DDL projection**. Generate a draft database schema from a reviewed model. Support tracing in both directions between tables, columns and constraints and the corresponding model entities, attributes and field source rules.
- **Server route scaffolds for multiple languages**. Generate routes and DTOs from the published OpenAPI contract and business topology. Once teams add persistence and business logic, implementations in different languages should pass the same black-box HTTP acceptance suite.

Share your scenario and delivery constraints in a [feature request](https://github.com/evidence-modeling/Evidence/issues/new?template=feature_request.yml).
