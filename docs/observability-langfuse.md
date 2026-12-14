# 桌面建模轨迹与评测回流

内置 Pi 每次 `session/prompt` 产生一条 trace，`invoke_agent evidence-pi` 是根 agent observation。每次模型请求生成独立的 `generate-model-response` generation，每次 MCP 调用生成并列的 `execute_tool <工具名>` tool observation。按 `gen_ai.conversation.id` 或 Langfuse 的 Sessions 查看整场访谈，按 `evidence.turn.id` 定位轮次。故事硬化的模型请求单独记录为 `generate-story-hardening-patch`，标签为 `evidence-hardening`。外部 ACP 助手使用各自的观测配置。

## 开启采集

默认关闭。要使用支持 Langfuse v4 写入的自托管实例或云端项目，在启动桌面应用的同一环境中设置 `LANGFUSE_PUBLIC_KEY`、`LANGFUSE_SECRET_KEY` 和 `LANGFUSE_BASE_URL`。后者是实例根地址，省略时使用 `https://cloud.langfuse.com`。应用通过 Langfuse SDK 向 `/api/public/otel/v1/traces` 发送带 Basic 认证的 OTLP/HTTP 请求。使用对应区域的项目密钥和地址。可用 `LANGFUSE_TRACING_ENVIRONMENT=development` 区分开发轨迹。

在仓库根目录复制模板，按需取消注释并填写 `.env.local` 中的配置。Git 会忽略 `.env.local`。

```sh
cp .env.example .env.local
```

使用 Bash 或 Zsh 加载配置并启动桌面端。

```sh
(set -a && source .env.local && set +a && pnpm desktop)
```

使用本地 collector 时，在 `.env.local` 中设置 `EVIDENCE_OTEL_ENDPOINT` 为完整的 OTLP traces URL，例如 `http://127.0.0.1:4318/v1/traces`。

显式端点优先，认证来自 `EVIDENCE_OTEL_HEADERS`。多个请求头用逗号分隔，值中的逗号和百分号需进行百分号编码。根 span 记录系统提示的 SHA-256 和轮次结束原因。每次 generation 记录实际模型、提供商、结束原因和 token 用量，分别计量缓存读写、可用的推理 token 与其他输入输出。Langfuse 使用模型费率估算成本，提供商返回账单金额时直接记录该金额。每次工具调用记录耗时、调用 ID 和错误标志。`run_sensors` 提取 `block` 的机器错误码，同一轮相邻两次体检有相同阻塞码时，根 span 带 `evidence.sensor_loop=true`。ACP 进程退出时会刷新待发送的 span。

