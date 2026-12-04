# 业务工作区文件结构与 Git 管理

每个 Evidence 业务工作区在项目根目录下维护一个 `.evidence/` 目录。对已有目录可执行 `pnpm evidence init --workspace <dir> --name <名称>` 初始化（不会覆盖已存在的 `.evidence/`）。

## 目录结构

```text
my-business-project/
├── .evidence/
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
│   │   └── release/                    # 显式导出的发布契约与拓扑（Git 必提交）
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # 编译后的 HTTP 黑盒验收清单（Git 必提交）
│   │   └── bruno/                      # 可选 Bruno 调试集合（--no-bruno 可省略）
│   ├── stories/                        # evidence story --export 生成的故事报告
│   ├── derived/                        # compile / lineage 生成的快照与溯源图
│   ├── reports/                        # test --write-reports 写出的测试报告
│   └── cache/                          # 本地缓存与内置会话日志（应由 .gitignore 忽略）
└── .github/workflows/
    ├── evidence-contract-gate.yml      # 受管静态检查与 oasdiff 门禁
    └── evidence-acceptance.yml         # 受管部署后 HTTP 黑盒验收工作流
```

## Git 提交与忽略边界

| 路径                                                                     | 职责与提交建议                                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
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
