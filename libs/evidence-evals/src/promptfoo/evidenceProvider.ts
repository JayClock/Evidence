import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  client,
  PROTOCOL_VERSION,
  type SessionUpdate,
} from '@agentclientprotocol/sdk';
import {
  getSupportedThinkingLevels,
  type ModelThinkingLevel,
} from '@earendil-works/pi-ai';
import {
  composeEvidenceSystemPrompt,
  createIsolatedPiModelRuntime,
  createPiAcpHarnessAgent,
  EVIDENCE_PROMPT_SECTIONS,
  PI_AGENT_DIR_ENV,
  type PiSessionUsage,
  type PromptSectionKey,
} from '@evidence/agent';
import { createEvidenceMcpServer, createEvidenceTools } from '@evidence/mcp';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { DomainModelDocument } from '@evidence/schema';
import type { SensorOutcome } from '@evidence/sensors';
import type {
  ApiProvider,
  CallApiContextParams,
  CallApiOptionsParams,
  ProviderResponse,
} from 'promptfoo';
import {
  createInMemoryMcpClient,
  type FixtureOptions,
} from '../harness/inMemoryMcpClient.js';

type ToolUpdate = Extract<
  SessionUpdate,
  { sessionUpdate: 'tool_call' | 'tool_call_update' }
>;

export interface EvidenceMetadata {
  toolCalls: ToolUpdate[];
  turnEnds: number[];
  writeTools: string[];
  beforeDocument: DomainModelDocument;
  finalDocument: DomainModelDocument;
  sensorOutcome: SensorOutcome;
}

interface ProviderConfig {
  providerId?: string;
  modelId?: string;
  thinkingLevel?: ModelThinkingLevel;
  omitPromptSections?: readonly PromptSectionKey[];
}

/** @public Loaded by Promptfoo from the suite configuration. */
export default class EvidenceProvider implements ApiProvider {
  private readonly provider: string;
  private readonly modelId: string;
  private readonly thinkingLevel?: ModelThinkingLevel;
  private readonly omit?: readonly PromptSectionKey[];

  constructor({ config = {} }: { config?: ProviderConfig } = {}) {
    this.provider =
      config.providerId ?? process.env.EVIDENCE_EVAL_PROVIDER ?? 'openai';
    this.modelId =
      config.modelId ?? process.env.EVIDENCE_EVAL_MODEL ?? 'gpt-4.1-mini';
    this.thinkingLevel = config.thinkingLevel;
    const omit = config.omitPromptSections;
    if (
      omit !== undefined &&
      (!Array.isArray(omit) ||
        omit.some(
          (key) =>
            typeof key !== 'string' ||
            !Object.hasOwn(EVIDENCE_PROMPT_SECTIONS, key),
        ))
    ) {
      throw new Error(`Invalid omitPromptSections: ${JSON.stringify(omit)}`);
    }
    this.omit = omit;
  }

  id() {
    return `evidence-pi:${this.provider}:${this.modelId}:${this.thinkingLevel ?? 'default'}:omit-${this.omit?.join(',') || 'none'}`;
  }

