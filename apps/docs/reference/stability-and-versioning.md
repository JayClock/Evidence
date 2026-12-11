---
title: 稳定性策略与 Schema 演进
description: 说明 FM v13（schemaVersion 13.0）、API 投影（15.0）、OpenAPI 3.1 零私有扩展契约、CLI 退出码的分级稳定性承诺与升级核验清单。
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

## 1. 版本标识与语义化演进策略

仓库内各层产物分别通过显式版本号锁定边界：

| 层次                     | 常量 / 字段                                   | 当前版本               | 定义位置                                                                                                                                                      |
| :----------------------- | :-------------------------------------------- | :--------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **履约模型源（FM AST）** | `FM_SCHEMA_VERSION` / `ruleLanguage`          | `"13.0"` / `"CEL"`     | [`libs/evidence-schema/src/model/document.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/src/model/document.ts)                     |
| **用户业务模型版本**     | `manifest.version`（`MODEL_VERSION_PATTERN`） | SemVer（如 `"1.0.0"`） | [`libs/evidence-schema/src/primitives/identifiers.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/src/primitives/identifiers.ts)     |
| **静态检查报告**         | `FM_CHECK_VERSION`                            | `6`                    | [`libs/evidence-model-core/src/validation/fmCheck.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-model-core/src/validation/fmCheck.ts)     |
| **API 投影**             | `schemaVersion`                               | `"15.0"`               | [`libs/evidence-api/schemas/api-projection.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-api/schemas/api-projection.schema.json) |
| 验收套件                 | `version`                                     | 17                     | `evidence export --tests`                                                                                                                                     |
| 工作区配置               | `version`                                     | 2                      | `.evidence/config.json`                                                                                                                                       |

### 兼容演进与破坏性升级边界

- **向后兼容增补（保持 `schemaVersion: "13.0"`）**：新增可选实体/属性字段、扩展 `ValidationCode` 静态诊断或 `ModelAdvisoryCode` 非阻断建议、补充新的受控算子或只读查询接口，不要求既有 `.evidence/model/` 源文件修改格式即可继续通过校验。
- **破坏性变更（递增主版本常量）**：修改或移除必填字段、收紧现有枚举或路径语义、更改 `FmCheckReport` 结构（递增 `FM_CHECK_VERSION`）或更改投影快照输出格式（递增 API 投影 `schemaVersion`）。
- **规则语言锁定**：模型层规则表达式统一使用原生 `CEL`（`FM_RULE_LANGUAGE = "CEL"`），避免跨运行时方言漂移。

从 FM v11 升级时，将每个 `anchorRef` 改为目标基数 `1..1` 的主要 `references` 边，只保留对终局询价或报价的签约引用。若入口必须放在顶层，显式声明 `entryPlacement: "top_level"`。更新 `schemaVersion` 为 `12.0`，检查经渠道签约时自动带出的字段，再重新导出故事和验收产物。

从 FM v12 升级时，按上下文拆分故事。前置事实使用 `prerequisites`，中途协作用 `role.evidence` 槽位与 `journeys/` 绑定。更新版本为 `13.0` 后重新导出。

## 2. 稳定契约与演进中能力分级

### 2.1 稳定契约（Stable Contracts）

以下边界直接面向下游前后端生成、第三方工具链与自动化 CI 门禁，变更遵循严格兼容与回归门禁：

- **8 份正式 JSON Schema**：随 `libs/evidence-schema/schemas/*.schema.json` 发布，与 `DomainModelDocumentSchema` 保持字段级同步。
- **零私有扩展 OpenAPI 3.1 投影**：`.evidence/delivery/release/openapi.json` 严格遵循标准 OpenAPI 3.1（`info.version` 映射业务模型 `manifest.version`），不包含任何 `x-evidence-*` 私有扩展字段，超媒体链接固定使用标准 HAL。
- **CLI 退出码契约**（[`apps/cli/src/router.ts`](https://github.com/JayClock/Evidence/blob/main/apps/cli/src/router.ts)）：
  - `0`：命令成功执行（含 `--help`、`--version`，以及 `evidence test --gate dod --allow-pending` 下无执行报错或严格漂移的待完成状态）。
  - `1`：参数/输入错误、静态检查失败、`evidence export --verify` 字节不一致、`evidence diff` 检出破坏性接口变更，或黑盒 HTTP 验收失败。
- **确定性导出与摘要**：`prettyCanonicalJson` / `compactCanonicalJson` 与路径排序 `SHA-256` 模型摘要保证相同模型在不同机器上逐字节可复现。

### 2.2 演进中能力（Evolving Surfaces）

以下工作面随产品打磨与模型能力迭代持续优化，集成方应通过接口自省而非硬编码内部细节来适配：

- **桌面工作台 UI 与快捷键**：画布交互布局、面板结构与右键/快捷操作随体验反馈持续完善。
- **AI 提示词与评测基线**：`libs/evidence-agent` 的系统提示词、消融段落与 `libs/evidence-evals` 的 Promptfoo 回归用例随模型能力演进持续调优。
- **MCP 工具描述与增量算子**：虽然核心工具通道保持统一，新算子与字段描述可能增补——外部 MCP 客户端（Cursor / Claude Desktop）应在每次连接时先调用 `tools/list` 读取当前工具 Schema。
- **桌面发布版本与分支**：`apps/desktop` 处于预发布演进期（详见 [CHANGELOG](https://github.com/JayClock/Evidence/blob/main/CHANGELOG.md) 与 [ROADMAP](https://github.com/JayClock/Evidence/blob/main/ROADMAP.md)）。

## 3. 升级与变更核验清单

升级 Evidence 工具链版本或变更业务模型后，按以下顺序核验兼容性与交付一致性：

```sh
# 1. 构建最新 CLI 并执行受作用域约束的静态检查
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34

# 2. 逐字节校验 OpenAPI 3.1 与 HTTP 验收产物是否与当前投影版本同步
pnpm evidence export --workspace examples/commodity-rfp --verify

# 3. 如未同步，先重新导出并用原生 oasdiff 核对接口兼容性（需先执行 pnpm api:setup）
pnpm api:setup
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown

# 4. 在框架仓库内验证底层 Schema 契约单测与全部教学示例
pnpm nx test evidence-schema
pnpm examples:verify
```

- **若 `evidence export --verify` 报错**：说明当前工具链版本或模型变更影响了导出产物，重新运行 `pnpm evidence export --workspace <dir>` 刷新 `.evidence/delivery/release/`、`.evidence/acceptance/` 与受管工作流，并审阅 Git Diff。
- **若 `evidence diff` 报出破坏性变更**：说明旧客户端或线上实现将受影响，需先在 `selection.json` 或业务模型中评估兼容过渡，再推进部署。

## 延伸阅读

- [`evidence-schema` 契约库](/libraries/evidence-schema) — 查看 `FM_SCHEMA_VERSION` 与类型化 AST / 校验 API。
- [DSL 与 JSON Schema 参考（FM v13）](/reference/dsl-schema) — 查阅全部 8 份正式 JSON Schema 契约。
- [接入 CI 契约与双门禁 HTTP 验收](/how-to/ci-gates) — 在业务仓库中固定工具链引用并运行 `oasdiff` 与 Regression/DoD 门禁。
