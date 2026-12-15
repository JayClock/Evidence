import { randomUUID } from 'node:crypto';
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
  createHarnessTelemetry,
  parseTurnTrace,
  TURN_TRACE_NOTIFICATION,
  createPiAcpHarnessAgent,
  EVIDENCE_PROMPT_SECTIONS,
  L2_SUBGRAPH_HARDENING_PROMPT,
  PI_AGENT_DIR_ENV,
  type PiSessionUsage,
  type PromptSectionKey,
} from '@evidence/agent';
import { createEvidenceMcpServer, createEvidenceTools } from '@evidence/mcp';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  EngineeringPatchSchema,
  hardeningCompletionTool,
} from '@evidence/model-session';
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
  turnSnapshots: {
    turn: number;
    document: DomainModelDocument;
    blockCount: number;
    blockerCodes: string[];
    llmTurns?: number;
    latencyMs: number;
  }[];
  draftMetrics?: {
    llmTurns?: number;
    firstInputTokens?: number;
    latencyMs: number;
    traceId?: string;
  };
  writeTools: string[];
  beforeDocument: DomainModelDocument;
  finalDocument: DomainModelDocument;
  sensorOutcome: SensorOutcome;
}

interface ProviderConfig {
  mode?: 'l2-hardening';
  captureTrace?: boolean;
  providerId?: string;
  modelId?: string;
  thinkingLevel?: ModelThinkingLevel;
  omitPromptSections?: readonly PromptSectionKey[];
}

/** @public Loaded by Promptfoo from the suite configuration. */
export default class EvidenceProvider implements ApiProvider {
  private readonly mode?: ProviderConfig['mode'];
  private readonly provider: string;
  private readonly captureTrace: boolean;
  private readonly modelId: string;
  private readonly thinkingLevel?: ModelThinkingLevel;
  private readonly omit?: readonly PromptSectionKey[];

  constructor({ config = {} }: { config?: ProviderConfig } = {}) {
    this.provider =
      config.providerId ?? process.env.EVIDENCE_EVAL_PROVIDER ?? 'openai';
    this.modelId =
      config.modelId ?? process.env.EVIDENCE_EVAL_MODEL ?? 'gpt-4.1-mini';
    this.mode = config.mode;
    this.captureTrace = config.captureTrace ?? false;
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
    return `evidence-${this.mode ?? 'pi'}:${this.provider}:${this.modelId}:${this.thinkingLevel ?? 'default'}:omit-${this.omit?.join(',') || 'none'}`;
  }

