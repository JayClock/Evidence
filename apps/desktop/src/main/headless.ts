import { runBuiltinPiAcpStdio } from '@evidence-poc/evidence-agent';
import {
  MCP_HTTP_URL_ENV,
  MCP_BEARER_TOKEN_ENV,
  runEvidenceMcpStdio,
} from '@evidence-poc/evidence-mcp';

async function run() {
  if (process.argv.includes('--acp-builtin')) {
    await runBuiltinPiAcpStdio();
    return;
  }
  const endpoint = process.env[MCP_HTTP_URL_ENV];
  const token = process.env[MCP_BEARER_TOKEN_ENV];
  if (!process.argv.includes('--mcp-stdio') || !endpoint || !token)
    throw new Error('缺少 MCP 启动配置。');
  await runEvidenceMcpStdio({ endpoint, token });
}

void run().catch(() => {
  process.stderr.write('Evidence headless 服务启动失败。\n');
  process.exitCode = 1;
});
