---
title: 业务工作区文件结构与 Git 管理
description: .evidence/ 目录树结构、共享配置 config.json、Git 提交与忽略边界以及外部编辑冲突检测说明。
docType: reference
nxProjects:
  - evidence-model-io
  - cli
nxTargets:
  - evidence-model-io:test
covers:
  - libs/evidence-model-io/src/workspace.ts
  - libs/evidence-model-io/src/workspaceConfig.ts
---

# 业务工作区文件结构与 Git 管理

每个 Evidence 业务工作区在项目根目录下维护一个 `.evidence/` 目录。对已有目录可执行 `pnpm evidence init --workspace <dir> --name <名称>` 初始化（不会覆盖已存在的 `.evidence/`）。

## 目录结构

```text
my-business-project/
├── AGENTS.md                           # 受管 Evidence 区块；CLAUDE.md 仅在已有时同步
├── .evidence/
│   ├── INDEX.md                        # 生成的工作区导航
│   ├── markdown.json                   # Markdown 重建范围与输入摘要
│   ├── config.json                     # 工作区配置
│   ├── model/                          # 领域模型唯一真相源（Git 必提交）
│   │   ├── model.json                  # 清单、entryContextRefs 与来源文本
│   │   ├── entities/*.json             # 上下文、参与方、角色与业务凭证
│   │   ├── relationships/*.json        # references 与 plays_role 关系
│   │   ├── rules/*.json                # CEL 派生、前置、完成与违约规则
│   │   ├── stories/*.json              # 主流程、违约分支与负向场景
│   │   ├── read-stories/*.json         # 查阅故事、角色和前置步骤
│   │   ├── domain-stories/*.json       # 领域聚合的建档、读写和删除步骤
│   │   └── journeys/*.json             # 旅程起点、前置替换与角色绑定
│   ├── delivery/
│   │   ├── release/                    # openapi.json、topology.json、interaction-map.json、delivery-status.json
│   │   ├── docs/                       # index.html 与本地 Scalar 资源
│   │   ├── development/                # 按需发布 manifest.json、types/ 与 mock/
│   │   └── implementation/             # manifest.json、slices/、共用协议和排查依据
│   │       ├── plan.json               # 任务、批次与场景前置
│   │       ├── tasks.md                # 分派任务
│   │       └── interactions.md         # 按角色和调用实例组织的业务说明
│   ├── acceptance/
│   │   ├── evidence-acceptance.json     # HTTP 验收计划
│   │   ├── evidence-output-digests.json # 受管验收产物摘要
│   │   ├── bruno-tool-binding.json      # 流程、调用实例和义务映射
│   │   └── bruno.json / *.bru           # Bruno 集合和生成的 README.md
│   ├── stories/                        # stories.json 及据此重建的 story.md、journeys.md
│   ├── derived/                        # compile / lineage 生成的快照与溯源图
│   ├── reports/                        # verify 与 test --write-reports 写出的运行报告
│   └── cache/                          # 本地缓存与内置会话日志（应由 .gitignore 忽略）
└── .github/workflows/
    ├── evidence-contract-gate.yml      # 受管静态检查与 oasdiff 门禁
    ├── evidence-acceptance.yml         # 受管 HTTP 服务验收工作流
    └── evidence-contract-fuzz.yml      # 受管 OpenAPI 契约模糊测试工作流
```

## 迁移已有工作区

