import { caseChecks, defaultMaxToolCalls } from '../graders/caseChecks.js';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  getSupportedThinkingLevels,
  type ModelThinkingLevel,
} from '@earendil-works/pi-ai';
import {
  composeEvidenceSystemPrompt,
  createIsolatedPiModelRuntime,
  createHarnessTelemetry,
  createPiEvaluationSession,
  EVIDENCE_PROMPT_SECTIONS,
  PI_AGENT_DIR_ENV,
  type AgentStreamEvent,
  type HarnessTelemetry,
  type PiAgentSession,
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
import {
  evalTraceEnv,
  experimentTrial,
  hasLangfuseKeys,
} from './langfuseReporter.js';

// Persisted eval receipts are consumed by graders and release review scripts.
type ToolUpdate = { toolCallId: string; name?: string } & (
  | {
      sessionUpdate: 'tool_call';
      title: string;
      status?: 'in_progress';
      rawInput?: unknown;
      rawOutput?: never;
    }
  | {
      sessionUpdate: 'tool_call_update';
      rawInput?: never;
      status: 'completed' | 'failed';
      rawOutput?: unknown;
    }
);

export interface EvidenceMetadata {
  toolCalls: ToolUpdate[];
  turnEnds: number[];
  /** Final assistant reply from each completed user turn, in order. */
  turnOutputs?: string[];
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
    observationId?: string;
    runId?: string;
  };
  writeTools: string[];
  beforeDocument: DomainModelDocument;
  finalDocument: DomainModelDocument;
  sensorOutcome: SensorOutcome;
  exposeTopLevelCollections?: boolean;
}

interface ProviderConfig {
  mode?: 'echo';
  suite?: string;
  captureTrace?: boolean;
  providerId?: string;
  modelId?: string;
  thinkingLevel?: ModelThinkingLevel;
  omitPromptSections?: readonly PromptSectionKey[];
}

/** @public Loaded by Promptfoo from the suite configuration. */
export default class EvidenceProvider implements ApiProvider {
  private readonly mode?: ProviderConfig['mode'];
  private readonly suite?: string;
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
    this.suite = config.suite;
    this.captureTrace = config.captureTrace ?? hasLangfuseKeys();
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

