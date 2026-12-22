# 产品路线图 / Roadmap

[中文](#当前能力与后续方向) · [English](#current-capabilities--upcoming-directions)

## 当前能力与后续方向

Evidence 已支持从业务原文起草模型、审阅假设和推演异常。团队可以从同一份模型导出 OpenAPI 3.1、实现任务和验收计划，用 `evidence impact` 分析变更影响，用 `evidence diff` 检查接口兼容性，再用 `evidence test` 验收 HTTP 服务。详见[用 Evidence 驱动 AI Coding](apps/docs/how-to/ai-coding-workflow.md)。

下一阶段优先解决交接问题。换一位开发者或开启新的 AI 会话后，接手者应能直接看出哪些业务约定已经验证、哪些仍有偏差、下一步可以做什么。业务方裁决规则，团队和外部编码助手组织实现，Evidence 提供契约和独立验收依据。

**交接成功的标准**是新会话无需读取原对话，就能在业务规则变更后找出受影响的任务、识别失效证据，并在授权测试部署上复测。前端团队根据角色、字段责任与 HAL 关系在产品仓库编写自己的测试。

### 设计原则与范围

- 业务方确认规则。模型、契约和独立验收结果之间可以相互追溯。
- 工作区支持本地离线建模和 Git 协作。团队自主选择编程语言、框架、数据库和编码助手。
- 通用 Agent 编排、项目管理和完整业务应用的代码生成交给下游工具。

### 如何跟踪进展

P0 至 P2 表示优先级。跟踪 Issue 记录范围、决策和验收标准。探索中的方向仍在收集场景，已规划的方向已有明确范围。开发中、暂停和已发布分别表示正在实施、暂缓推进和已有可用版本。具体交付以[版本记录](CHANGELOG.md)和发布说明为准。

[产品看板](https://github.com/users/JayClock/projects/2/views/1) · [开发任务](https://github.com/users/JayClock/projects/2/views/2) · [发布计划](https://github.com/users/JayClock/projects/2/views/3)

在[跟踪 Issue](https://github.com/JayClock/Evidence/issues?q=is%3Aissue+label%3Aroadmap)中补充使用场景，或按[贡献指南](CONTRIBUTING.md)认领子任务。尚未建立 Issue 的方向保留在本页。

### P0 · 保障工作台可靠运行与安全升级

- **桌面会话可靠性与异常恢复** [#12](https://github.com/JayClock/Evidence/issues/12)。在联调、AI 对话、审阅、保存和故事回放中切换目标、取消操作或断线时，旧回执不能覆盖新会话，已发送的写请求不得自动重放。保存失败时保留草稿，结果未知时提示用户核对后再恢复。
- **跨平台发布可靠性与升级保障** [#18](https://github.com/JayClock/Evidence/issues/18)。在受支持的平台上用实际安装包验证新旧工作区的默认交付、桌面与 CLI 配套升级、HTTP 服务验收和下游 CI。演练发布中断与回退，保护用户文件，并公开迁移步骤、已验证范围和已知限制。

### P0 · 让团队接手当前交付

- **按业务能力汇总验收证据** [#5](https://github.com/JayClock/Evidence/issues/5)。从一张能力卡查看 HTTP 检查的通过、失败和缺失项，追溯到对应的故事步骤与运行报告。明确区分开发者自报的进度和实际验收结果。模型变更后，标出不再适用的回执，避免用旧结果放行。
- **独立分发 MCP Server** [#6](https://github.com/JayClock/Evidence/issues/6)。在没有桌面窗口的 IDE、终端或 CI 中，外部助手显式绑定工作区后即可读取模型和实现上下文。受控写入仍须通过 Schema 校验，并留下可审阅、可追溯的补丁记录。
- **按职责推荐下一项任务** [#7](https://github.com/JayClock/Evidence/issues/7)。结合实现计划、任务依赖和验收结果，列出前端、后端和测试人员可领取的任务。前端可查当前角色有权读取的业务结果。前置未满足时说明阻塞原因，服务验收失败时给出对应任务与复测入口。

### P1 · 追踪业务决策与实现偏差

- **业务决策历史** [#8](https://github.com/JayClock/Evidence/issues/8)。从一条规则回查当时的争议、备选方案与选择依据。规则修订后，可以定位受影响的故事、实现任务和验收义务。
- **对照业务约定与运行结果** [#9](https://github.com/JayClock/Evidence/issues/9)。按同一次业务调用对照故事预期、服务端返回值和 HTTP 断言，区分核算错误与证据缺失。
- **外部编码助手交接案例** [#10](https://github.com/JayClock/Evidence/issues/10)。用[商品询价与订单签约](examples/commodity-rfp/README.md)演示前后端分工、HTTP 服务验收和失败修复。修改一条业务规则后，让新会话仅凭工作区交付物和验证报告找到受影响的任务并完成复测，无需原会话记录。
- **OpenAPI 类型与 Mock 服务生成** [#11](https://github.com/JayClock/Evidence/issues/11)。从已审阅的 OpenAPI 3.1 契约和故事样例生成前后端类型与本地 Mock 服务，保留只读派生字段和 `422`、`409` 等错误场景。通过 `evidence export --verify` 检查生成物是否同步。

### P2 · 简化下游工程起步

- **SQL DDL 投影**。从已审阅的模型生成数据库结构草稿。表、字段和约束可与模型实体、属性及字段来源规则双向追溯。
- **多语言服务端路由骨架**。按已发布的 OpenAPI 契约与业务拓扑生成路由和 DTO。不同语言的实现补齐持久化与业务逻辑后，应通过同一套 HTTP 黑盒验收。

欢迎提交[功能建议](https://github.com/JayClock/Evidence/issues/new?template=feature_request.yml)，说明你的业务场景和交付限制。

---

## Current Capabilities & Upcoming Directions

Evidence supports drafting models from business text, reviewing assumptions and simulating exceptions. Teams can export OpenAPI 3.1, implementation tasks and acceptance plans from one model, assess changes with `evidence impact`, check API compatibility with `evidence diff` and verify the HTTP service with `evidence test`. See the [AI coding workflow](apps/docs/en/how-to/ai-coding-workflow.md).

Our next priority is handoff. A developer or coding agent starting a fresh session should be able to see which business rules have been verified, where the software diverges and what to do next. Business stakeholders decide the rules. Teams and external coding agents organize implementation. Evidence supplies the contract and independent acceptance criteria.

**A successful handoff** lets a fresh session identify affected tasks and stale evidence after a rule change, then rerun checks on an authorized test deployment without reading the original conversation. Frontend teams use roles, field ownership and HAL links to write tests in their product repository.

### Design principles and scope

- Business stakeholders confirm the rules. Models, contracts and independent acceptance results must be traceable to one another.
- Teams can model offline, collaborate through Git and choose their own languages, frameworks, databases and coding agents.
- Downstream tools handle general agent orchestration, project management and generation of complete business applications.

### Tracking progress

P0 through P2 indicate priority. Tracking issues record scope, decisions and acceptance criteria. Exploring means we are collecting scenarios. Planned means the scope is defined. In Progress, Paused and Shipped indicate active work, work on hold and availability in a release. See the [changelog](CHANGELOG.md) and release notes for what shipped.

[Product Roadmap](https://github.com/users/JayClock/projects/2/views/1) · [Development Board](https://github.com/users/JayClock/projects/2/views/2) · [Release Planning](https://github.com/users/JayClock/projects/2/views/3)

Add a scenario to a [tracking issue](https://github.com/JayClock/Evidence/issues?q=is%3Aissue+label%3Aroadmap) or follow the [contribution guide](CONTRIBUTING.en.md) to pick up a sub-issue. Early ideas can stay on this page until they need a tracking issue.

### P0 · Keep desktop sessions reliable and upgrades safe

- **Reliable desktop sessions and recovery** [#12](https://github.com/JayClock/Evidence/issues/12). Switching targets, cancelling or disconnecting during debugging, AI conversations, review, saving or story playback must never let stale results affect a new session or automatically replay writes. Preserve drafts after a failed save and prompt users to check uncertain outcomes before resuming.
- **Cross-platform release readiness and upgrade safety** [#18](https://github.com/JayClock/Evidence/issues/18). Test installed builds on supported platforms with new and existing workspaces. Verify default deliverables, paired desktop and CLI upgrades, HTTP service acceptance, and downstream CI. Rehearse interrupted releases and rollback, protect user files and publish migration steps, verified scope and known limitations.

### P0 · Help teams pick up work in progress

- **Acceptance evidence by capability** [#5](https://github.com/JayClock/Evidence/issues/5). Show passed, failed and missing HTTP checks on each capability card. Link each result to its story step and run report. Distinguish self-reported progress from verified outcomes. Flag results that no longer apply after a model change and exclude them from approval decisions.
- **Standalone MCP server** [#6](https://github.com/JayClock/Evidence/issues/6). Let external agents explicitly bind a workspace and read the model and implementation context from an IDE, terminal or CI without a desktop window. Guarded writes must still pass schema validation and produce reviewable, traceable patches.
- **Next tasks by role** [#7](https://github.com/JayClock/Evidence/issues/7). Use the implementation plan, dependencies and acceptance results to list ready tasks for frontend, backend and testing roles. Show frontend teams which results the current role can read. Explain unmet prerequisites and link failed service checks to the relevant tasks and rerun instructions.

### P1 · Trace decisions and identify implementation gaps

- **Business decision history** [#8](https://github.com/JayClock/Evidence/issues/8). Trace a rule back to the original disagreement, alternatives and rationale. When the rule changes, identify affected stories, implementation tasks and acceptance obligations.
- **Expected and observed behavior** [#9](https://github.com/JayClock/Evidence/issues/9). Compare story expectations, service responses and HTTP assertions for the same operation occurrence. Distinguish calculation errors from missing evidence.
- **External coding agent handoff example** [#10](https://github.com/JayClock/Evidence/issues/10). Use the [commodity procurement example](examples/commodity-rfp/README.md) to demonstrate frontend and backend collaboration, HTTP service acceptance and fixes. After a rule changes, a fresh session should identify affected tasks and rerun checks using only workspace deliverables and verification reports, without the original conversation.
- **OpenAPI types and mock services** [#11](https://github.com/JayClock/Evidence/issues/11). Generate frontend and backend types and a local mock service from reviewed OpenAPI 3.1 contracts and story examples. Preserve read-only derived fields and error cases such as `422` and `409`. Detect stale outputs with `evidence export --verify`.

### P2 · Simplify downstream implementation

- **SQL DDL projection**. Generate a draft database schema from a reviewed model. Support tracing in both directions between tables, columns and constraints and the corresponding model entities, attributes and field source rules.
- **Server route scaffolds for multiple languages**. Generate routes and DTOs from the published OpenAPI contract and business topology. Once teams add persistence and business logic, implementations in different languages should pass the same black-box HTTP acceptance suite.

Share your scenario and delivery constraints in a [feature request](https://github.com/JayClock/Evidence/issues/new?template=feature_request.yml).
