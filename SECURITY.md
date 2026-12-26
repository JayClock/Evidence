# Security Policy / 安全策略

[English](#reporting-a-vulnerability) · [中文](#报告安全漏洞)

## Supported Versions

Security fixes are prioritized for the following branches and releases:

| Version / Branch                  | Supported                                         |
| --------------------------------- | ------------------------------------------------- |
| `main`                            | Yes                                               |
| Latest desktop release (`vX.Y.Z`) | Yes                                               |
| Older snapshots / tags            | Best effort; please upgrade to the latest release |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub Issues or Pull Requests.**

Report vulnerabilities privately through [GitHub Security Advisories](https://github.com/evidence-modeling/Evidence/security/advisories/new). Include:

- Affected component (Desktop workbench, CLI, MCP stdio bridge, built-in Pi harness, OTLP/Langfuse telemetry, or release artifacts)
- Exact version, commit SHA, or release tag, plus OS and Node.js version
- Minimal reproduction steps or proof-of-concept
- Potential impact and any suggested mitigation

We aim to acknowledge reports within **3 business days** and provide an assessment or remediation plan as soon as reproducible details are confirmed.

## Security Boundaries in Evidence

When deploying or operating Evidence, keep these architectural boundaries in mind:

1. **Credentials & Keyring Storage**: Desktop model API keys are persisted via Electron `safeStorage` when an OS keyring is available; otherwise keys stay in memory only until the app exits. Never commit API keys into `.evidence/` workspaces.
2. **Local MCP transport**: Evidence binds Streamable HTTP to `127.0.0.1` on an ephemeral port and verifies a fresh 256-bit bearer on every request. Requests with a mismatched Host or a browser Origin header are rejected. The `evidence mcp --stdio --bridge` adapter forwards to that listener. Pi's MCP credential is scoped to its editor. Treat the bearer in client configuration as a secret and attach only trusted local MCP clients.
3. **Opt-In Telemetry (`OTLP` / `Langfuse`)**: Tracing is **off by default** and sends metadata only unless `EVIDENCE_OTEL_CAPTURE_CONTENT=1` is explicitly set. Even with built-in credential/email/number redaction and the 2,048-character cap, free-form text in real contracts can still contain business identifiers.
4. **Acceptance Clock Header (`x-evidence-asof`)**: Only trusted test backends should honor `x-evidence-asof` sent by `evidence test --as-of`. Production services must never trust client-supplied business clocks or authorization headers.
5. **Native `oasdiff` Verification**: The lockfile pins the official npm packages and their integrity hashes. Evidence checks the executable version before comparing contracts.

---

## 报告安全漏洞

**请勿通过公开的 GitHub Issue 或 Pull Request 披露安全漏洞。**

请通过 [GitHub Security Advisories](https://github.com/evidence-modeling/Evidence/security/advisories/new) 提交私密漏洞报告，并附上：

- 受影响模块（桌面工作台、CLI、MCP stdio 桥接、内置 Pi 运行时、OTLP/Langfuse 遥测或安装包产物）
- 版本号或提交哈希、操作系统与 Node.js 版本
- 最小可复现步骤或 PoC
- 潜在影响范围与缓解建议

我们会在 **3 个工作日内** 确认收到报告，并在验证复现细节后推进修复与披露安排。
