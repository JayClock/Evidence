# 接入 CI 契约与双门禁 HTTP 验收

<script setup>
import { withBase } from 'vitepress'
</script>

Evidence 支持将建模产物和自动化门禁直接托管进业务仓库的 Git 工作流，把静态一致性、OpenAPI 兼容性与部署后的黑盒验收串成流水线。

## 第一步：导出并提交业务工作区产物

当业务模型位于独立项目仓库（设路径为 `$MODEL_DIR`）时，在 Evidence 框架仓库运行导出命令：

```sh
pnpm evidence export --workspace "$MODEL_DIR"
```

将以下目录随模型改动一并审阅并提交到业务仓库：

- `.evidence/model/`：领域模型源文件；
- `.evidence/delivery/selection.json`（如有）与 `.evidence/delivery/release/`：已发布的聚合契约、按 Context 拆分契约与部署单元契约；
- `.evidence/acceptance/`：编译后的 HTTP 验收清单与可选 Bruno 调试集合；
- `.github/workflows/evidence-*.yml`：受管 CI 工作流（仅刷新工作流可加 `--github-only`）。

### 静态契约门禁（`evidence-contract-gate.yml`）

受管工作流在每次 `push` 与 Pull Request 上自动执行：

1. `evidence check`（静态一致性检查）；
2. `evidence export --verify`（防止改了模型却忘了重新导出）；
3. PR 阶段逐上下文运行原生 `oasdiff` 契约兼容性检查与已移除上下文检测。

::: tip 固定工具链版本
可以在业务仓库的变量中配置 `EVIDENCE_FRAMEWORK_REPOSITORY` 和 `EVIDENCE_FRAMEWORK_REF`，把 CI 使用的工具链固定到生成导出物时的同一提交。
:::

本地对比基线与目标版本的接口差异（需先执行 `pnpm api:setup`）：

```sh
pnpm evidence diff "$BASE_DIR" "$MODEL_DIR" --format markdown
# 只比较单个已发布的上下文：
pnpm evidence diff "$BASE_DIR" "$MODEL_DIR" --context <context-uuid>
```

## 第二步：部署后运行 Regression / DoD 双门禁

将服务部署到可重置状态的测试环境（地址记为 `$TEST_URL`）后，对比基线工作区 `$BASE_DIR` 与当前工作区 `$MODEL_DIR`：

```sh
pnpm evidence test --workspace "$MODEL_DIR" --gate regression --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
pnpm evidence test --workspace "$MODEL_DIR" --gate dod --baseline-workspace "$BASE_DIR" --target "$TEST_URL"
```

| 门禁                            | 运行的用例范围                                     | 典型用途                                                                                                      |
| ------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **`regression`**                | 运行基线工作区中的已有故事流程。                   | 确保历史业务闭环没有被新代码破坏。                                                                            |
| **`dod`（Definition of Done）** | 计算流程指纹差异，只运行**新增或发生变化**的流程。 | 把“需求是否真做完”从 PR 口头陈述或自然语言 Spec 自查变成客观黑盒门禁；未实现项即使标记 `pending` 也不算通过。 |

> [!WARNING]
> 若省略 `--baseline-workspace`，两种门禁都会改为按模型中的同名标签（`regression` / `dod`）筛选流程。另外，不同分支故事常常共用前置单据 ID，在两轮运行之间务必重置测试服务的账本数据。

受管的 `evidence-acceptance.yml` 支持在 GitHub Actions 手动调度，也可在你的部署工作流末尾以 `uses: ./.github/workflows/evidence-acceptance.yml` 复用调用，传入必填 `target_url` 以及可选参数 `scope`、`stub_map`、`gate`、`concurrency`。

## 第三步：分服务验收、Stub 映射与 CI 报告

- **分服务验收（`--scope` + `--stub-map`）**：
  当只需验收某一个 Context 或部署单元时，使用 `--scope <context-or-unit-id>`，并通过 JSON 文件把依赖服务映射到对应的 HTTP stub 地址：
  ```json
  {
    "85fe38d7-592d-58c1-b742-015d970fd273": "http://127.0.0.1:8081"
  }
  ```
  ```sh
  pnpm evidence test --workspace "$MODEL_DIR" --scope 3cfa87d0-ea5c-5e09-8f99-f72ccd3f5bc6 --stub-map ./stubs.json --target "$TEST_URL"
  ```
- **放宽选项**：默认情况下，响应体 Schema 漂移会导致门禁失败。可按需传入 `--allow-drift`（将漂移降为报告提醒），或在 `dod` 门禁传入 `--allow-pending`（容许尚在开发中的断言保持 pending，但执行异常或严格漂移依然阻断）。
- **报告导出**：添加 `--report junit` 在标准输出生成 JUnit XML，或加 `--write-reports` 将 JSON、Markdown 与 JUnit 三份报告一并写入 `.evidence/reports/`。

## 演示 · 核对产物并验收逾期付款

<div class="ev-media-frame">
  <video controls playsinline loading="lazy" preload="none" width="1360" height="880" aria-label="核对产物并验收逾期付款" :poster="withBase('/media/http-acceptance.jpg')" :src="withBase('/media/http-acceptance.webm')"></video>
</div>

> 终端实录节选：`WS` 指向内容专栏订阅案例，`TEST_URL` 指向本地测试服务。订阅和账单各返回 `201`，超时第 25 小时尝试确认到账按契约返回 `409`。
