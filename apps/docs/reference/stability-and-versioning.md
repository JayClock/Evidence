---
title: 稳定性策略与 Schema 演进
description: Evidence 快速迭代期的结构校验、确定性导出、外部协议与升级核验。
docType: reference
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:test
covers:
  - libs/evidence-schema/src/model/document.ts
  - libs/evidence-api/schemas/api-projection.schema.json
---

# 稳定性策略与 Schema 演进

Evidence 将模型源格式、导出契约与交互工作面划分为不同的稳定性等级，帮助业务仓库、二次集成者与 CI 流水线明确哪些接口可以长期锁定、哪些能力仍在快速迭代。

## 1. 内部契约

Evidence 处于快速迭代期。模型源文件、工作区配置、检查报告和导出产物均不设内部版本号。运行时按当前 Zod 结构校验输入，已发布的 JSON Schema 与运行时定义同步生成。履约规则统一使用 `CEL`。

升级工具链后，按当前 Schema 修正旧工作区的源文件，再运行 `evidence export` 重新生成交付产物。运行 `evidence export --verify` 逐字节比较磁盘内容与当前模型和配置的确定性导出结果。

`AcceptancePlan`、`ImplementationManifest`、`ImplementationPlan` 等 Evidence 自有交付契约使用 `kind`、`source` 和 `data`，每种契约按唯一的 `*.schema.json` 读取。旧派生产物从对应模型与配置重新导出，历史报告保留原件。[迁移工作区](./workspace-layout#迁移已有工作区)时同时更新这些文件的读者。

CLI 与桌面安装包继续使用工程发布版本。`openapi`、OpenAPI 的 `info.version` 和 Bruno 清单中的协议版本遵循外部规范。Evidence 导出的 OpenAPI 文档统一使用 `info.version: "0.0.0"`。用 `evidence diff` 比较实际 API 契约的兼容性。

## 2. 稳定契约与演进中能力分级

### 2.1 稳定契约（Stable Contracts）

以下边界直接面向下游前后端生成、第三方工具链与自动化 CI 门禁，变更遵循严格兼容与回归门禁：

- **8 份正式 JSON Schema**：随 `libs/evidence-schema/schemas/*.schema.json` 发布，与 `DomainModelDocumentSchema` 保持字段级同步。
- **零私有扩展 OpenAPI 3.1 投影**：`.evidence/delivery/release/openapi.json` 严格遵循标准 OpenAPI 3.1（`info.version` 固定为 `0.0.0`），不包含任何 `x-evidence-*` 私有扩展字段，超媒体链接固定使用标准 HAL。
- **CLI 退出码契约**（[`apps/cli/src/router.ts`](https://github.com/evidence-modeling/Evidence/blob/main/apps/cli/src/router.ts)）：
  - `0` 表示命令成功或验证策略允许继续。`test` 与 `verify acceptance` 允许的零执行或符合条件的 DoD pending 也返回 `0`。实际业务结论以报告为准。
  - `1` 表示参数或输入错误、静态检查失败、产物不一致、破坏性接口变更，或其他阻断验证的结果。
- **确定性导出与摘要**：`prettyCanonicalJson` / `compactCanonicalJson` 与路径排序 `SHA-256` 模型摘要保证相同模型在不同机器上逐字节可复现。

### 2.2 演进中能力（Evolving Surfaces）

以下工作面随产品打磨与模型能力迭代持续优化，集成方应通过接口自省而非硬编码内部细节来适配：

- **桌面工作台 UI 与快捷键**：画布交互布局、面板结构与右键/快捷操作随体验反馈持续完善。
- **AI 提示词与评测基线**：`libs/evidence-agent` 的系统提示词、消融段落与 `libs/evidence-evals` 的 Promptfoo 回归用例随模型能力演进持续调优。
- **MCP 工具描述与增量算子**：虽然核心工具通道保持统一，新算子与字段描述可能增补——外部 MCP 客户端（Cursor / Claude Desktop）应在每次连接时先调用 `tools/list` 读取当前工具 Schema。
- **桌面发布版本与分支**：`apps/desktop` 处于预发布演进期（详见 [CHANGELOG](https://github.com/evidence-modeling/Evidence/blob/main/CHANGELOG.md) 与 [ROADMAP](https://github.com/evidence-modeling/Evidence/blob/main/ROADMAP.md)）。

## 3. 升级与变更核验清单

升级 Evidence 工具链版本或变更业务模型后，按以下顺序核验兼容性与交付一致性：

```sh
# 1. 构建最新 CLI 并执行受作用域约束的静态检查
pnpm examples:fetch
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34

# 2. 逐字节校验 OpenAPI 3.1 与 HTTP 验收产物是否与当前导出结果一致
pnpm evidence export --workspace examples/commodity-rfp --verify

# 3. 如未同步，先重新导出并用原生 oasdiff 核对接口兼容性（需先执行 pnpm api:setup）
pnpm api:setup
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown

# 4. 在框架仓库内验证底层 Schema 契约单测与全部教学示例
pnpm nx test evidence-schema
pnpm examples:verify
```

- `evidence export --verify` 若报告缺失或差异，请用匹配的 CLI 重新导出并审阅 Git diff。如果只需刷新模板，用 `evidence export --github-only`。CI 的 CLI 需支持 `verify contract`、`verify acceptance` 和 `verify contract-fuzz`。详见 [CI 工作流升级](../how-to/ci-gates)。
- 若发布会移除接口，请运行 `evidence diff --review-removals` 核对清单，再设置废弃期限或确认下线。

## 延伸阅读

- [`evidence-schema` 契约库](/libraries/evidence-schema) — 查看类型化 AST 和校验 API。
- [DSL 与 JSON Schema 参考](/reference/dsl-schema) — 查阅全部 8 份正式 JSON Schema 契约。
- [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates) — 在业务仓库中固定工具链引用并运行 `oasdiff` 与 Regression/DoD 门禁。