1. 停止 `export --watch`，关闭桌面工作区。将模型、配置、发布目录、工作流、用户维护的绑定和历史报告备份到同一份快照，记录配套的 CLI、桌面端和 CI 版本。凭据仍放在原有的安全存储中。
2. 新版本严格拒绝故事步骤的 `observations`。按错误指出的文件和步骤定位旧声明，连同故事 ID、步骤 ID、角色和时机交给产品测试团队。用角色权限和查阅故事表达读取要求，用 `expect` 保留业务结果断言。**先征得模型维护者同意，再从源文件中移除旧字段。** 对 `.evidence/config.json` 中已退役的 `delivery.bruno`、`delivery.hypermediaFormat` 也先审阅再移除。
3. 同步升级 CLI、桌面端与 CI，更新下游读取脚本和调用工作流。先执行 `evidence check`。只清理可验证归属且内容未改动的旧受管文件。发现无效模型、局部改动、归属不明或 `WORKFLOW_NOT_MANAGED` 时，列出冲突并停止，避免部分覆盖。若旧清单无法识别，经确认后将旧发布目录整体移到备份处，保留模型和配置。不要删除自定义工作流、用户绑定、凭据或历史报告。
4. 在工作区根目录执行完整的 `evidence export`，再执行 `evidence export --verify`。审阅差异，并用 [`render`](./cli#render) 在仅含本次发布 JSON 的副本上重建文档。只更新工作流时，用 `evidence export --github-only`，确认只有受管 YAML 变化。详见 [CI 门禁](../how-to/ci-gates)。
5. 用 `evidence diff` 对比接口，在授权的隔离测试环境中运行 HTTP 验收。若基线仍使用拆分 OpenAPI，先在独立工作区从基线自己的模型版本重建。检查实际执行数和报告结论。历史报告仅供查阅。

**更新读取脚本。** 从 `delivery/release/openapi.json` 读取自包含契约，按 `delivery/implementation/manifest.json` 找到能力卡。`plan.json` 的前端任务通过 `operationRefs` 指向业务操作。服务和验证任务的 `obligationRefs` 只引用 HTTP 义务。执行步骤和策略见 `acceptance/evidence-acceptance.json` 的 `data.flows[].steps` 与 `data.execution`，Bruno 映射见 `acceptance/bruno-tool-binding.json`。前端测试由[产品仓库维护](../how-to/ai-coding-workflow)。

**中断与回退。** 先在备份副本上演练中断和恢复。如果升级中断，或文档重建、接口对比、服务验收失败，停止所有写入，保留失败记录。从同一快照一起恢复工具版本、模型、配置、交付物和 CI 工作流。用旧版工具确认工作区可读、原交付物可核验后再恢复监听。不要混用新旧版本。

**计划升级与回退演练。** 同时备份外部读取程序及其版本。即使关闭所有开发产物，新版读取程序也会拒绝含 `data.exampleValues` 的旧计划。在副本中确认旧计划被拒绝，按[读取说明](../libraries/evidence-acceptance)切换到 `data.examples` 和 `step.exampleRef`，按新 Schema 完整导出并核验。再在副本中将旧快照、旧版读取程序和配套工具一起恢复，用旧版 `evidence export --verify` 检查。保存两次结果和历史报告。不要跨版本拼接计划、契约或场景。

## 共享设置

在桌面端打开工作区后，按 `Cmd/Ctrl+,` 进入「项目与交付」。保存后会把完整设置写入 `.evidence/config.json`，请将这个文件随模型提交。CLI 与 GitHub Actions 从同一文件读取默认值。下面是一个采用内置默认值的配置。

```json
{
  "delivery": {
    "agentsMd": true,
    "githubWorkflows": true
  },
  "acceptance": {
    "timeoutMs": 5000,
    "concurrency": 4,
    "allowDrift": false,
    "allowPending": false
  }
}
```

`timeoutMs` 必须为 500–120000 的整数，`concurrency` 必须为 1–32 的整数。`allowPending` 仅作用于 `dod` 门禁。成功响应使用固定媒体类型 `application/hal+json`，操作方法和输入 Schema 由 OpenAPI 3.1 声明。

发布目录中的 `openapi.json` 是自包含文档，所有引用均指向文件内部。`topology.json` 记录业务上下文、异步缝隙与变化点，`interaction-map.json` 列出角色、入口关系、状态迁移和错误分类。`stories/journeys.md` 的每个步骤链接到对应操作。保留同目录资源，打开 `.evidence/delivery/docs/index.html` 即可用 Scalar 离线浏览发布契约。

CLI 显式参数优先于共享设置。配置中的未知字段会导致校验失败；未指定的字段采用内置默认值，不从发布产物推断。`evidence init --no-github` 会写入工作流关闭设置。

将 `delivery.agentsMd` 设为 `false` 可关闭 CLI 对根目录 Agent 文件中 Evidence 区块的同步和校验；仍会生成工作区索引。

关闭 GitHub Actions 工作流会停止该类文件的同步与校验；GitHub 会继续识别已提交的工作流。桌面端及 `evidence export --watch` 在已保存模型通过校验后刷新发布契约和全部验收产物。模型校验阻断或验收目录存在外部修改时保留上一版契约与验收套件。待确认假设只记入 `release/delivery-status.json`，不会截断编译。CI 通过 `evidence verify contract` 严格检查。

### 可选开发产物

将以下片段合并到 `.evidence/config.json`。两个列表均可省略，省略 `delivery.development` 时全部关闭。未知或重复的目标会导致校验失败。

```json
{
  "delivery": {
    "development": {
      "types": ["typescript"],
      "mock": ["http", "msw"]
    }
  }
}
```

| 选择                        | `.evidence/delivery/development/` 下的文件                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| 任一目标                    | `manifest.json` 记录目标、路径、生成器版本、输入与输出摘要、覆盖范围和缺口，不含自身摘要。               |
| `types` 包含 `typescript`   | `types/api.d.ts` 由固定版本的 `openapi-typescript` 根据发布的 OpenAPI 3.1 Schema 生成。                  |
| `mock` 包含 `http` 或 `msw` | `mock/scenarios.json` 记录两个入口共用的有序请求和响应。只有 `http` 启用 [`evidence mock`](./cli#mock)。 |
| `mock` 包含 `msw`           | `mock/msw/handlers.ts` 导出 `handlersFor` 和 `reset`。下游项目自行安装 MSW、注册 worker 并管理启停。     |

桌面保存和 `export --watch` 按相同选择同步，不会启动服务。停用某个目标时，移除对应选项后执行完整的 `evidence export` 和 `evidence export --verify`。只有归属可核验且未经修改的受管文件才会删除。发生冲突时，保留本地修改，将手写声明或处理器移出受管路径再重试。全部关闭后仍能直接使用 OpenAPI 和 HTTP 计划，无需安装 TypeScript 或 MSW。参见[采购签约与场景回放](../guide/examples#采购签约与场景回放)。

## Git 提交与忽略边界

| 路径                                           | 职责与提交建议                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.evidence/config.json`                        | 桌面端、CLI 与 CI 共同读取的交付和验收设置，随模型提交。                                 |
| `.evidence/model/`                             | 业务真相源，每次模型修改后随 PR 一并提交与评审。                                         |
| `.evidence/delivery/`、`.evidence/acceptance/` | 发布契约、离线参考、实现切片与验收产物。提交前用 `export --verify` 核验。                |
| `.github/workflows/evidence-*.yml`             | `export` 托管的 CI 工作流，置于业务仓库根目录（跳过可传 `--no-github`）。                |
| `.evidence/stories/`                           | `export` 生成 `story.md` 与 `journeys.md`。随发布契约提交，使用 `export --verify` 校验。 |
| `.evidence/cache/`、`.evidence/reports/`       | 运行时本地会话与单次测试报告，建议保留在 `.gitignore` 中。                               |

## 持久化与冲突检测

- 桌面工作台在轮次自动生效或手动编辑后会自动异步落盘（`Cmd/Ctrl+S` 可立即刷盘并触发交付产物同步），采用临时文件与单文件原子替换。
- 当外部（如 `git checkout` 或其他编辑器）改写磁盘上的 `.evidence/model/` 时，CLI 运行时通过摘要对比检测到外部变动并在状态栏提示。此时本地写入暂停，点击 **「重新加载」** 会以磁盘最新内容为准并放弃当前窗口尚未写出的局部改动。
