# 桌面建模轨迹与评测回流

内置 Pi 每次 `session/prompt` 产生一条 trace，`invoke_agent evidence-pi` 是根 agent observation。每次模型请求生成独立的 `generate-model-response` generation，每次 MCP 调用生成并列的 `execute_tool <工具名>` tool observation。按 `gen_ai.conversation.id` 或 Langfuse 的 Sessions 查看整场访谈，按 `evidence.turn.id` 定位轮次。故事硬化的模型请求单独记录为 `generate-story-hardening-patch`。外部 ACP 助手使用各自的观测配置。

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

## 导入 Promptfoo 草稿

配置读取项目用的 `LANGFUSE_BASE_URL`、`LANGFUSE_PUBLIC_KEY` 和 `LANGFUSE_SECRET_KEY`，在仓库根目录执行：

```sh
pnpm evals:import-traces --tag eval-candidate
```

命令通过 Observations v2 和 Scores v3 分页读取指定标签或数值评分为 0 的 trace，仅处理 Evidence 的建模轮次。每条 trace 在 `libs/evidence-evals/promptfoo/cases/imported/` 生成一个 YAML 文件，同一 trace 重跑保留已有草稿。`metadata.observed` 是初始轨迹快照，只含已知工具的调用顺序、反馈种类、传感器错误码及循环标志。没有采集用户文本时，`metadata.needsRequest` 为 `true`，请用合成业务场景补写 `vars.request`。

先检查脱敏，将 `vars.criterion` 改成一条可判 0/1 的业务标准，并在 `vars.checks` 写入期望的工具或模型断言。历史中调用过的工具可能正是失败原因，故只保存在快照中。草稿提供合成的空模型作为 `vars.document` 初始快照。需要非空画布时补写脱敏的实体与关系，或移除 `vars.document` 并指定仓库中的 `vars.example`。配置评测模型与裁判后，可单独试跑草稿：

```sh
pnpm exec promptfoo eval -c libs/evidence-evals/promptfoo/capability.yaml \
  --tests "$PWD/libs/evidence-evals/promptfoo/cases/imported/<文件名>.yaml" \
  -o dist/evals/imported.json
```

单独试跑的结果写入 `dist/evals/imported.json`。复核后将用例以 `file://cases/imported/<文件名>.yaml` 加入 `capability.yaml` 的 `tests`，用 `pnpm evals:capability` 运行完整能力集。结果稳定后再纳入 `regression.yaml`。[评测模型、裁判及断言配置](../libs/evidence-evals/README.md)
