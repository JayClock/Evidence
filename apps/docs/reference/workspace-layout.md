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
│   ├── config.json                     # 工作区配置
│   ├── deployment.overlay.json         # [可选] 部署单元划分规则
│   ├── model/                          # 领域模型唯一真相源（Git 必提交）
│   │   ├── model.json                  # 清单、entryContextRefs 与来源文本
│   │   ├── entities/*.json             # 上下文、参与方、角色与业务凭证
│   │   ├── relationships/*.json        # references 与 plays_role 关系
│   │   ├── rules/*.json                # CEL 派生、前置、完成与违约规则
│   │   └── stories/*.json              # 主流程、违约分支与负向场景
│   ├── delivery/
│   │   ├── selection.json              # [可选] 显式选择的发布路由
│   │   ├── openapi.json / contexts/    # 桌面自动刷新的上下文草稿与阻塞状态
│   │   └── release/                    # 生成的发布契约与拓扑（Git 必提交）
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # 编译后的 HTTP 黑盒验收清单（Git 必提交）
│   │   ├── bruno.json / *.bru          # 可选 Bruno 调试集合
│   │   └── index/                      # 启用 Bruno 时生成的契约索引
│   ├── stories/                        # evidence story --export 生成的故事报告
│   ├── derived/                        # compile / lineage 生成的快照与溯源图
│   ├── reports/                        # test --write-reports 写出的测试报告
│   └── cache/                          # 本地缓存与内置会话日志（应由 .gitignore 忽略）
└── .github/workflows/
    ├── evidence-contract-gate.yml      # 受管静态检查与 oasdiff 门禁
    ├── evidence-acceptance.yml         # 受管部署后 HTTP 黑盒验收工作流
    └── evidence-contract-fuzz.yml      # 受管 OpenAPI 契约模糊测试工作流
```

## 共享设置

在桌面端打开工作区后，按 `Cmd/Ctrl+,` 进入「项目与交付」。保存后会把完整设置写入 `.evidence/config.json`，请将这个文件随模型提交。CLI 与 GitHub Actions 从同一文件读取默认值。下面是一个采用内置默认值的配置。

```json
{
  "version": 1,
  "delivery": {
    "hypermediaFormat": "hal",
    "bruno": true,
    "agentsMd": true,
    "githubWorkflows": true,
    "deploymentOverlay": false
  },
  "acceptance": {
    "timeoutMs": 5000,
    "concurrency": 4,
    "allowDrift": false,
    "allowPending": false
  }
}
```

`timeoutMs` 必须为 500–120000 的整数，`concurrency` 必须为 1–32 的整数。`allowPending` 仅作用于 `dod` 门禁。`hypermediaFormat` 支持 `hal` 和 `hal-forms`。更改格式会改变响应媒体类型，保存后请核对客户端和下游契约。

部署单元开关启用时，需要提供有效的 `.evidence/deployment.overlay.json`。可在设置的「部署单元切分」页编辑默认单元、上下文和路由映射。接口勾选仍在「交付中心」，记录于 `.evidence/delivery/selection.json`。

CLI 显式参数优先于共享设置。旧文件 `{"version":1}` 仍可使用，缺省的超媒体格式从现有发布契约读取，缺省部署开关沿用映射文件探测。桌面端对缺省的 Bruno 与工作流开关沿用产物探测，CLI 默认生成工作流，并在校验旧验收目录时识别是否已生成 Bruno。`evidence init --no-github` 会写入工作流关闭设置。

将 `delivery.agentsMd` 设为 `false` 可关闭 CLI 对根目录 Agent 文件中 Evidence 区块的同步和校验；仍会生成工作区索引。

关闭 Bruno 或 GitHub Actions 工作流会停止该类文件的同步与校验，已有文件可按需从 Git 手动移除。GitHub 会继续识别已提交的工作流。桌面端保存显式的超媒体或部署设置后，会从已落盘的模型同步发布契约和验收产物。API 草稿阻断时保留上一版发布契约与验收套件。

## Git 提交与忽略边界

| 路径                                                                     | 职责与提交建议                                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `.evidence/config.json`                                                  | 桌面端、CLI 与 CI 共同读取的交付和验收设置，随模型提交。                                    |
| `.evidence/model/`                                                       | 业务真相源，每次模型修改后随 PR 一并提交与评审。                                            |
| `.evidence/deployment.overlay.json`、`.evidence/delivery/selection.json` | 影响部署单元与路由选择的配置，需随模型提交以保证导出可复现。                                |
| `.evidence/delivery/release/`、`.evidence/acceptance/`                   | 供后端实现、CI 核对与 `oasdiff` 基线对比的正式交付物；提交前用 `export --verify` 核对一致。 |
| `.github/workflows/evidence-*.yml`                                       | `export` 托管的 CI 工作流，置于业务仓库根目录（跳过可传 `--no-github`）。                   |
| `.evidence/stories/`                                                     | 离线可读故事报告；若接入类似 `examples:verify` 的一致校验，须用 `story --export` 同步提交。 |
| `.evidence/delivery/` 根部草稿                                           | 桌面端按已保存模型实时刷新以显示阻塞原因，无需替代 `release/` 提交。                        |
| `.evidence/cache/`、`.evidence/reports/`                                 | 运行时本地会话与单次测试报告，建议保留在 `.gitignore` 中。                                  |

## 持久化与冲突检测

- 桌面工作台在保留修改或手动编辑后会自动异步落盘（`Cmd/Ctrl+S` 可立即刷盘并触发草稿重投影），采用临时文件与单文件原子替换。
- 当外部（如 `git checkout` 或其他编辑器）改写磁盘上的 `.evidence/model/` 时，主进程通过摘要对比检测到外部变动并在状态栏提示。此时本地写入暂停，点击 **「重新加载」** 会以磁盘最新内容为准并放弃当前窗口尚未写出的局部改动。
