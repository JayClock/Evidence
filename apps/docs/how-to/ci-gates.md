---
title: 接入 CI 契约与双门禁 HTTP 验收
description: 导出并校验 OpenAPI 3.1 与受管 GitHub 工作流，运行 Regression/DoD 双门禁、分服务 Stub 验收与 Schemathesis 模糊测试。
docType: how-to
nxProjects:
  - cli
  - evidence-acceptance
nxTargets:
  - cli:build
  - evidence-acceptance:test
covers:
  - apps/cli/src/commands/export.ts
  - apps/cli/src/commands/test.ts
  - apps/cli/src/commands/verify.ts
  - libs/evidence-delivery-pipeline/src/githubActionsProjector.ts
  - libs/evidence-delivery-pipeline/github-actions/*.yml
---

# 接入 CI 契约与双门禁 HTTP 验收

<script setup>
import DemoFilm from '../.vitepress/theme/DemoFilm.vue'
</script>

Evidence 支持将建模产物和自动化门禁直接托管进业务仓库的 Git 工作流，把静态一致性、OpenAPI 兼容性与部署后的黑盒验收串成流水线。

## 第一步：导出并提交业务工作区产物

使用[已安装的 CLI](../guide/installation)导出业务工作区（路径为 `$MODEL_DIR`）。从 Evidence 源码运行时，把 `evidence` 换成 `pnpm evidence`。

```sh
evidence export --workspace "$MODEL_DIR"
```

将以下文件随模型改动一并审阅并提交到业务仓库。

- `.evidence/model/` 存放领域模型源文件。
- `.evidence/delivery/` 存放自包含 OpenAPI、业务拓扑、实现卡与离线 Scalar 文档。
- `.evidence/acceptance/` 存放 HTTP 与客户端验收计划、客户端绑定模板和已映射的 Bruno 集合。
- `.github/workflows/evidence-*.yml` 存放完整导出默认生成的三个 GitHub Actions 工作流。GitHub 根据提交后的工作流事件调度。只刷新 YAML 时用 `evidence export --workspace "$MODEL_DIR" --github-only`，加 `--verify` 可只读校验。

### 升级工具链与工作流

用支持 `verify contract`、`verify acceptance`、`verify client` 和 `verify contract-fuzz` 的同一 CLI 版本生成 YAML 并在 CI 执行。设置业务仓库变量 `EVIDENCE_CLI_VERSION` 为确切 npm 版本，三个工作流都会安装此版本并缓存 npm 下载。省略版本时从源码构建。显式设置 `EVIDENCE_FRAMEWORK_REF` 时优先构建该 Git 引用，即使同时设有 npm 版本。源码仓库默认是 `JayClock/Evidence`，默认引用是 `main`，可用 `EVIDENCE_FRAMEWORK_REPOSITORY` 指定其他仓库。

如果只有工作流模板变化，运行 `export --github-only`。发布格式或模型也有变化时，运行完整 `export`，再运行 `export --verify`。受管 YAML 带有内容摘要。可识别的原版旧工作流可以直接重生成。出现 `WORKFLOW_NOT_MANAGED` 时，将自定义或改动过的文件移出受管路径并备份后再生成。审阅变更，随匹配的工具链设置提交。

三个模板均声明 `contents: read`，检出时设置 `persist-credentials: false`。复用工作流的调用方需允许读取业务仓库，并显式传入用到的 secrets。Fork PR 通常拿不到仓库 secrets。需要凭据的验收可由受信任的部署工作流调用，或在受控分支手动运行。报告作为 Actions artifacts 上传，SARIF 也走同一上传路径，无需授予 `security-events: write`。

旧工作流的 `model-and-sync` 和 `contract-diff` 已合并为 `contract`。如果分支保护或仓库规则集要求旧检查通过，请在升级时将两项必需检查替换为新工作流的 `contract`。否则 PR 会一直等待旧检查。

### 静态契约门禁（`evidence-contract-gate.yml`）

工作流在 push 和 PR 上运行 `evidence verify contract`，依次检查严格模型规则（含待确认假设）及受管产物的一致性。PR 另外检出 `pull_request.base.sha` 并作为基线，有有效发布时通过 CLI 的原生 `oasdiff` 比较自包含 OpenAPI。push 不传基线。PR 基准提交没有 `.evidence/` 或目录为空时，API 兼容检查记为首次发布不适用。已有 Evidence 内容却缺少发布契约、必需基线缺失或仍为旧拆分格式时，门禁阻断。旧格式应在独立工作区从对应的已发布模型版本重建基线。

在本地用同一入口检查和比较指定版本，设 `$BASE_DIR` 为基线工作区路径。已有发布时用 `--require-baseline` 要求有效基线。仅从源码直接运行原生兼容检查时需先执行 `pnpm api:setup`。

```sh
evidence verify contract --workspace "$MODEL_DIR" --baseline-workspace "$BASE_DIR" --require-baseline
```

## 第二步：部署后运行 Regression / DoD 双门禁

将服务部署到可重置状态的测试环境（地址记为 `$TEST_URL`）后，对比基线工作区 `$BASE_DIR` 与当前工作区 `$MODEL_DIR`：

```sh
evidence verify acceptance --workspace "$MODEL_DIR" --gate regression --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
evidence verify acceptance --workspace "$MODEL_DIR" --gate dod --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
```

`verify acceptance` 要求显式传入 `--target`。本地调试仍可用 `evidence test`，省略目标时可读取工作区的 `acceptance.targetHost`。在其他 CI 平台也可以直接调用上面的 CLI 入口。

| 门禁                            | 运行的用例范围                                                                                            | 典型用途                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **`regression`**                | 运行基线工作区中的已有故事流程。                                                                          | 确保历史业务闭环没有被新代码破坏。                  |
| **`dod`（Definition of Done）** | 运行新增、指纹发生变化或带有 `dod` 标签的流程。同层内优先执行发生变化的流程，并保留已选中祖先的先后顺序。 | 验证部署是否满足新增需求。报告保留 `pending` 结果。 |

两道门禁都会在首次请求前核对实际使用的模型、设置、验收清单和已发布契约。有基线时，回归门禁使用基线断言、契约和 Stub，DoD 执行当前侧的选中流程。两者都连接本次指定的测试目标。若执行侧没有所需的依赖契约，请显式提供 Stub 地址。

以下输入错误会阻止健康探测和 HTTP 步骤。正式验证在能够建立验证计划时记录阻断结果。

- `ACCEPTANCE_INPUT_STALE` 表示清单缺失、已发布契约不完整或交付内容过期。核对修改后显式执行 `pnpm evidence export --workspace "$MODEL_DIR"`。
- `ACCEPTANCE_INPUT_CHANGED` 表示准备期间输入发生变化。等待保存和交付完成，再发起新任务。
- `ACCEPTANCE_INPUT_INVALID` 表示输入无法验证。检查配置、角色凭据、清单、本地引用和 Stub 依赖。

已开始 HTTP 请求后若超时或断线，重试前先查明服务端是否已经生效。事件回放不会重新发请求。

> [!WARNING]
> 若省略 `--baseline-workspace`，两种门禁都会改为按模型中的同名标签（`regression` / `dod`）筛选流程。另外，不同分支故事常常共用前置单据 ID，在两轮运行之间务必重置测试服务的账本数据。

`evidence-acceptance.yml` 在 PR 上默认以 PR 基准提交运行 HTTP DoD，目标取显式配置的仓库变量 `EVIDENCE_ACCEPTANCE_TARGET_URL`。未配置目标时，验收未执行，缺失输入阻断门禁。DoD 选择和冒烟前置由 CLI 处理。有增量用例时先执行适用的冒烟前置，无变化的 DoD 可记录零执行。

手动调度或从部署工作流复用时，传入必填的 `target_url` 和可选的 `scope`、`stub_map`、`gate`、`tier`、`bail`、`baseline_ref`、`concurrency`。提供 `baseline_ref` 时同时选择 `dod` 或 `regression`。`bail` 可传 `true` 或 `false` 覆盖阶段策略，`concurrency` 的默认值来自生成工作流时的验收配置。非 PR 调用只有在 CLI 报告 `contractFuzz: true` 时才继续调用 `evidence-contract-fuzz.yml`。全范围验收或 regression 实际通过才符合该条件，DoD、指定 scope 或 tier、零执行和 pending 均不会触发。

### 为 Web 客户端授权并验收

普通 PR 沿用已经显式配置服务目标的 HTTP DoD 门禁。它记录客户端部署未获授权，客户端步骤不会访问部署或使用客户端凭据。客户端验证由受控分支上的手动调度或受信任的部署工作流显式授权。

- 客户端和它实际调用的业务接口部署在同一个测试源，服务验收与浏览器验收使用独立、可重置的测试数据。下游维护正式 `ClientBinding`，将不含凭据的文件随业务仓库检出。
- 为 `evidence-acceptance.yml` 传入 `verify_client: true`、`client_target_url`、`client_binding`。按需使用 `client_flow` 和 `client_occurrence` 精确指定调用实例，传 `client_occurrence` 时须同时传 `client_flow`。配置独立的 JSON secret `EVIDENCE_CLIENT_AUTH_PROFILES`。通过 `workflow_call` 复用时显式传入该 secret。工作流使用临时凭据文件，并用 `EVIDENCE_CHROMIUM_EXECUTABLE` 指向 runner 上的系统 Chrome 或 Chromium。未找到系统可执行文件时，由 Playwright 查找已安装的 Chromium。
- 已显式授权后，缺目标、绑定、凭据或驱动会阻断。纯服务调用须填写非空的 `service_only_reason`，并省略全部客户端参数。未授权时填写客户端参数也会阻断。
- 客户端报告从 `.evidence/reports/client.*` 上传到 `evidence-client` 工件。分别查两侧 `validation.data.coverage` 的 `required`、`executed`、`passed` 与 `conclusion`、`disposition.allowContinue`，检查缺口和执行证据。服务报告独立决定是否触发后续契约模糊测试。

在其他 CI 平台可以直接调用 [`evidence verify client`](../reference/cli#verify)。

## 第三步：分服务验收、Stub 映射与 CI 报告

- **分服务验收（`--scope` + `--stub-map`）**：
  验收单一业务上下文时使用 `--scope <context-id>`，并将依赖上下文映射到 HTTP stub 地址：
  ```json
  {
    "85fe38d7-592d-58c1-b742-015d970fd273": "http://127.0.0.1:8081"
  }
  ```
  ```sh
  evidence verify acceptance --workspace "$MODEL_DIR" --scope 3cfa87d0-ea5c-5e09-8f99-f72ccd3f5bc6 --stub-map ./stubs.json --target "$TEST_URL"
  ```
- **放宽选项**：默认情况下，响应契约漂移（状态码、媒体类型、响应头或响应体 Schema）会导致门禁失败。可按需传入 `--allow-drift`（将漂移降为报告提醒），或在 `dod` 门禁传入 `--allow-pending`（容许尚在开发中的断言保持 pending，但执行异常或严格漂移依然阻断）。
- **认证主体配置**：当接口启用 Bearer、API Key 或严格归属权校验时，通过工作流 secret `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 或本地 `--auth-profiles /path/to/local.json` 提供 `primary` 与 `foreign` 主体凭据；不要把密钥提交进模型或命令行字面量。

`verify` 取得验证结果后，默认将 JSON、Markdown 和适用的 JUnit XML 写入 `.evidence/reports/`，有可定位的静态发现时额外写入 SARIF。各格式沿用同一判定。HTTP 失败保留脱敏的请求与断言上下文，SARIF 记录可定位到文件的静态发现。报告在 `formats` 中说明 JUnit 或 SARIF 不适用的原因。`--json` 或 `--report markdown|junit|sarif` 只选择一种标准输出格式。使用本地 `test` 时仍可加 `--write-reports` 写盘。

在 JSON 的 `validation.data` 下查看 `conclusion`、`coverage.executed` 和 `disposition.allowContinue`。验收执行后可用 `acceptance.input` 下的 `current`、`baseline`、`executedSide` 与 `selectionDigest` 核对输入版本、实际执行侧和范围。`passed` 表示本次适用的必需检查实际通过。合法的空阶段或 DoD pending 可以返回 `0`，报告会保留零执行原因或原始失败，验收的 `passed` 为 `false`。显式指定的范围或过滤条件未命中会报错，缺失必需输入或证据会阻断。生成的工作流清除旧报告，验证失败后仍尝试上传本次报告，找不到任何报告文件时上传步骤失败。

在源码仓库可运行 `pnpm example:order-evolution:accept` 体验回归与增量双门禁，或运行 `pnpm example:freight-dispatch:accept-scoped` 体验自定义 HTTP 桩。入口见[工程工作流专题](/guide/examples#工程工作流专题)。

## OpenAPI 契约模糊测试

`verify contract-fuzz` 使用工作区发布的自包含 OpenAPI 对已授权的测试部署检查响应契约。直接运行时需将 Schemathesis 4.35.0 的 `st` 加入 `PATH`。

```sh
evidence verify contract-fuzz --workspace "$MODEL_DIR" --target "$TEST_URL" --mode negative --seed 42
```

`evidence-contract-fuzz.yml` 支持手动调度和部署后复用，使用 Python 3.12 安装同一版本的 Schemathesis，再调用同一个 CLI 入口并上传报告。需要提供 `target_url`，可选 `max_examples`（默认每操作 25 个）、`seed` 和 `mode`（默认 `negative`，`all` 也包含合法输入）。凭据通过 `EVIDENCE_FUZZ_AUTH_HEADER` secret 传入完整的 `Authorization: Bearer …`，本地从环境变量读取。模板也接收可选的 `auth_header` 输入，secret 优先。缺少有效的工具结果、运行不完整或发现契约失败都会阻断。

执行器返回有效报告时，`.evidence/reports/schemathesis.json` 保留原生摘要，`schemathesis.xml` 保留逐操作的 JUnit 结果。两份报告经脱敏后随工作流上传。

## 衔接前后端编码：从 OpenAPI 3.1 到端到端验证闭环

Evidence 本身不代写前后端业务代码，而是通过导出的标准契约与验收套件把「前后端并行联调」和「后端实现校准」串成自动化流水线：

1. **前端与后端共享类型与 Mock 起点**：`.evidence/delivery/release/openapi.json` 是**零私有扩展（不含 `x-evidence-*`）的标准 OpenAPI 3.1 文档**，并内嵌了基于领域故事生成的请求与只读响应样例。在路线图中的内建生成器落地前（见 [Roadmap](https://github.com/JayClock/Evidence/blob/main/ROADMAP.md)），前后端团队可直接用 `openapi-typescript`、`orval`、Prism 或 MSW 等 OpenAPI 生态工具生成类型定义（DTO / Client Types）与本地 Mock 服务，让前端开发不阻塞于后端实现。
2. **类 Hurl 思路的黑盒端到端验证流水线**：`.evidence/acceptance/evidence-acceptance.json`（内含 AcceptancePlan，另附生成的 Bruno `.bru` 集合）把领域故事编译成可重复执行的 HTTP 验证流水线——与 Hurl 等声明式 HTTP 测试工具同源，但内置了对 `Location` 与 HAL 超媒体链路的动态追踪、异步 `ev:result` 轮询、`readOnly` 派生字段覆盖拒收（HTTP `422` / `409`）与响应 Schema 漂移检查。本地切片式迭代开发可参阅 [用 Evidence 驱动 AI Coding](./ai-coding-workflow)。

<span id="演示-·-核对产物并验收逾期付款"></span>

## 实测采购签约接口

<DemoFilm scene="http-acceptance" title="服务端如何拒绝调用方覆盖总价？">
  在商品采购参考示例中，先用内置 Stub 调试，再切换到本地采购参考服务。直接签约返回 201 和 4,500 分。请求中额外提交只读总价，服务返回 422，错误指针指向 /total_amount_minor。
</DemoFilm>

片中实连只核对直接签约和覆盖总价这两个用例。检查报告时分开记录目标服务、状态码、字段指针和实际命中的断言。
