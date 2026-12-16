# 桌面剧本预演

在有图形会话的机器上运行。先从仓库根目录执行 `pnpm install --frozen-lockfile`、`pnpm desktop:check`、`pnpm nx build cli`。每次使用检查包副本、空白用户目录和独立参考示例。验证和预演无需编码器，录制需要 PATH 中的 FFmpeg（libx264）和 FFprobe。

    pnpm demo:doctor
    pnpm demo:verify --scene purchase-probe
    pnpm demo:record --scene purchase-probe --preview
    pnpm demo:record --scene purchase-probe
    node --test apps/desktop/scripts/recording/tests/*.test.mjs

`doctor` 分别报告 verify 和 record 是否可用。缺编码器时仍可单独验证。退出码 1 表示操作或业务检查失败，2 表示参数或环境问题，3 表示采集或编码失败。诊断先查 `dist/recording/<run-id>/manifest.json` 的 failure、assertions 和 shots。修复后用相同场景重新运行，每次生成独立目录。仅保留本机必要的脱敏诊断，禁止将诊断截图、帧、运行清单或原始报告上传或加入站点。

采购试片先核对直接签约的 3 件商品，在交付申请处打开少交假设。十秒片段保留开头三秒、选择动作及受影响列表，片段外检查恢复、重载后的交付件数与模型摘要。试片保存在 clips 中，CDP 只采集编辑窗口，不含系统鼠标。人工检查首尾帧、细字和数字后再决定是否重录。布局、字体、桌面行为或示例改变后重新运行检查和相关剧本。

当前剧本仅提供离线预演和内部试片，不执行外部 AI 请求。无场景的整套录制、未批准素材、主片合成和发布均不可用。