  private async modelOptions(directory?: string) {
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
      agentDir: agentDir ?? tmpdir(),
      modelRuntime,
      model,
      thinkingLevel: this.thinkingLevel,
    };
  }
  private async harden(
    prompt: string,
    signal?: AbortSignal,
  ): Promise<ProviderResponse> {
    const { model, modelRuntime, thinkingLevel } = await this.modelOptions();
    const response = await modelRuntime.completeSimple(
      model,
      {
        systemPrompt: L2_SUBGRAPH_HARDENING_PROMPT,
        messages: [{ role: 'user', content: prompt, timestamp: Date.now() }],
        tools: [hardeningCompletionTool],
      },
      {
        signal,
        maxTokens: 4096,
        reasoning: thinkingLevel === 'off' ? undefined : thinkingLevel,
      },
    );
    const calls = response.content.filter((p) => p.type === 'toolCall');
    const patch = EngineeringPatchSchema.safeParse(calls[0]?.arguments);
    const valid =
      response.stopReason === 'toolUse' &&
      calls.length === 1 &&
      calls[0].name === hardeningCompletionTool.name &&
      patch.success;
    return {
      output: valid ? JSON.stringify(patch.data) : '',
      error: valid
        ? undefined
        : 'Expected one valid harden_subgraph_to_l2 patch',
      tokenUsage: {
        total: response.usage.totalTokens,
        prompt:
          response.usage.input +
          response.usage.cacheRead +
          response.usage.cacheWrite,
        completion: response.usage.output,
      },
      cost: response.usage.cost.total,
      metadata: { tools: calls.map((c) => c.name) },
    };
  }
  async callApi(
    prompt: string,
    context?: CallApiContextParams,
    options?: CallApiOptionsParams,
  ): Promise<ProviderResponse> {
    if (this.mode === 'l2-hardening')
      return this.harden(prompt, options?.abortSignal);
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
    const telemetry = this.captureTrace
      ? await createHarnessTelemetry()
      : undefined;
    const harness = createPiAcpHarnessAgent({
      telemetry,
      sessionDirectory: path.join(directory, 'sessions'),
      async localMcp() {
        const [local, remote] = InMemoryTransport.createLinkedPair();
        await server.connect(remote);
        return local;
      },
      getModelOptions: () => this.modelOptions(directory),
    });
    const toolCalls: ToolUpdate[] = [];
    const turnEnds: number[] = [];
    const turnSnapshots: EvidenceMetadata['turnSnapshots'] = [];
    let sensorOutcome: SensorOutcome | undefined;
    let usage: PiSessionUsage | undefined;
    let draftMetrics: EvidenceMetadata['draftMetrics'];
    let llmTurns: number | undefined;
    let firstInputTokens: number | undefined;
    let output = '';
    let messageId: string | null | undefined;
    const traces = new Map<string, string>();
    const connection = client()
      .onNotification(TURN_TRACE_NOTIFICATION, parseTurnTrace, ({ params }) => {
        if (params?.turnId) traces.set(params.turnId, params.parent.traceId);
      })
      .onNotification('session/update', ({ params: { update } }) => {
        if (
          update.sessionUpdate === 'usage_update' &&
          update.cost?.currency === 'USD'
        ) {
          const tokens = update._meta?.['evidence/tokens'] as
            | PiSessionUsage['tokens']
            | undefined;
          if (tokens) usage = { tokens, cost: update.cost.amount };
          const count = update._meta?.['evidence/llmTurns'];
          const input = update._meta?.['evidence/firstInputTokens'];
          llmTurns = typeof count === 'number' ? count : undefined;
          firstInputTokens = typeof input === 'number' ? input : undefined;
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
        llmTurns = undefined;
        firstInputTokens = undefined;
        const started = performance.now();
        const turnId = randomUUID();
        const result = await agent.request(
          'session/prompt',
          {
            sessionId,
            prompt: [{ type: 'text', text }],
            _meta: {
              'evidence/turnId': turnId,
              ...(turnEnds.length === 0 &&
                beforeDocument.entities.length === 0 && {
                  'evidence/emptyModel': true,
                }),
            },
          },
          requestOptions,
        );
        const latencyMs = Math.round(performance.now() - started);
        draftMetrics ??= {
          llmTurns,
          firstInputTokens,
          latencyMs,
          traceId: traces.get(turnId),
        };
        turnEnds.push(toolCalls.length);
        if (result.stopReason !== 'end_turn')
          throw new Error(`ACP stopped: ${result.stopReason}`);
        const { document } = host.getSnapshot();
        sensorOutcome = await host.runSensors();
        const blockerCodes = sensorOutcome.report.issues.flatMap(
          ({ severity, code }) => (severity === 'block' ? [code] : []),
        );
        turnSnapshots.push({
          turn: turnEnds.length,
          document,
          blockCount: blockerCodes.length,
          blockerCodes,
          llmTurns,
          latencyMs,
        });
      }
      if (!usage) throw new Error('Missing Pi session usage');
    } catch (error) {
      sensorOutcome = undefined; // A turn may have written before it failed.
      errorMessage = error instanceof Error ? error.message : String(error);
      if (turnEnds.at(-1) !== toolCalls.length) turnEnds.push(toolCalls.length);
    } finally {
      connection.close();
      try {
        await harness.close();
        await server.close();
      } finally {
        await Promise.all([
          telemetry?.shutdown(),
          rm(directory, { recursive: true, force: true }),
        ]);
      }
    }
    const tokens = usage?.tokens;
    const metadata: EvidenceMetadata = {
      toolCalls,
      turnEnds,
      turnSnapshots,
      draftMetrics,
      writeTools: tools
        .filter((t) => t.annotations.readOnlyHint === false)
        .map((t) => t.name),
      beforeDocument,
      finalDocument: sensorOutcome
        ? turnSnapshots.at(-1)!.document
        : host.getSnapshot().document,
      sensorOutcome: sensorOutcome ?? (await host.runSensors()),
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