  private async modelOptions(directory: string) {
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
      modelRuntime,
      config: {
        agentDir,
        providerId: this.provider,
        modelId: this.modelId,
        thinkingLevel: this.thinkingLevel,
        sessionDirectory: path.join(directory, 'sessions'),
      },
    };
  }
  async callApi(
    prompt: string,
    context?: CallApiContextParams,
    options?: CallApiOptionsParams,
  ): Promise<ProviderResponse> {
    const telemetry = this.captureTrace
      ? await createHarnessTelemetry(evalTraceEnv())
      : undefined;
    const trial = this.suite && experimentTrial(this.suite, prompt, context);
    const span = trial && telemetry?.startExperimentTrial?.(trial);
    const started = performance.now();
    let response: ProviderResponse | undefined;
    try {
      response =
        this.mode === 'echo'
          ? { output: prompt }
          : await this.model(prompt, context, options, telemetry);
      if (span && trial) {
        const metrics = response.metadata
          ?.draftMetrics as EvidenceMetadata['draftMetrics'];
        response.metadata = {
          ...response.metadata,
          draftMetrics: {
            latencyMs: Math.round(performance.now() - started),
            ...metrics,
            traceId: span.traceId,
            observationId: span.observationId,
            runId: trial.runId,
          },
        };
      }
      return response;
    } finally {
      if (span)
        span.finish(
          typeof response?.output === 'string' ? response.output : undefined,
          !response || Boolean(response.error),
        );
      await telemetry?.shutdown().catch(() => {
        console.warn(
          'Could not export this eval trace. See the local Promptfoo result.',
        );
      });
    }
  }

  private async model(
    prompt: string,
    context?: CallApiContextParams,
    options?: CallApiOptionsParams,
    telemetry?: HarnessTelemetry,
  ): Promise<ProviderResponse> {
    const vars = context?.vars ?? {};
    if (Object.hasOwn(vars, 'example'))
      throw new Error('Select an internal model using vars.fixture');
    const checks =
      this.suite || vars.checks !== undefined
        ? caseChecks.parse(vars.checks)
        : undefined;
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
    const toolCalls: ToolUpdate[] = [];
    const turnEnds: number[] = [];
    const turnOutputs: string[] = [];
    const turnSnapshots: EvidenceMetadata['turnSnapshots'] = [];
    let sensorOutcome: SensorOutcome | undefined;
    const observed: { usage?: PiSessionUsage } = {};
    let turn: {
      usage?: PiSessionUsage;
      traceId?: string;
      settled?: Extract<AgentStreamEvent, { type: 'agent-settled' }>;
    } = {};
    let draftMetrics: EvidenceMetadata['draftMetrics'];
    let turnOutput = '';
    let session: PiAgentSession | undefined;
    let errorMessage: string | undefined;
    const signal = options?.abortSignal;
    const onAbort = () => {
      void session?.abort().catch(() => undefined);
    };
    try {
      signal?.throwIfAborted();
      const { config, modelRuntime } = await this.modelOptions(directory);
      signal?.throwIfAborted();
      session = createPiEvaluationSession(
        {
          cwd: directory,
          config,
          mcpServers: [],
          instructions: this.omit
            ? [composeEvidenceSystemPrompt({ omit: this.omit })]
            : [],
          onTurnTrace: ({ parent }) => {
            turn.traceId = parent.traceId;
          },
        },
        {
          telemetry,
          modelRuntime,
          // S06 can use one generation per tool call and one final answer.
          maxGenerationsPerPrompt:
            checks?.reviewEvidence?.mode === 'alternateAcceptance'
              ? (checks.maxToolCalls ?? defaultMaxToolCalls) + 1
              : undefined,
          async localMcp() {
            const [local, remote] = InMemoryTransport.createLinkedPair();
            await server.connect(remote);
            return local;
          },
          onUsage(value) {
            observed.usage = turn.usage = value;
          },
        },
      );
      session.subscribe((event) => {
        switch (event.type) {
          case 'tool-call-started':
            toolCalls.push({
              sessionUpdate: 'tool_call',
              toolCallId: event.toolCallId,
              name: event.toolName,
              title: event.toolName,
              status: 'in_progress',
              rawInput: event.input,
            });
            break;
          case 'tool-call-completed':
            toolCalls.push({
              sessionUpdate: 'tool_call_update',
              toolCallId: event.toolCallId,
              name: event.toolName,
              status: event.isError ? 'failed' : 'completed',
              rawOutput: event.output,
            });
            break;
          case 'assistant-message': {
            const text = event.parts
              .flatMap((part) => (part.type === 'text' ? [part.text] : []))
              .join('');
            if (text) turnOutput = text;
            break;
          }
          case 'agent-settled':
            turn.settled = event;
            break;
        }
      });
      signal?.addEventListener('abort', onAbort, { once: true });
      await session.start();
      const sessionId = session.getSessionId()!;
      for (const text of [prompt, ...turns]) {
        turnOutput = '';
        turn = {};
        signal?.throwIfAborted();
        const started = performance.now();
        await session.prompt(text, {
          turnId: randomUUID(),
          retry: { taskId: sessionId, requestAttempt: 1 },
          userTextOffset: 0,
          emptyModel:
            turnEnds.length === 0 && beforeDocument.entities.length === 0,
        });
        const latencyMs = Math.round(performance.now() - started);
        const { usage: turnUsage, traceId, settled } = turn;
        const { llmTurns, firstInputTokens } = turnUsage ?? {};
        draftMetrics ??= { llmTurns, firstInputTokens, latencyMs, traceId };
        turnEnds.push(toolCalls.length);
        if (settled?.aborted) throw new Error('Pi turn was cancelled');
        if (settled?.incomplete)
          throw new Error('Pi model reached its output token limit');
        turnOutputs.push(turnOutput);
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
      if (!observed.usage) throw new Error('Missing Pi session usage');
    } catch (error) {
      sensorOutcome = undefined; // A turn may have written before it failed.
      errorMessage = error instanceof Error ? error.message : String(error);
      if (turnEnds.at(-1) !== toolCalls.length) turnEnds.push(toolCalls.length);
    } finally {
      signal?.removeEventListener('abort', onAbort);
      try {
        await session?.dispose();
      } finally {
        try {
          await server.close();
        } finally {
          await rm(directory, { recursive: true, force: true });
        }
      }
    }
    const { usage } = observed;
    const tokens = usage?.tokens;
    const metadata: EvidenceMetadata = {
      toolCalls,
      turnEnds,
      turnOutputs,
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
      exposeTopLevelCollections: host.exposesTopLevelCollections(),
    };
    return {
      output: turns.length
        ? turnOutputs
            .map((reply, index) => `[第 ${index + 1} 轮回复]\n${reply}`)
            .join('\n\n')
        : (turnOutputs[0] ?? turnOutput),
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
