import { randomUUID } from 'node:crypto';
import { isAbsolute, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import {
  AI_HARNESS_CONFIG_ENV,
  PI_AGENT_DIR_ENV,
  type BuiltinPiLaunchConfig,
  type AgentStreamEvent,
} from '@evidence/agent';
import {
  MCP_BEARER_TOKEN_ENV,
  MCP_HTTP_URL_ENV,
  runEvidenceMcpStdio,
  runWorkspaceStdio,
} from '@evidence/mcp';
import {
  createWorkspaceAgent,
  openEditor,
  openStandaloneMcp,
  type AgentPorts,
} from '@evidence/runtime';
import { getWorkspace } from '../model.js';
import {
  stringOption,
  type CommandOptions,
  type CommandContext,
} from '../context.js';

export function agentPorts(): AgentPorts {
  const cli = resolve(process.argv[1]);
  const config = process.env[AI_HARNESS_CONFIG_ENV];
  const directory = process.env[PI_AGENT_DIR_ENV];
  delete process.env[AI_HARNESS_CONFIG_ENV];
  return {
    writePolicy: 'session-authorized',
    mcpLaunch: {
      command: process.execPath,
      args: [cli, 'mcp', '--stdio', '--bridge'],
    },
    resolveLaunchSpec: async (sessionDirectory) => {
      if (!config || !directory) throw Error('AI_NOT_CONFIGURED');
      let model: Pick<
        BuiltinPiLaunchConfig,
        'providerId' | 'modelId' | 'thinkingLevel' | 'apiKey'
      >;
      try {
        model = JSON.parse(config);
      } catch {
        throw Error('无效的 Pi 模型配置。');
      }
      if (
        !isAbsolute(directory) ||
        typeof model?.providerId !== 'string' ||
        !model.providerId ||
        typeof model.modelId !== 'string' ||
        !model.modelId ||
        (model.thinkingLevel !== undefined &&
          !['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].includes(
            model.thinkingLevel,
          )) ||
        (model.apiKey !== undefined && typeof model.apiKey !== 'string')
      )
        throw Error('无效的 Pi 模型配置。');
      const { providerId, modelId, thinkingLevel, apiKey } = model;
      return {
        providerId,
        modelId,
        thinkingLevel,
        apiKey,
        agentDir: directory,
        sessionDirectory,
      };
    },
  };
}
export async function serveTools(options: CommandOptions, ctx: CommandContext) {
  if (options.stdio !== true) throw Error('Expected --stdio');
  if (options.bridge) {
    const endpoint = process.env[MCP_HTTP_URL_ENV],
      token = process.env[MCP_BEARER_TOKEN_ENV];
    if (!endpoint || !token || options.workspace !== undefined)
      throw Error('Expected only bridge credentials');
    await runEvidenceMcpStdio({ endpoint, token });
    return 0;
  }
  if (!stringOption(options.workspace))
    throw Error('Specify --workspace or --bridge');
  const mcp = await openStandaloneMcp(getWorkspace(ctx, options).root);
  try {
    await runWorkspaceStdio(mcp.handle);
  } finally {
    await mcp.close();
  }
  return 0;
}
export async function agentCommand(
  action: string | undefined,
  options: CommandOptions,
  ctx: CommandContext,
) {
  if (action !== undefined && action !== 'exec')
    throw Error('Expected agent exec');
  const prompt = stringOption(options.prompt);
  if (action === 'exec' && !prompt) throw Error('Expected --prompt');
  if (!prompt && !process.stdin.isTTY)
    throw Error('Use agent exec --prompt in non-interactive mode');
  const editor = await openEditor(getWorkspace(ctx, options).root);
  const terminal =
    action === undefined && process.stdin.isTTY
      ? createInterface({ input: process.stdin, output: process.stderr })
      : undefined;
  const controller = new AbortController();
  const abort = () => controller.abort();
  process.once('SIGINT', abort);
  terminal?.on('SIGINT', abort);
  const agent = createWorkspaceAgent(
    editor,
    agentPorts(),
    (_, data) => {
      const { event } = data as { event?: AgentStreamEvent };
      if (event?.type === 'assistant-message' && event.done)
        ctx.stdout(
          event.parts.map((p) => (p.type === 'text' ? p.text : '')).join(''),
        );
    },
    (ticket) => {
      const answer = (allow: boolean) => {
        try {
          agent.resolve(
            ticket.approvalId,
            ticket.taskId,
            ticket.revision,
            allow,
          );
        } catch {
          ctx.stderr('Approval expired');
        }
      };
      if (!terminal) {
        answer(false);
        ctx.stderr('Write denied in non-interactive mode');
        return;
      }
      void terminal
        .question(ticket.operator + ' @ v' + ticket.revision + ' [y/N] ', {
          signal: controller.signal,
        })
        .then(
          (s) => answer(s === 'y'),
          () => answer(false),
        );
    },
  );
  try {
    let next = prompt;
    do {
      next ??= await terminal?.question('> ', { signal: controller.signal });
      if (!next?.trim()) break;
      await agent.run(randomUUID(), next, controller.signal);
      next = undefined;
    } while (!prompt && terminal && !controller.signal.aborted);
    return 0;
  } finally {
    process.off('SIGINT', abort);
    terminal?.close();
    try {
      await agent.close();
    } finally {
      await editor.close();
    }
  }
}
