---
title: Evidence CLI 命令与参数
description: Evidence CLI 建模、推演、交付、HTTP 验收和本地 AI 服务命令参考。
docType: reference
nxProjects:
  - cli
nxTargets:
  - cli:build
  - cli:test
covers:
  - apps/cli/src/router.ts
  - apps/cli/src/commands/*.ts
---

# Evidence CLI 命令与参数

通过 [npm 安装 CLI](../guide/installation) 后，在业务仓库运行 `evidence --help` 或 `evidence --version`。下文的源码示例使用 `pnpm evidence`；使用已安装的 CLI 时，将它替换为 `evidence`。

下文命令用到 `examples/` 时，先在 Evidence 根目录运行 `pnpm examples:fetch`。若已单独下载[示例](../guide/examples)，用 `--workspace` 指向包含 `.evidence/` 的目录。

## 全局选项

- `--workspace <dir>`：指定包含 `.evidence/` 的业务工作区根目录；省略时从当前工作目录向上自动发现。
- `--help` / `help`：输出命令用法与可用选项。
- `--version`：按 `evidence/<版本号>` 格式打印当前安装的 CLI 版本。

> [!NOTE]
> 命令成功时返回 `0`，错误或门禁阻断时返回 `1`。`test` 和 `verify` 按验证策略决定能否继续，允许的零执行或 DoD pending 也可返回 `0`。验收结果以报告为准。

## 命令总览

| 命令                   | 参数概览                                                                | 用途                                                                    |
| ---------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `init`                 | `--name <name>`、`--no-github`                                          | 在现有空目录初始化 `.evidence/` 工作区（若目录已初始化则报错）。        |
| `check`                | `--scope <id>`（可重复）、`--json`、`--strict`                          | 内存中运行静态模型一致性与指定上下文责任范围检查。                      |
| `story`                | `--flow <id>`、`--format markdown\|json\|text`、`--export`、`--compact` | 离线投影故事时间线、旁白与跨合同 `plays_role` 标注。                    |
| `test`                 | 详见 [`test`](#test)                                                    | 对运行中的服务执行已发布的验收计划。                                    |
| `verify <stage>`       | 详见 [`verify`](#verify)                                                | 运行正式验证并写出适用的报告。                                          |
| `export`               | 详见 [`export`](#export)                                                | 生成或逐字节校验发布契约、离线文档、实现卡和验收产物。                  |
| `mock`                 | `--flow <id>`、`--port <number>`                                        | 在回环地址上[回放已发布流程](#mock)。                                   |
| `render`               | 详见 [`render`](#render)                                                | 仅从发布 JSON 或指定阶段的报告 JSON 离线重建 Markdown。                 |
| `context <capability>` | 详见 [`context`](#context)                                              | 从已保存的模型查询单项能力。                                            |
| `impact`               | `--baseline-workspace <dir>`                                            | 比较两个已保存模型的实现范围与复测范围。                                |
| `diff <base> <target>` | `--format markdown\|json`                                               | 用固定版本 `oasdiff` 比较两个工作区或 OpenAPI JSON 文件的接口兼容性。   |
| `compile`              | `--compact`                                                             | 校验并写出 `.evidence/derived/model.json` 编译快照。                    |
| `inspect`              | `--json` / `--digest`                                                   | 打印模型名称与实体、关系、规则计数。                                    |
| `lineage`              | `--compact`                                                             | 写出 `.evidence/derived/lineage.json` 关键属性溯源图。                  |
| `model apply`          | `--input <file>` `--if-digest <sha>` `--json`                           | 提交单个算子或 JSON 批次并打印回执。                                    |
| `assumption resolve`   | `--input <file>` `--if-digest <sha>` `--json`                           | 记录待确认假设的裁决。                                                  |
| `journey run`          | `--flow <id>`                                                           | 根据已保存的模型运行旅程。                                              |
| `story simulate`       | `--flow <id>` `--step <ref>` [`--trigger <id>`]                         | 从指定步骤试算，不保存。                                                |
| `agent` / `agent exec` | `--prompt <text>`                                                       | 与已授权的助手交互或执行一条指令。                                      |
| `mcp`                  | `--stdio`，另选 `--workspace <dir>` 或 `--bridge`                       | 独立提供工具或连接已授权的编辑器。                                      |
| `acp`                  | `--stdio`                                                               | 启动已配置的内置 ACP 提供方。                                           |
| `app-server`           | `--stdio`                                                               | 通过本地管道提供使用 Content-Length 帧的 app-server 2.0 JSON-RPC 服务。 |

## 编辑已保存的项目

桌面自带 CLI，无需另装全局 CLI 或系统 Node。独立命令写入前请关闭该项目的编辑窗口。查询读取已保存的数据。若源文件摘要变化，请先核对当前模型，再决定是否重新应用修改。

在已有项目的测试副本中，将以下内容保存为 `ops.json`。

```json
[{ "operator": "update_model_manifest", "input": { "name": "终端起草的采购订单" } }]
```

```sh
digest=$(evidence inspect --digest)
evidence model apply --input ops.json --if-digest "$digest" --json
evidence check
evidence story
evidence export
evidence export --verify --strict
```

用 `persistedRevision` 确认保存版本。批次内可用 `method` 指定 `model.undo`、`model.redo`、`checkpoint.create` 和 `checkpoint.restore`。检查点的 `name` 只在本批次有效。确认待决假设时，将 `{"resolutions":[{"id":"替换为实际编号","action":"confirm"}]}` 保存成文件，传给 `assumption resolve --input`。

使用本地 ACP 程序时，将 `EVIDENCE_ACP_EXECUTABLE` 设为可执行文件的绝对路径。执行 `evidence agent exec --prompt "审阅合同"` 可能产生模型费用。连接外部客户端前请阅读 [MCP 注册与迁移](../how-to/ai-and-mcp)。

---

## `check`

```sh
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
```

- `--scope <id>`：可重复传入多个 Context UUID，限定必须满足完整责任闭环的业务上下文范围。
- `--json`：输出机器可读的 JSON 报告，包含 `modelDigest`、规则校验、阻断/警告详情及 `pendingAssumptions`。
- `--strict`：额外要求整个工作区没有待确认的业务假设，不受 `--scope` 限制。默认只提示，不因假设待确认而失败。

---

## `story`

```sh
pnpm evidence story --workspace examples/video-vip-membership --flow purchase-and-activate
pnpm evidence story --workspace examples/commodity-rfp --export
```

- `--flow <id>`：按故事 ID 精确筛选单条业务流。
- `--format <type>`：输出格式为 `markdown`（默认）、`json` 或 `text`。
- `--export`：将生成的故事报告写入 `.evidence/stories/story.*`。
- `--compact`：在 `--format json` 模式下输出单行紧凑 JSON。

---

### 查阅故事同步与接口下线

用 `evidence story sync-reads` 刷新 `.evidence/model/read-stories/` 下的自动生成故事，手写的 `authored` 故事会保留。

若导出遇到 `API_CONTRACT_STORY_REMOVED`，先在工作区运行 `evidence diff --review-removals`，逐项核对方法和路径。执行 `evidence export --confirm-removal <digest>` 可确认本次下线。需要过渡期时，用 `evidence export --deprecate-removed <ISO日期>` 保留标记为废弃的操作及 `Deprecation`、`Sunset` 响应头，HAL 不再提供对应动作。

## `context`

从已保存的模型只读查询，导出前也可使用。位置参数默认是操作 ID 或切片键。使用 `--flow <id>` 时，位置参数是该流程中的调用实例 ID；使用 `--obligation` 时，位置参数是完整义务 ID。每次查询使用一种定位方式，输出为 JSON。

```sh
pnpm evidence context signContractCommodityOrder --workspace examples/commodity-rfp --audience frontend
pnpm evidence context 'order-from-quotation#sign' --flow order-from-quotation --workspace examples/commodity-rfp --audience testing
```

默认的 `full` 视角返回完整卡片及关联任务。`frontend` 提供前端对接任务、字段责任、当前角色可读取的结果和后续操作，`backend` 提供服务端任务、核算和 HTTP 义务，`testing` 提供调用实例、HTTP 义务及业务缺口。`selection` 与 `verificationDigest` 在各视角保持一致。用 `omitted` 查省略项，按 `full` 续查。`uncompiled` 保留未编译步骤和原因。桌面交付中心与 MCP 的 `get_implementation_context` 查询各自捕获的修订。离线交接从 `.evidence/INDEX.md` 进入 `tasks.md`，当前操作资格以客户端收到的 HAL 关系为准。

## `impact`

```sh
pnpm evidence impact --workspace examples/workflows/order-evolution/v2 --baseline-workspace examples/workflows/order-evolution/v1
```

从两个工作区的模型和设置在内存中重建清单，不读取已导出的卡片，也不写文件或发送 HTTP 请求。JSON 中的 `direct` 列出新增、删除和业务变化，`dependents` 列出依赖方，`verificationChanged` 列出验证输入变化，`affectedTaskIds` 定位受影响的任务，`regressionCandidates` 补齐复测所需的前置能力。`byteChanged` 和 `assetBytesChanged` 比较重建的产物。用 `export --verify` 检查实际磁盘文件。省略基线或模型身份不一致时返回 `unknown` 并以 `1` 退出。

## `export`

CLI 从 [工作区设置](workspace-layout.md#共享设置) 读取交付与验收默认值。已保存配置可直接用 `evidence export --verify` 校验。显式参数优先，`init --no-github` 会写入 `delivery.githubWorkflows: false`。

```sh
pnpm evidence export --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --verify
```

| 参数                                         | 作用                                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `--verify`                                   | 只读校验模式：在内存中重新投影并与已提交交付物逐字节比对，有缺失、差异或工作流过期时退出码为 `1`。            |
| `--strict`                                   | 与 `--verify` 一起使用，另要求所有业务假设已确认；有待确认项时列出编号、影响与所属故事并退出 `1`。            |
| `--openapi` / `--tests`                      | 分别选择发布或验收范围，默认同时导出。                                                                        |
| `--agents-md` / `--no-agents-md`             | 启用或跳过同步与校验根目录 Agent 文件中的 Evidence 区块（默认启用）。                                         |
| `--github` / `--no-github` / `--github-only` | 启用或跳过受管工作流。`--github-only` 仅生成或校验工作流。                                                    |
| `--watch`                                    | 持续自动同步唯一一套 OpenAPI 与完整验收产物，使用工作区设置；不可与其他导出范围、配置覆盖或 `--verify` 组合。 |

完整导出会生成自包含 OpenAPI、离线 Scalar 文档、HTTP 验收计划、Bruno 集合、能力卡和三个受管 GitHub Actions 工作流。`--tests` 包含 `delivery/implementation/` 下的 `plan.json`、`tasks.md`、`interactions.md` 及 `acceptance/` 下的 HTTP 计划、Bruno 集合和映射。`--openapi` 发布契约、故事报告和 Scalar，跳过验收与实现交付。`--verify` 逐字节核验所选范围，缺文件时退出失败。导出、监听和静态核验都只处理本地文件。查阅 [工作区布局与迁移](./workspace-layout) 并从 `.evidence/INDEX.md` 进入交付物。

导出会在需要时创建 `AGENTS.md`，仅当 `CLAUDE.md` 已存在时同步其中的区块。`--verify` 只比较这两个文件中的受管区块；`--no-agents-md` 不影响对 `.evidence/INDEX.md` 的校验。

---

完整导出还会刷新[选中的开发产物](./workspace-layout#可选开发产物)。`--openapi` 随契约更新选中的类型，`--tests` 不更新类型。两种部分导出都不重建 Mock 场景。输入发生变化时旧场景失效，完整导出后才能再次使用。`--github-only` 不改动开发产物。

## `mock`

```sh
pnpm evidence mock --workspace examples/commodity-rfp --flow direct-order --port 4010
```

先在 `delivery.development.mock` 中选择 `http` 并完整导出。`--flow` 必填。服务监听 `127.0.0.1`，默认端口 `4010`，用 `--port 0` 自动选择空闲端口，按 `Ctrl+C` 停止。启动时核验清单与已发布的契约、计划和场景。文件缺失或过期时重新运行 `evidence export`。若流程不支持回放，在 `mock/scenarios.json` 的 `data.unsupported` 中查看涉及的步骤和原因。

只用合成数据，不发送真实凭据、令牌或 Cookie。HTTP 必须带 `X-Evidence-Session`，取值为 1–128 个 ASCII 字母、数字、`.`、`_` 或 `-`。MSW 默认使用工厂指定的会话。`X-Evidence-Role` 填当前步骤的 `roleRef`，匿名步骤省略。`X-Evidence-Actor` 选择身份槽，默认 `primary`。同一会话内，每个场景幂等键绑定不同的非空值，场景重复该键时复用绑定值。重置时携带会话头发送 `POST /__evidence/reset`。

步骤含 `initial` 时，在同一会话先发送 `initial.request`，紧接着发送 `request`，以便回放条件读取或幂等重试。

回放采用步骤记录的身份和时钟，匹配当前步骤的方法、路径、查询、必要请求头和结构化请求体。目标 API 的未匹配请求在本地失败，不推进状态，也不转发到后端。只有已声明的拒绝场景会返回业务错误。参见 [HTTP 和 MSW 演示](../guide/examples#采购签约与场景回放)。

## `render`

```sh
evidence render --workspace <dir>
evidence render --workspace <dir> --report <stage>
```

`<dir>` 指包含 `.evidence/` 的目录。若要在空目录重建，按原相对路径放入同一次导出的 `.evidence/markdown.json` 及其所列的全部 JSON 输入。清单记录导出范围和输入摘要。完整导出、`--tests` 和 `--openapi` 各自提供所需输入，无需从其他版本补文件。

默认重建本次发布范围内的 Markdown，包括工作区索引与受管导航区块。故事与旅程取自 `.evidence/stories/stories.json`，任务与调用说明取自计划、能力卡和共享契约，Bruno 交接说明取自 HTTP 计划和映射。版本、语言和配置相同时，重建结果与导出逐字节一致。若缺少输入、摘要不符或引用跨越不同发布来源，先按报错路径恢复同次导出的文件。检查通过后才写入受管内容，保留区块外的文字。

`--report` 只重建指定报告。用已有报告文件名去掉扩展名作为阶段，例如 `evidence render --workspace . --report dod` 从 `.evidence/reports/dod.json` 生成 `dod.md`。输入是该次运行已脱敏的报告，重建不会发起新请求或产生新的验收结论。

两种模式都不读取或修改源模型，也不执行 CEL。业务规则变化后先用 `export` 重新发布。要核对发布物与保存的模型是否一致，请用 `export --verify`。

---

## `test`

限定范围或空选择仍可能触发不带凭据的 `HEAD` 探测。`test`、`verify acceptance` 或 `verify contract-fuzz` 检出 `X-Evidence-Mock: 1` 时报告目标无效，以非零状态退出，保留已有报告。

验收只发起 HTTP 请求，不需要安装 Playwright 浏览器。

CLI 在首次请求前[核对完整输入](../how-to/ci-gates)。`--allow-drift` 只放宽响应漂移检查。只执行过 `export --tests` 且发布目录为空或不存在时，报告记为 `manifest` 清单校验。残缺的发布目录会导致校验失败。

JSON 报告的 `input` 包含 `current`、可选的 `baseline`、实际执行侧 `executedSide` 和选择摘要 `selectionDigest`。每一侧分别记录模型、配置和验收计划的 SHA-256 摘要。`published` 模式另含契约摘要。旧报告缺少 `input` 表示未记录身份。允许空选择时执行了零条流程，报告保留原因，`passed` 为 `false`。

```sh
TEST_URL=http://127.0.0.1:8080
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --verbose
```

| 参数                                     | 作用                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `--target <url>`                         | 待验收的后端服务基址（省略时回退读取工作区配置中的 `acceptance.targetHost`）。                              |
| `--auth-profiles <json-or-file>`         | 按主体槽位提供角色凭据（优先使用本地 JSON 文件路径或环境变量 `EVIDENCE_ACCEPTANCE_AUTH_PROFILES`）。        |
| `--as-of <utc>`                          | 覆盖发送请求时附带的业务时钟头（`x-evidence-asof`），已编译断言仍取自故事；仅受信任测试服务应消费该请求头。 |
| `--timeout <ms>`                         | 单次 HTTP 请求超时毫秒数，由 `acceptance.timeoutMs` 提供默认值（内置 `5000`）。                             |
| `--concurrency <n>`                      | 并发执行的故事流数量，由 `acceptance.concurrency` 提供默认值（内置 `4`）。每条流内的步骤按顺序执行。        |
| `--filter <pattern>`                     | 按流程名子串或 glob 筛选整条故事（会包含分支前的所有前置步骤）。                                            |
| `--tag <label>`                          | 可重复传入多个标签过滤，要求故事同时匹配全部标签。                                                          |
| `--tier <tier>`                          | 可重复传入验收层级过滤（`smoke`、`happy`、`rule_counterexample`、`derived_negative`）。                     |
| `--rule <rule>`                          | 可重复传入派生拒绝规则过滤（如 `input.forbidden_field`、`state.deadline_expired`）。                        |
| `--bail` / `--no-bail`                   | 覆盖清单中的阶段失败中断策略（决定当前阶段失败后是否跳过后续阶段）。                                        |
| `--gate <gate>`                          | 指定 `regression` 或 `dod` 门禁。                                                                           |
| `--baseline-workspace <dir>`             | 指定基线工作区供 `regression` / `dod` 对比流程指纹；未传基线时按同名标签筛选。                              |
| `--scope <id>`                           | 仅对指定业务上下文运行验收。                                                                                |
| `--stub-map <json-or-file>`              | 将依赖业务上下文 ID 映射到 HTTP stub URL，支持 JSON 或文件路径。                                            |
| `--allow-drift` / `--no-allow-drift`     | 报告响应体 Schema 漂移但不使门禁失败。                                                                      |
| `--allow-pending` / `--no-allow-pending` | 仅限 `dod` 门禁：容许未完成的符合条件断言保留 `pending` 状态，但执行报错或严格漂移仍会失败。                |
| `--verbose` / `--json`                   | 输出每步请求/断言失败明细，或输出结构化 JSON 报告。                                                         |
| `--report <format>`                      | 标准输出报告格式：`markdown` 或 `junit`（与 `--json` 互斥）。                                               |
| `--write-reports`                        | 同时将 JSON、Markdown 与 JUnit XML 写入 `.evidence/reports/`。                                              |

---

## `verify`

```sh
evidence verify contract --workspace "$MODEL_DIR" --baseline-workspace "$BASE_DIR" --require-baseline
evidence verify acceptance --workspace "$MODEL_DIR" --target "$TEST_URL"
evidence verify contract-fuzz --workspace "$MODEL_DIR" --target "$TEST_URL"
```

- `contract` 运行严格模型检查、受管产物核验，并在提供有效基线时运行原生 `oasdiff`。`--require-baseline` 要求已发布基线。`--agents-md` 或 `--no-agents-md` 可沿用导出时的 Agent 区块选项。
- `acceptance` 要求显式 `--target`，支持 `test` 的用例选择、基线、凭据和执行选项。`--baseline-workspace` 需和 `--gate dod` 或 `--gate regression` 一起使用。CLI 负责适用的冒烟和派生阶段前置。使用 `test --verbose` 可查看本地执行的详细终端诊断。
- `contract-fuzz` 要求显式 `--target`、已发布的自包含 OpenAPI 和 `PATH` 中的 Schemathesis 4.35.0 `st`。支持 `--mode negative|all`（默认 `negative`）、`--max-examples <n>`（默认每操作 25 个）和 `--seed <n>`。认证从 `EVIDENCE_FUZZ_AUTH_HEADER` 读取完整的 Authorization 头。

取得验证结果后，默认写出 `.evidence/reports/<stage>.json` 和 `.md`，适用时还写 `.xml`（JUnit）与 `.sarif`（可定位的静态发现）。验收门禁用 `dod` 或 `regression` 作报告文件名。`--write-reports` 仍可传入。终端默认输出可读详情，`--json` 和 `--report <markdown|junit|sarif>` 互斥。所有格式使用同一报告结论。在 `validation.data` 下检查 `conclusion`、`coverage.executed` 和 `disposition.allowContinue`，区分实际通过、允许的零执行、DoD pending 与阻断结果。详见 [CI 门禁](../how-to/ci-gates)。

---

## `diff`

```sh
evidence diff ./baseline-workspace ./target-workspace --format markdown
```

已发布的 npm CLI 会在支持的平台自动使用随包安装的 `oasdiff`。从源码运行时，先执行 `pnpm api:setup`，再用 `pnpm evidence diff`。可通过 `EVIDENCE_OASDIFF_BIN` 指定与 CLI 要求版本一致的可执行文件。

- 接受两个位置参数 `<base> <target>`，可以是业务工作区目录或两个 OpenAPI JSON 文件路径。
- `--format json|markdown`：输出结构化增量或 Markdown 兼容性摘要（默认 `markdown`）。
- 存在正式发布时读取工作区的 `openapi.json`，否则比较模型投影。旧拆分基线应先在独立工作区用原版本模型重建。
