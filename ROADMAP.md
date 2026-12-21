# 产品路线图 / Roadmap

[中文](#当前能力与后续方向) · [English](#current-capabilities--upcoming-directions)

## 当前能力与后续方向

Evidence 已支持从业务原文起草模型、审阅假设和推演异常。团队可以从同一份模型导出 OpenAPI 3.1、实现任务和验收计划，用 `evidence impact` 分析变更影响，用 `evidence diff` 检查接口兼容性，再分别验收 HTTP 服务和 Web 客户端。详见[用 Evidence 驱动 AI Coding](apps/docs/how-to/ai-coding-workflow.md)。

下一阶段优先解决交接问题。换一位开发者或开启新的 AI 会话后，接手者应能直接看出哪些业务约定已经验证、哪些仍有偏差、下一步可以做什么。业务方裁决规则，团队和外部编码助手组织实现，Evidence 提供契约和独立验收依据。

以下方向均在探索中。P0 至 P2 表示优先级，具体交付范围和时间以[版本记录](CHANGELOG.md)和发布说明为准。

### P0 · 让团队接手当前交付

- **按业务能力汇总验收证据**。从一张能力卡分别查看服务端和客户端的通过、失败和缺失项，追溯到对应的故事步骤与运行报告。明确区分开发者自报的进度和实际验收结果。模型变更后，标出不再适用的回执，避免用旧结果放行。
- **独立分发 MCP Server**。在没有桌面窗口的 IDE、终端或 CI 中，外部助手显式绑定工作区后即可读取模型和实现上下文。受控写入仍须通过 Schema 校验，并留下可审阅、可追溯的补丁记录。
- **按职责推荐下一项任务**。结合实现计划、任务依赖和验收结果，列出前端、后端和测试人员可领取的任务。前置未满足时说明阻塞原因，验收失败时给出对应任务与复测入口。

### P1 · 追踪业务决策与实现偏差

- **业务决策历史**。从一条规则回查当时的争议、备选方案与选择依据。规则修订后，可以定位受影响的故事、实现任务和验收义务。
- **对照业务约定与运行结果**。按同一次业务调用并排展示预期值、服务端返回值和客户端可见值。能区分核算错误、展示错误和缺少观察证据。
- **外部编码助手交接案例**。用[商品询价与订单签约](examples/commodity-rfp/README.md)演示前后端分工、独立验收和失败修复。修改一条业务规则后，让新会话仅凭工作区交付物和验证报告找到受影响的任务并完成复测，无需原会话记录。
- **OpenAPI 类型与 Mock 服务生成**。从已审阅的 OpenAPI 3.1 契约和故事样例生成前后端类型与本地 Mock 服务，保留只读派生字段和 `422`、`409` 等错误场景。通过 `evidence export --verify` 检查生成物是否同步。

### P2 · 简化下游工程起步

- **SQL DDL 投影**。从已审阅的模型生成数据库结构草稿。表、字段和约束可与模型实体、属性及字段来源规则双向追溯。
- **多语言服务端路由骨架**。按已发布的 OpenAPI 契约与业务拓扑生成路由和 DTO。不同语言的实现补齐持久化与业务逻辑后，应通过同一套 HTTP 黑盒验收。

欢迎提交[功能建议](https://github.com/JayClock/Evidence/issues/new?template=feature_request.yml)，说明你的业务场景和交付限制。

---

## Current Capabilities & Upcoming Directions

Evidence supports drafting models from business text, reviewing assumptions and simulating exceptions. Teams can export OpenAPI 3.1, implementation tasks and acceptance plans from one model, assess changes with `evidence impact`, check API compatibility with `evidence diff` and verify the HTTP service and Web client independently. See the [AI coding workflow](apps/docs/en/how-to/ai-coding-workflow.md).

Our next priority is handoff. A developer or coding agent starting a fresh session should be able to see which business rules have been verified, where the software diverges and what to do next. Business stakeholders decide the rules. Teams and external coding agents organize implementation. Evidence supplies the contract and independent acceptance criteria.

All directions below are exploratory. P0 through P2 indicate priority. See the [changelog](CHANGELOG.md) and release notes for delivery scope and timing.

### P0 · Help teams pick up work in progress

- **Acceptance evidence by capability**. Show passed, failed and missing checks separately for the service and client on each capability card. Link each result to its story step and run report. Distinguish self-reported progress from verified outcomes. Flag results that no longer apply after a model change and exclude them from approval decisions.
- **Standalone MCP server**. Let external agents explicitly bind a workspace and read the model and implementation context from an IDE, terminal or CI without a desktop window. Guarded writes must still pass schema validation and produce reviewable, traceable patches.
- **Next tasks by role**. Use the implementation plan, dependencies and acceptance results to list ready tasks for frontend, backend and testing roles. Explain unmet prerequisites and link failed checks to the relevant tasks and rerun instructions.

### P1 · Trace decisions and identify implementation gaps

- **Business decision history**. Trace a rule back to the original disagreement, alternatives and rationale. When the rule changes, identify affected stories, implementation tasks and acceptance obligations.
- **Expected and observed behavior**. Compare the expected value, service response and user-visible value for the same operation occurrence. Distinguish calculation errors, display errors and missing observations.
- **External coding agent handoff example**. Use the [commodity procurement example](examples/commodity-rfp/README.md) to demonstrate frontend and backend collaboration, independent acceptance and fixes. After a rule changes, a fresh session should identify affected tasks and rerun checks using only workspace deliverables and verification reports, without the original conversation.
- **OpenAPI types and mock services**. Generate frontend and backend types and a local mock service from reviewed OpenAPI 3.1 contracts and story examples. Preserve read-only derived fields and error cases such as `422` and `409`. Detect stale outputs with `evidence export --verify`.

### P2 · Simplify downstream implementation

- **SQL DDL projection**. Generate a draft database schema from a reviewed model. Support tracing in both directions between tables, columns and constraints and the corresponding model entities, attributes and field source rules.
- **Server route scaffolds for multiple languages**. Generate routes and DTOs from the published OpenAPI contract and business topology. Once teams add persistence and business logic, implementations in different languages should pass the same black-box HTTP acceptance suite.

Share your scenario and delivery constraints in a [feature request](https://github.com/JayClock/Evidence/issues/new?template=feature_request.yml).
