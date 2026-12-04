import { Console } from 'node:console';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { createIsolatedPiModelRuntime } from '../completion/modelOptions.js';
import { ndJsonStream } from '@agentclientprotocol/sdk';
import {
  AI_HARNESS_CONFIG_ENV,
  PI_AGENT_DIR_ENV,
  type EvidenceModelOptions,
} from '../completion/modelOptions.js';
import { createHarnessTelemetry } from '../telemetry/otelHarnessTracer.js';
import { createPiAcpHarnessAgent } from './piAcpHarnessAgent.js';

export interface BuiltinPiLaunchConfig {
  providerId: string;
  modelId: string;
  thinkingLevel?: EvidenceModelOptions['thinkingLevel'];
  /** Decrypted in the parent, supplied to this process only, never written to disk. */
  apiKey?: string;
  sessionDirectory: string;
}

export async function runBuiltinPiAcpStdio(): Promise<void> {
  // ACP owns stdout for the lifetime of this headless command.
  globalThis.console = new Console(process.stderr);
  const agentDir = process.env[PI_AGENT_DIR_ENV];
  const payload = process.env[AI_HARNESS_CONFIG_ENV];
  delete process.env[AI_HARNESS_CONFIG_ENV];
  if (!agentDir || !path.isAbsolute(agentDir) || !payload)
    throw new Error('缺少内置 Pi 启动配置。');
  let config: BuiltinPiLaunchConfig;
  try {
    config = JSON.parse(payload) as BuiltinPiLaunchConfig;
    if (
      !config.providerId ||
      !config.modelId ||
      !path.isAbsolute(config.sessionDirectory)
    )
      throw new Error();
  } catch {
    throw new Error('无效的内置 Pi 启动配置。');
  }
  const { providerId, modelId, thinkingLevel, sessionDirectory, apiKey } =
    config;
  const telemetry = await createHarnessTelemetry();
  const harness = createPiAcpHarnessAgent({
    telemetry,
    sessionDirectory,
    async getModelOptions() {
      const modelRuntime = await createIsolatedPiModelRuntime(
        agentDir,
        apiKey ? { [providerId]: apiKey } : {},
      );
      const model = modelRuntime
        .getAvailableSnapshot()
        .find(
          (available) =>
            available.provider === providerId && available.id === modelId,
        );
      if (!model) throw new Error('内置 Pi 模型不可用，请检查 AI 设置。');
      return { agentDir, modelRuntime, model, thinkingLevel };
    },
  });
  try {
    const connection = harness.app.connect(
      ndJsonStream(
        Writable.toWeb(process.stdout),
        Readable.toWeb(process.stdin),
      ),
    );
    await connection.closed;
  } finally {
    try {
      await harness.close();
    } finally {
      await telemetry.shutdown();
    }
  }
}
