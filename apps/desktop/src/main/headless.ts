import { runBuiltinPiAcpStdio } from '@evidence-poc/evidence-agent';
import {
  MCP_ENDPOINT_ENV,
  runEvidenceMcpStdio,
} from '@evidence-poc/evidence-mcp';

async function run() {
  if (process.argv.includes('--acp-builtin')) {
    await runBuiltinPiAcpStdio();
    return;
  }
  const endpoint = process.env[MCP_ENDPOINT_ENV];
  if (!process.argv.includes('--mcp-stdio') || !endpoint)
    throw new Error('缺少 MCP 启动配置。');
  await runEvidenceMcpStdio({ endpoint });
}

void run().catch(() => {
  process.stderr.write('Evidence headless 服务启动失败。\n');
  process.exitCode = 1;
});
