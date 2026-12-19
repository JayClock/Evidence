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
  - apps/cli/src/commands/diff.ts
  - libs/evidence-delivery-pipeline/src/githubWorkflows.ts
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

将以下目录随模型改动一并审阅并提交到业务仓库：

- `.evidence/model/`：领域模型源文件；
- `.evidence/delivery/release/`：OpenAPI 入口、被引用的契约单元及业务拓扑；
- `.evidence/acceptance/`：编译后的 HTTP 验收清单、Bruno 调试集合与索引；
- `.github/workflows/evidence-*.yml`：受管 CI 工作流（仅刷新工作流可加 `--github-only`）。

### 静态契约门禁（`evidence-contract-gate.yml`）

受管工作流在每次 `push` 与 Pull Request 上自动执行：

1. `evidence check --strict`（静态一致性检查，并要求待确认假设清零）；
2. `evidence export --verify --strict`（逐字节核对产物，并检查待确认假设）；
3. PR 阶段通过原生 `oasdiff` 比较单点 OpenAPI 入口，开启相对引用解析。

待确认假设不妨碍本地生成 OpenAPI 或运行 Bruno。卡口检查前，在桌面审核台确认当前口径，或通过主对话把新口径落实到模型。

首次从单文件发布迁移时，可用 `evidence diff` 比较新旧入口，或先把基线重新导出为拆分结构。CLI 会归一化混合结构，避免文件名差异被误判为 Schema 变更。

::: tip 固定工具链版本
推荐把业务仓库变量 `EVIDENCE_CLI_VERSION` 设置为生成产物时使用的确切 npm 版本，不要填 `latest` 或版本范围。升级到新版契约门禁前，先确认固定的 CLI 版本支持 `--strict`。契约检查与验收工作流会安装这一版本、缓存 npm 下载，并跳过框架源码构建。

未设置该变量时，保留原有源码模式。若显式设置 `EVIDENCE_FRAMEWORK_REF`（分支、tag 或提交），即使同时固定了 npm 版本，也会优先从源码构建。`EVIDENCE_FRAMEWORK_REPOSITORY` 可指定源码仓库，默认为 `JayClock/Evidence`。升级存量工作流时，先运行 `evidence export --github-only` 并提交生成文件。
:::

本地对比基线与目标版本的接口差异（仅源码模式需先运行 `pnpm api:setup`）：

```sh
evidence diff "$BASE_DIR" "$MODEL_DIR" --format markdown
```

## 第二步：部署后运行 Regression / DoD 双门禁

将服务部署到可重置状态的测试环境（地址记为 `$TEST_URL`）后，对比基线工作区 `$BASE_DIR` 与当前工作区 `$MODEL_DIR`：

```sh
pnpm evidence test --workspace "$MODEL_DIR" --gate regression --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
pnpm evidence test --workspace "$MODEL_DIR" --gate dod --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
```

| 门禁                            | 运行的用例范围                                                                                            | 典型用途                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **`regression`**                | 运行基线工作区中的已有故事流程。                                                                          | 确保历史业务闭环没有被新代码破坏。                  |
| **`dod`（Definition of Done）** | 运行新增、指纹发生变化或带有 `dod` 标签的流程。同层内优先执行发生变化的流程，并保留已选中祖先的先后顺序。 | 验证部署是否满足新增需求。报告保留 `pending` 结果。 |

两道门禁都会先核对当前完整交付与已保存模型。有基线时，回归门禁使用基线断言、契约和 Stub，DoD 执行当前侧的选中流程。两者都连接本次指定的测试目标。若执行侧没有所需的依赖契约，请显式提供 Stub 地址。

先处理输入错误，再判断业务结果。以下错误发生时，健康探测和 HTTP 步骤均未发出，已有报告保持原样。

- `ACCEPTANCE_INPUT_STALE` 表示清单缺失、已发布契约不完整或交付内容过期。核对修改后显式执行 `pnpm evidence export --workspace "$MODEL_DIR"`。
- `ACCEPTANCE_INPUT_CHANGED` 表示准备期间输入发生变化。等待保存和交付完成，再发起新任务。
- `ACCEPTANCE_INPUT_INVALID` 表示输入无法验证。检查配置、角色凭据、清单、本地引用和 Stub 依赖。

已开始 HTTP 请求后若超时或断线，重试前先查明服务端是否已经生效。事件回放不会重新发请求。

> [!WARNING]
> 若省略 `--baseline-workspace`，两种门禁都会改为按模型中的同名标签（`regression` / `dod`）筛选流程。另外，不同分支故事常常共用前置单据 ID，在两轮运行之间务必重置测试服务的账本数据。

生成的 `evidence-acceptance.yml` 支持手动调度，也可由部署工作流调用。传入 `target_url` 以及可选的 `scope`、`stub_map`、`gate`、`tier`、`bail`、`baseline_ref` 和 `concurrency`。`bail` 可传 `true` 或 `false` 覆盖清单中的阶段策略。