默认只上报元数据。仅在接受将业务内容发给该观测平台时设置 `EVIDENCE_OTEL_CAPTURE_CONTENT=1`。启用后附带用户输入、助手可见回复、最近八条非系统消息的片段、模型可见推理、工具参数及成功结果。每段原文最多保留 2,048 个字符，并屏蔽常见凭据、邮箱及长号码。系统提示和原始异常消息只在本地处理。自由文本仍可能包含合同条款、姓名或其他业务标识，导入草稿需要人工复核。[Langfuse 的 OTLP 接入与字段映射](https://langfuse.com/integrations/native/opentelemetry)

## 反馈归属

桌面主进程按编辑器保存最近 100 个已采集轮次的 W3C trace context。操作完成后，`evidence.feedback` 以事件型子 span 写入原轮次。直连 Langfuse 时，也会以信号名写入数值 `0` 的 trace score，可在 Scores 中筛选评测候选。

| 操作         | 信号                 | 触发时机                                                 |
| ------------ | -------------------- | -------------------------------------------------------- |
| 撤销 AI 修改 | `undo_ai_write`      | 从该轮最后一次实际写入起 60 秒内，撤销了该轮已保留的事务 |
| 审阅中撤回   | `reject_patch`       | 成功撤回该轮待复核的补丁                                 |
| 手动覆盖     | `overwrite_ai_write` | 60 秒内，紧随保留之后的手动编辑重新替换了同一个字段      |
| 重新生成     | `retry_turn`         | 用户实际重新提交某条历史消息，反馈指向被重试的原轮次     |

同一轮每种信号只记一次。可用本地 collector 验证：在桌面请求一次明确写入，点击「保留修改」，在画布按 Cmd+Z（Windows/Linux 为 Ctrl+Z）。工具和 `undo_ai_write` 应与原轮具有相同的 trace ID 和父 span ID。

## 自动失败信号

内置 Pi 根据 MCP 的 `readOnlyHint` 识别写工具。直连 Langfuse 时，下列信号在根 observation 上附加 `eval-candidate`，并按 `traceId` 和信号名写入幂等的数值 0 分。导出到自定义 OTLP collector 时可以读取 `evidence.auto_failures`。

| 信号                    | 触发条件                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `sensor_loop`           | 同一轮相邻两次 `run_sensors` 返回相同的阻塞码                                                                    |
| `turn_error`            | 建模轮次报错、已结束的工具调用失败，或后台 L2 模型请求报错                                                       |
| `write_without_sensors` | 发起过写调用，轮次结束时仍有写调用未完成，或最后一次写调用结束后未成功运行 `run_sensors`。失败的写调用也需要体检 |

一次工具报错后即使恢复并完成任务，仍会保留该信号，供排查失败原因。用户主动取消本身不会产生 `turn_error`。已发生的写入仍参与写后体检检查。

## 从 trace 到回归用例

在仓库根目录运行。Node 22 自动读取 `.env` 和 `.env.local`，已有终端变量优先。以下命令使用同一组 Langfuse 项目密钥。

```sh
pnpm evals:trace <traceId>
pnpm evals:import-traces
pnpm evals:import-traces --trace-id <traceId>
pnpm evals:import-traces --session-id <sessionId>
pnpm evals:import-traces --tag eval-candidate
```

`evals:trace` 只更新本地 `tmp/traces/<traceId>.json`。诊断包包含分页取回的全部 observations，包括时间、父子关系、模型、用量、工具调用和服务端实际保存的输入输出。导入器再次屏蔽常见凭据和个人标识。历史采集未启用内容、采集时已截断的文本都无法还原。`tmp/` 已由 Git 忽略。

`evals:import-traces` 默认合并 0 分和 `eval-candidate` 标签两类候选。指定 `--tag`、`--trace-id` 或 `--session-id` 可限定范围。对于建模轮次和后台 L2 请求，命令同时更新本地诊断包并在 `libs/evidence-evals/promptfoo/cases/imported/` 新建 `<traceId前12位>.yaml`。重复导入会保留人工修改过的草稿。

草稿的 `metadata.sourceTraceId`、`langfuseUrl` 指向现场，`summary` 只记录模型、总 token、毫秒延迟、工具数、反馈和阻塞信号。根输入缺失时取首个 generation 内最新的用户消息。按会话导入时，首条用户消息写入 `vars.request`，其后的消息依次写入 `vars.turns`。仓库示例画布带 `workspaceExample` 时映射为 `vars.example`。其他画布从空模型开始，复核时补上必要的合成数据。L2 草稿标有 `mode: l2-hardening`，需用合成的范围和缺口替换现场模型快照。

1. 从诊断包核实失败轨迹。若 `needsRequest` 为真，补写最小合成请求，注明复现假设。
2. 将 `criterion` 改为一条可判 0/1 的业务标准，`checks` 写明必须成功的工具、模型结果和预算。复核用户文本和标识后，只提交最小用例。建模用例先加入 `capability.yaml`，后台补丁用例加入 `hardening.yaml`。
3. 用 `pnpm evals:capability --filter-pattern '^T01' --repeat 3 --no-cache` 单独回放。参考模型和真实裁判稳定通过 3/3 后，再将用例加入 `regression.yaml` 并同步消融和模型矩阵。

评测配置、指标口径及 CI 门禁见[建模 Agent 评测说明](../libs/evidence-evals/README.md)。
