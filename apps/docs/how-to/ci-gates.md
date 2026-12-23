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

应用团队可从[并行研发指南](../concepts/parallel-development)分派工作，再按[采购案例的四层报告](./parallel-acceptance#report)区分模型、业务、工程和产品结果。案例脚本在应用仓库运行，不是 Evidence 主仓库的 CI 前置。

## 第一步：导出并提交业务工作区产物

使用[已安装的 CLI](../guide/installation)导出业务工作区（路径为 `$MODEL_DIR`）。从 Evidence 源码运行时，把 `evidence` 换成 `pnpm evidence`。

```sh
evidence export --workspace "$MODEL_DIR"
```

将以下文件随模型改动一并审阅并提交到业务仓库。

- `.evidence/model/` 存放领域模型源文件。
- `.evidence/delivery/` 存放自包含 OpenAPI、业务拓扑、实现卡与离线 Scalar 文档。
- `.evidence/acceptance/` 存放 HTTP 验收计划、Bruno 映射和集合。
- `.evidence/markdown.json` 记录导出范围和输入摘要。保留 `.evidence/stories/stories.json` 和同次发布的其他 JSON 以便[离线重建](../reference/cli#render)。
- `.github/workflows/evidence-*.yml` 存放完整导出默认生成的三个 GitHub Actions 工作流。GitHub 根据提交后的工作流事件调度。只刷新 YAML 时用 `evidence export --workspace "$MODEL_DIR" --github-only`，加 `--verify` 可只读校验。

### 升级工具链与工作流

在业务仓库根目录提交 `.evidence-cli-version`，用一行写明已发布的 `@evidence-modeling/cli` 精确版本。使用同一版本生成支持 `verify contract`、`verify acceptance` 和 `verify contract-fuzz` 的工作流。三个工作流均从 npm 官方仓库安装该包及可选依赖，并核对 `evidence --version` 与版本文件是否一致，再按 CLI 声明的版本检查原生 `oasdiff`。版本文件无效或包缺失、不可用时，作业会在运行检查前失败。

如果只有工作流模板变化，运行 `export --github-only`。发布格式或模型也有变化时，运行完整 `export`，再运行 `export --verify`。受管 YAML 带有内容摘要。可识别的原版旧工作流可以直接重生成。出现 `WORKFLOW_NOT_MANAGED` 时，将自定义或改动过的文件移出受管路径并备份后再生成。审阅变更，随匹配的工具链设置提交。

三个模板均声明 `contents: read`，检出时设置 `persist-credentials: false`。复用工作流的调用方需允许读取业务仓库，并显式传入用到的 secrets。Fork PR 通常拿不到仓库 secrets。需要凭据的验收可由受信任的部署工作流调用，或在受控分支手动运行。报告作为 Actions artifacts 上传，SARIF 也走同一上传路径，无需授予 `security-events: write`。

旧工作流的 `model-and-sync` 和 `contract-diff` 已合并为 `contract`。如果分支保护或仓库规则集要求旧检查通过，请在升级时将两项必需检查替换为新工作流的 `contract`。否则 PR 会一直等待旧检查。

### 静态契约门禁（`evidence-contract-gate.yml`）

工作流在 push 和 PR 上运行 `evidence verify contract`，依次检查严格模型规则（含待确认假设）及受管产物的一致性。PR 另外检出 `pull_request.base.sha` 并作为基线，有有效发布时通过 CLI 的原生 `oasdiff` 比较自包含 OpenAPI。push 不传基线。PR 基准提交没有 `.evidence/` 或目录为空时，API 兼容检查记为首次发布不适用。已有 Evidence 内容却缺少发布契约、必需基线缺失或仍为旧拆分格式时，门禁阻断。旧格式应在独立工作区从对应的已发布模型版本重建基线。

在本地用同一入口检查和比较指定版本，设 `$BASE_DIR` 为基线工作区路径。已有发布时用 `--require-baseline` 要求有效基线。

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

### 隔离测试环境

即使限定了验收范围或选中了零条流程，也要允许对目标地址发出不带凭据的 `HEAD` 请求。该探测不计入已执行业务步骤。`test`、`verify acceptance` 或 `verify contract-fuzz` 检出 `X-Evidence-Mock: 1` 时，命令报错退出，保留已有报告。CI 收集报告前先检查退出状态，避免误用上次运行的报告。

只向已授权的测试服务发送请求。使用可重置的独立账本，按角色和主体隔离测试凭据。服务门禁只需要服务目标及适用的业务前置，无需页面部署、浏览器或前端报告。升级时同步更新复用工作流的调用方，移除旧的页面参数和密钥传递。产品团队在自己的流水线运行[前端测试](./ai-coding-workflow)。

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

在 JSON 的 `validation.data` 下查看 `conclusion`、`coverage.executed` 和 `disposition.allowContinue`。验收执行后可用 `acceptance.input` 下的 `current`、`baseline`、`executedSide` 与 `selectionDigest` 核对输入版本、实际执行侧和范围。`passed` 表示本次适用的必需检查实际通过。合法的空阶段或 DoD pending 可以返回 `0`，报告会保留零执行原因或原始失败，验收的 `passed` 为 `false`。显式指定的范围或过滤条件未命中会报错，缺失必需输入或证据会阻断。生成的工作流会在验证失败后尝试上传本次报告，找不到报告文件时上传步骤失败。用 `evidence render --workspace <dir> --report <stage>` 从该次脱敏 JSON 重建报告 Markdown，无需访问服务。

可在订单演进仓库运行回归与增量完成门禁，在货运仓库运行分服务 HTTP 验收。[工程工作流专题](/guide/examples#工程工作流专题)

## OpenAPI 契约模糊测试

`verify contract-fuzz` 使用工作区发布的自包含 OpenAPI 对已授权的测试部署检查响应契约。直接运行时需将 Schemathesis 4.35.0 的 `st` 加入 `PATH`。

```sh
evidence verify contract-fuzz --workspace "$MODEL_DIR" --target "$TEST_URL" --mode negative --seed 42
```

`evidence-contract-fuzz.yml` 支持手动调度和部署后复用，使用 Python 3.12 安装同一版本的 Schemathesis，再调用同一个 CLI 入口并上传报告。需要提供 `target_url`，可选 `max_examples`（默认每操作 25 个）、`seed` 和 `mode`（默认 `negative`，`all` 也包含合法输入）。凭据通过 `EVIDENCE_FUZZ_AUTH_HEADER` secret 传入完整的 `Authorization: Bearer …`，本地从环境变量读取。模板也接收可选的 `auth_header` 输入，secret 优先。缺少有效的工具结果、运行不完整或发现契约失败都会阻断。

执行器返回有效报告时，`.evidence/reports/schemathesis.json` 保留原生摘要，`schemathesis.xml` 保留逐操作的 JUnit 结果。两份报告经脱敏后随工作流上传。

## 分开运行 Mock 测试与服务验收

1. **离线核验发布。** 将[选中的开发产物](../reference/workspace-layout#可选开发产物)随契约和计划一并提交。使用前运行 `evidence export --verify`。核验会离线重算，不写文件、不启动服务、不访问外部注册表。发现受管文件缺失、被修改、已过期、应退役或生成选项变化时，先审阅，再完整导出。
2. **单独运行客户端测试。** 对照 `types/api.d.ts` 做类型检查，用 [HTTP 或 MSW](../guide/examples#采购签约与场景回放) 回放已声明场景。客户端结果和场景覆盖都不写入 `.evidence/reports/acceptance.json`。OpenAPI 样例说明报文形状。有序回放所需的前置和拒绝用例由场景包提供。
3. **验收授权部署。** 停止拦截，将 `--target` 指向受控测试部署，保留 Prism 响应检查。用隔离数据分别运行 Bruno 和 `evidence test` 或 `evidence verify acceptance`。发现 `X-Evidence-Mock: 1` 时目标无效，即使传入 `--allow-drift` 或策略允许零执行，CLI 仍以非零状态退出。生成的 Bruno 检查也拒绝带标记的响应。标记只能防误用，CI 仍要独立限定目标地址。

<span id="演示-·-核对产物并验收逾期付款"></span>

## 实测采购签约接口

<DemoFilm scene="http-acceptance" title="服务端如何拒绝调用方覆盖总价？">
  这段录制先用内置 Stub 调试，再向当时的本地测试服务发送请求。直接签约返回 201 和 4,500 分。请求中额外提交只读总价，服务返回 422，错误指针指向 /total_amount_minor。
</DemoFilm>

片中实连只核对直接签约和覆盖总价这两个用例。检查报告时记录目标服务、状态码、字段指针和实际命中的断言。运行当前的完整应用见[采购应用 README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme)。