设置仓库变量 `EVIDENCE_ACCEPTANCE_TARGET_URL` 后，PR 门禁先用 `--bail` 运行冒烟，再以 PR 基准提交运行 DoD。对聚合部署执行全量回归时，流水线依次完成编写的用例、派生负例，随后调用 `evidence-contract-fuzz.yml`。指定 `tier` 可缩小 HTTP 验收范围，DoD 仍会先跑冒烟。

## 第三步：分服务验收、Stub 映射与 CI 报告

- **分服务验收（`--scope` + `--stub-map`）**：
  验收单一业务上下文时使用 `--scope <context-id>`，并将依赖上下文映射到 HTTP stub 地址：
  ```json
  {
    "85fe38d7-592d-58c1-b742-015d970fd273": "http://127.0.0.1:8081"
  }
  ```
  ```sh
  pnpm evidence test --workspace "$MODEL_DIR" --scope 3cfa87d0-ea5c-5e09-8f99-f72ccd3f5bc6 --stub-map ./stubs.json --target "$TEST_URL"
  ```
- **放宽选项**：默认情况下，响应契约漂移（状态码、媒体类型、响应头或响应体 Schema）会导致门禁失败。可按需传入 `--allow-drift`（将漂移降为报告提醒），或在 `dod` 门禁传入 `--allow-pending`（容许尚在开发中的断言保持 pending，但执行异常或严格漂移依然阻断）。
- **认证主体配置**：当接口启用 Bearer、API Key 或严格归属权校验时，通过工作流 secret `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` 或本地 `--auth-profiles /path/to/local.json` 提供 `primary` 与 `foreign` 主体凭据；不要把密钥提交进模型或命令行字面量。
- **报告导出**：添加 `--report junit` 在标准输出生成 JUnit XML，或加 `--write-reports` 将 JSON、Markdown 与 JUnit 三份报告一并写入 `.evidence/reports/`。

在源码仓库可运行 `pnpm example:order-evolution:accept` 体验回归与增量双门禁，或运行 `pnpm example:freight-dispatch:accept-scoped` 体验自定义 HTTP 桩。入口见[工程工作流专题](/guide/examples#工程工作流专题)。

## OpenAPI 契约模糊测试

使用 Schemathesis 直接对已授权的测试部署验证发布契约。

```sh
uvx schemathesis run "$MODEL_DIR/.evidence/delivery/release/openapi.json" --url "$TEST_URL" --mode negative --seed 42
```

始终使用单点 OpenAPI 入口；用 `--mode all` 同时验证合法输入。受管 `evidence-contract-fuzz.yml` 通过 `schemathesis/action@v3` 支持手动调度或部署后复用，参数包括 `target_url` 及可选的 `max_examples`、`seed`、`mode`，并上传 JSON 与 JUnit 报告。认证凭据请通过 `EVIDENCE_FUZZ_AUTH_HEADER` secret 传入完整的 `Authorization: Bearer …`。

## 衔接前后端编码：从 OpenAPI 3.1 到端到端验证闭环

Evidence 本身不代写前后端业务代码，而是通过导出的标准契约与验收套件把「前后端并行联调」和「后端实现校准」串成自动化流水线：

1. **前端与后端共享类型与 Mock 起点**：`.evidence/delivery/release/openapi.json` 是**零私有扩展（不含 `x-evidence-*`）的标准 OpenAPI 3.1 文档**，并内嵌了基于领域故事生成的请求与只读响应样例。在路线图中的内建生成器落地前（见 [Roadmap](https://github.com/JayClock/Evidence/blob/main/ROADMAP.md)），前后端团队可直接用 `openapi-typescript`、`orval`、Prism 或 MSW 等 OpenAPI 生态工具生成类型定义（DTO / Client Types）与本地 Mock 服务，让前端开发不阻塞于后端实现。
2. **类 Hurl 思路的黑盒端到端验证流水线**：`.evidence/acceptance/evidence-acceptance.json`（及自动生成的 Bruno `.bru` 集合、端点切片索引）把领域故事编译成可重复执行的 HTTP 验证流水线——与 Hurl 等声明式 HTTP 测试工具同源，但内置了对 `Location` 与 HAL 超媒体链路的动态追踪、异步 `ev:result` 轮询、`readOnly` 派生字段覆盖拒收（HTTP `422` / `409`）与响应 Schema 漂移检查。本地切片式迭代开发可参阅 [用 Evidence 驱动 AI Coding](./ai-coding-workflow)。

<span id="演示-·-核对产物并验收逾期付款"></span>

## 实测采购签约接口

<DemoFilm scene="http-acceptance" title="服务端如何拒绝调用方覆盖总价？">
  在商品采购参考示例中，先用内置 Stub 调试，再切换到本地采购参考服务。直接签约返回 201 和 4,500 分。请求中额外提交只读总价，服务返回 422，错误指针指向 /total_amount_minor。
</DemoFilm>

片中实连只核对直接签约和覆盖总价这两个用例。检查报告时分开记录目标服务、状态码、字段指针和实际命中的断言。
