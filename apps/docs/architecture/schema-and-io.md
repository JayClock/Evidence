---
title: 模块一：Schema 契约与工作区 IO
description: 解析 layer:schema (evidence-schema) 与 layer:io (evidence-model-io) 的分层架构、工作区安全边界与原子持久化。
docType: architecture
nxProjects:
  - evidence-schema
  - evidence-model-io
nxTargets:
  - evidence-schema:test
  - evidence-model-io:test
  - cli:build
covers:
  - libs/evidence-schema/src/index.ts
  - libs/evidence-model-io/src/index.ts
---

# 模块一：Schema 契约与工作区 IO

本模块位于全架构最底层的 `layer:schema` 与 `layer:io` 边界，负责**唯一真相源（`DomainModelDocument`）的语法/语义定义**与**工作区磁盘文件（`.evidence/`）的确定性读写**。

- **源码位置**：[`libs/evidence-schema`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-schema)、[`libs/evidence-model-io`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-model-io)
- **运行时边界**：`evidence-schema` 为 `platform:universal`（零 Node/DOM 依赖，浏览器与 Node 共用）；`evidence-model-io` 为 `platform:node`，独占磁盘 I/O 与路径防越界守卫。

---

## 1. 输入与输出边界

| 维度       | 说明                                                                                                                                                                           |
| :--------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **输入**   | 工作区 `.evidence/model/`（`model.json`、`entities/*.json`、`relationships/*.json`、`rules/*.json`、`stories/*.json`）及 `.evidence/config.json`、外部传入的 JSON Patch 请求。 |
| **输出**   | 经过 Zod 语法与跨对象语义校验的 `DomainModelDocument`（`schemaVersion: "10.0"`、`ruleLanguage: "CEL"`）、路径级诊断列表、以及排序后 bytes 计算得到的 `SHA-256` 模型摘要。      |
| **不变量** | 底层 Schema 层绝对不反向依赖域计算、API 投影或验收执行（`onlyDependOnLibsWithTags: []`）；所有受管路径禁止通过符号链接逃逸工作区根目录。                                       |

---

## 2. Schema 分层架构（`evidence-schema`）

[`libs/evidence-schema/src/index.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/src/index.ts) 按依赖从内到外组织为三层能力与两段校验：

1. **L0 原语层（`primitives/`）**
   - 标识与正则契约：`DomainIdSchema`、`AttributeNameSchema`、`CEL_VARIABLE_PATTERN`、`MODEL_VERSION_PATTERN`。
   - 值类型与 HTTP Schema 映射：`VALUE_TYPES` 与 `HTTP_VALUE_SCHEMAS`（确保 `int`/`uint`/`decimal`/`money`/`timestamp` 等在后续 OpenAPI 投影时口径一致）。
   - 规范化序列化：`prettyCanonicalJson` / `compactCanonicalJson` 与 `JsonPatchSchema`（RFC 6902）。
2. **L1 模型 AST（`model/`）**
   - `DomainModelManifestSchema`：声明 `schemaVersion: "10.0"`、`ruleLanguage: "CEL"` 与 `entryContextRefs`。
   - 四类核心 AST：`EntityASTSchema`（`context` / `participant` / `role` / `evidence`）、`RelationshipASTSchema`（`references` / `plays_role`）、`RuleASTSchema`（6 类规则）与 `DomainStoryASTSchema`（`primary` / `breach_branch` / `negative`）。
3. **L2 领域查询与两段校验（`queries/` & `validation/`）**
   - `DomainModelDocumentSyntaxSchema` 先完成结构合法性（`.strict()` 拒绝未知字段）；
   - `strictValidateDomainModel` 再执行跨对象语义校验（例如引用目标是否存在、`timeRole` 属性是否满足 `timestamp + required + keyData`、`source` 与 `derivedByRuleRef` 互斥、跨分支 `forkedFrom` 是否合法），产出稳定的诊断错误码供工具与 UI 消费。

---

## 3. 工作区发现与原子持久化（`evidence-model-io`）

磁盘适应层由 `evidence-model-io` 与 `evidence-model-core/adapters` 协同完成：

1. **工作区发现与安全边界**
   - `workspacePaths(root)` 解析 `.evidence/`、`model/`、`delivery/`、`config.json` 与 `deployment.overlay.json`。
   - CLI 默认从当前目录向上查找最近的 `.evidence` 目录，**不跨越 Git 仓库边界**；同时对读取与写入路径校验 `realpath` / `lstat`，阻止符号链接逃逸。
2. **确定性解析与摘要**
   - `readModelDirectory` / `readModelRoot` 仅读取受管文件清单与四类源树（忽略其它目录及派生产物），随后交给 `parseModelSourceFiles` 按固定命名约定解析。
   - `modelDigestOf` 按相对路径排序后逐文件计算 `path -> sha256(bytes)` 再汇总为整体 `SHA-256`，因此移动整个仓库目录不会改变摘要，而任何单字节变动都能被主进程与 API 加载器感知。
3. **幂等与原子写回**
   - `writeModelDirectory` 对比待写内容与磁盘现有字节：**字节完全一致的文件直接跳过**，变更的文件通过同目录临时文件 + `rename` 原子替换，不再属于文档的受管 JSON 文件从源树清理。
   - 支持传入 `expectedFiles` 做乐观并发冲突检测，防止桌面端覆盖外部编辑器或 `git checkout` 的新修改。

---

## 4. 最小验证命令

```sh
# 1. 运行 Schema 与 IO 层单测
pnpm nx test evidence-schema
pnpm nx test evidence-model-io

# 2. 用官方样例验证工作区发现与模型统计
pnpm nx build cli
pnpm evidence inspect --workspace examples/commodity-rfp --json
```

> 参考关联：[`evidence-schema` 契约库](/libraries/evidence-schema) · [DSL 与 JSON Schema 参考（FM v10）](/reference/dsl-schema) · [工作区目录与 Git 管理](/reference/workspace-layout)