  async callApi(
    prompt: string,
    context?: CallApiContextParams,
    options?: CallApiOptionsParams,
  ): Promise<ProviderResponse> {
    const vars = context?.vars ?? {};
    const turns = vars.turns ?? [];
    if (
      !Array.isArray(turns) ||
      !turns.every((t) => typeof t === 'string' && t.trim())
    )
      throw new Error('turns must contain non-empty follow-up messages');
    const host = await createInMemoryMcpClient(vars as FixtureOptions);
    const beforeDocument = host.getSnapshot().document;
    const tools = createEvidenceTools(host);
    const server = createEvidenceMcpServer({ tools });
    const directory = await mkdtemp(path.join(tmpdir(), 'evidence-eval-'));
    const harness = createPiAcpHarnessAgent({
      sessionDirectory: path.join(directory, 'sessions'),
      async localMcp() {
        const [local, remote] = InMemoryTransport.createLinkedPair();
        await server.connect(remote);
        return local;
      },
      getModelOptions: async () => {
        const agentDir = process.env[PI_AGENT_DIR_ENV] ?? directory;
        const key =
          this.provider === (process.env.EVIDENCE_EVAL_PROVIDER ?? 'openai')
            ? process.env.EVIDENCE_EVAL_API_KEY
            : undefined;
        const modelRuntime = await createIsolatedPiModelRuntime(
          agentDir,
          key ? { [this.provider]: key } : {},
        );
        const model = modelRuntime
          .getAvailableSnapshot()
          .find((m) => m.provider === this.provider && m.id === this.modelId);
        if (!model)
          throw new Error(
            `Model unavailable: ${this.id()}. Configure the Pi model and its API key.`,
          );
        if (
          this.thinkingLevel !== undefined &&
          !getSupportedThinkingLevels(model).includes(this.thinkingLevel)
        )
          throw new Error(`Unsupported thinking level: ${this.id()}`);
        return {
          agentDir,
          modelRuntime,
          model,
          thinkingLevel: this.thinkingLevel,
        };
      },
    });
    const toolCalls: ToolUpdate[] = [];
    const turnEnds: number[] = [];
    let usage: PiSessionUsage | undefined;
    let output = '';
    let messageId: string | null | undefined;
    const connection = client()
      .onNotification('session/update', ({ params: { update } }) => {
        if (
          update.sessionUpdate === 'usage_update' &&
          update.cost?.currency === 'USD'
        ) {
          const tokens = update._meta?.['evidence/tokens'] as
            | PiSessionUsage['tokens']
            | undefined;
          if (tokens) usage = { tokens, cost: update.cost.amount };
        }
        if (
          update.sessionUpdate === 'tool_call' ||
          update.sessionUpdate === 'tool_call_update'
        )
          toolCalls.push(update);
        if (
          update.sessionUpdate === 'agent_message_chunk' &&
          update.content.type === 'text'
        ) {
          if (messageId !== update.messageId) output = '';
          messageId = update.messageId;
          output += update.content.text;
        }
      })
      .connect(harness.app);
    const { agent } = connection;
    let errorMessage: string | undefined;
    const requestOptions = { cancellationSignal: options?.abortSignal };
    try {
      await agent.request(
        'initialize',
        { protocolVersion: PROTOCOL_VERSION },
        requestOptions,
      );
      const { sessionId } = await agent.request(
        'session/new',
        {
          cwd: directory,
          mcpServers: [],
          ...(this.omit && {
            systemPrompt: {
              mode: 'override',
              content: [
                {
                  type: 'text',
                  text: composeEvidenceSystemPrompt({ omit: this.omit }),
                },
              ],
            },
          }),
        },
        requestOptions,
      );
      for (const text of [prompt, ...turns]) {
        output = '';
        const result = await agent.request(
          'session/prompt',
          { sessionId, prompt: [{ type: 'text', text }] },
          requestOptions,
        );
        turnEnds.push(toolCalls.length);
        if (result.stopReason !== 'end_turn')
          throw new Error(`ACP stopped: ${result.stopReason}`);
      }
      if (!usage) throw new Error('Missing Pi session usage');
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
      if (turnEnds.at(-1) !== toolCalls.length) turnEnds.push(toolCalls.length);
    } finally {
      connection.close();
      try {
        await harness.close();
        await server.close();
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }
    const tokens = usage?.tokens;
    const metadata: EvidenceMetadata = {
      toolCalls,
      turnEnds,
      writeTools: tools
        .filter((t) => t.annotations.readOnlyHint === false)
        .map((t) => t.name),
      beforeDocument,
      finalDocument: host.getSnapshot().document,
      sensorOutcome: await host.runSensors(
        undefined,
        vars.discipline === 'L1_FM_CORE' ? 'L1_FM_CORE' : undefined,
      ),
    };
    return {
      output,
      error: errorMessage,
      tokenUsage: tokens && {
        prompt: tokens.input + tokens.cacheRead + tokens.cacheWrite,
        completion: tokens.output,
        cached: tokens.cacheRead,
        total: tokens.total,
      },
      cost: usage?.cost,
      metadata,
    };
  }
}
