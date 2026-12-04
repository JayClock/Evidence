# 产品路线图 / Roadmap

[中文](#当前能力与后续方向) · [English](#current-capabilities--upcoming-directions)

## 当前能力与后续方向

Evidence Framework 目前已支持：从业务原文起草履约建模法模型、在桌面端按轮审阅（保留/撤回）与 What-If 异常推演、投影 OpenAPI 3.1 契约，以及运行黑盒 HTTP 验收与 `oasdiff` 契约兼容性检查。

以下是正在讨论的产品探索方向（具体交付范围与时间以对应版本发布说明为准，详见 [CHANGELOG.md](CHANGELOG.md)）：

| 方向                     | 解决的核心问题                                                         | 可验证的验收目标                                                           | 状态   |
| ------------------------ | ---------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------ |
| **SQL DDL 投影**         | 从已审阅的履约模型生成可读的数据库结构草稿，衔接持久化设计。           | 生成的每张表、字段与约束均可双向溯源至模型实体、属性及字段来源规则。       | 探索中 |
| **多语言服务端路由骨架** | 根据已发布的 OpenAPI 契约与部署单元，生成不同语言栈的路由与 DTO 起点。 | 实现方只需补齐业务逻辑，即可直接通过现有的黑盒 HTTP 验收套件。             | 探索中 |
| **独立 MCP Server 分发** | 在无桌面窗口的 CI 或纯终端/IDE 环境中直接挂载模型读取与受控算子。      | 外部编码助手显式绑定目标工作区后，每次写入仍产生可审阅、可追溯的补丁记录。 | 探索中 |

有具体业务场景或限制需要补充时，欢迎提交 [功能建议](https://github.com/JayClock/Evidence/issues/new?template=feature_request.yml)。

---

## Current Capabilities & Upcoming Directions

Evidence Framework currently supports AI-assisted model drafting from business text, turn-based canvas review and What-If breach simulation, OpenAPI 3.1 contract projection, black-box HTTP acceptance testing, and `oasdiff` compatibility checks.

The table below outlines active exploration areas. Committed delivery scopes are documented in [CHANGELOG.md](CHANGELOG.md) and release notes.

| Direction                              | User Goal                                                                                            | Acceptance Criteria                                                                                         | Status    |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------- |
| **SQL DDL Projection**                 | Derive readable relational schema drafts directly from reviewed domain models.                       | Every generated table, column, and constraint traces cleanly back to model entities and key-data rules.     | Exploring |
| **Multi-Language Route Scaffolds**     | Bootstrap backend controllers and DTOs aligned with released OpenAPI contracts and deployment units. | Implementers fill in business persistence/logic and pass the exported HTTP acceptance suite immediately.    | Exploring |
| **Standalone MCP Server Distribution** | Expose read and guarded model-mutation tools outside the Electron window (headless IDE/CI).          | Coding agents target an explicit workspace while preserving schema validation and reviewable patch records. | Exploring |

Have a concrete scenario or constraint? Open a [Feature Request](https://github.com/JayClock/Evidence/issues/new?template=feature_request.yml).
