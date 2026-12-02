import type { ModelRuntime } from '@earendil-works/pi-coding-agent';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EvidenceModelOptions } from './modelOptions.js';
import { createStatelessCompleter } from './statelessCompleter.js';

const sdk = vi.hoisted(() => ({
  createRuntime: vi.fn(),
  createSettings: vi.fn(),
}));
vi.mock('@earendil-works/pi-coding-agent', () => ({
  ModelRuntime: { create: sdk.createRuntime },
  SettingsManager: { create: sdk.createSettings, inMemory: sdk.createSettings },
}));

const model = { provider: 'deepseek', id: 'private-model' } as Parameters<
  ModelRuntime['completeSimple']
>[0];
const completeSimple = vi.fn();
const getAvailable = vi.fn();
const modelRuntime = {
  completeSimple,
  getAvailable,
} as unknown as ModelRuntime;
const request = {
  systemPrompt: 'completion instructions',
  userPrompt: 'local facts',
};

beforeEach(() => {
  vi.resetAllMocks();
  completeSimple.mockResolvedValue({
    stopReason: 'stop',
    content: [
      { type: 'thinking', thinking: 'not part of the answer' },
      { type: 'text', text: '{"narrative":' },
      { type: 'text', text: '"故事"}' },
    ],
  });
  getAvailable.mockResolvedValue([{ id: 'other' }, model]);
  sdk.createRuntime.mockResolvedValue(modelRuntime);
  sdk.createSettings.mockReturnValue({
    getDefaultProvider: () => model.provider,
    getDefaultModel: () => model.id,
    getDefaultThinkingLevel: () => 'medium',
  });
});

describe('stateless completion', () => {
  it('uses explicit desktop dependencies and sends no history or tools', async () => {
    const completer = createStatelessCompleter({
      modelRuntime,
      model,
      thinkingLevel: 'high',
    });
    expect(completeSimple).not.toHaveBeenCalled();
    expect(JSON.parse(await completer.complete(request))).toEqual({
      narrative: '故事',
    });
    await completer.complete({ ...request, userPrompt: 'next scene' });
    expect(completeSimple).toHaveBeenLastCalledWith(
      model,
      {
        systemPrompt: request.systemPrompt,
        messages: [
          {
            role: 'user',
            content: 'next scene',
            timestamp: expect.any(Number),
          },
        ],
      },
      { reasoning: 'high' },
    );
    expect(completeSimple).toHaveBeenCalledTimes(2);
    expect(sdk.createRuntime).not.toHaveBeenCalled();
    expect(sdk.createSettings).not.toHaveBeenCalled();
  });

  it('limits tokens and forwards cancellation without changing reasoning on later calls', async () => {
    const completer = createStatelessCompleter({
      modelRuntime,
      model,
      thinkingLevel: 'high',
    });
    const controller = new AbortController();
    const narration = {
      ...request,
      maxTokens: 384,
      reasoning: 'off' as const,
      signal: controller.signal,
    };
    await completer.complete(narration);
    expect(completeSimple).toHaveBeenLastCalledWith(model, expect.anything(), {
      signal: controller.signal,
      maxTokens: 384,
    });
    controller.abort();
    await expect(completer.complete(narration)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(completeSimple).toHaveBeenCalledOnce();
    await completer.complete(request);
    expect(completeSimple).toHaveBeenLastCalledWith(model, expect.anything(), {
      reasoning: 'high',
    });
  });

  it.each([
    { reasoning: 'off' },
    { maxTokens: 512, reasoning: 'default' },
  ] as const)('suppresses model thinking for %o', async (overrides) => {
    const completer = createStatelessCompleter({
      modelRuntime,
      model,
      thinkingLevel: 'high',
    });
    await completer.complete({ ...request, ...overrides });
    expect(completeSimple).toHaveBeenCalledWith(model, expect.anything(), {
      maxTokens: 'maxTokens' in overrides ? overrides.maxTokens : undefined,
      reasoning: undefined,
    });
  });

  it('lazily resolves the CLI model from an explicit isolated directory', async () => {
    const completer = createStatelessCompleter({
      agentDir: '/evidence/pi-agent',
    });
    expect(sdk.createRuntime).not.toHaveBeenCalled();
    await completer.complete(request);
    expect(sdk.createSettings).toHaveBeenCalledWith(
      process.cwd(),
      '/evidence/pi-agent',
      { projectTrusted: false },
    );
    expect(sdk.createRuntime).toHaveBeenCalledWith({
      credentials: expect.anything(),
      modelsPath: '/evidence/pi-agent/models.json',
      allowModelNetwork: false,
    });
    expect(completeSimple).toHaveBeenCalledWith(model, expect.anything(), {
      reasoning: 'medium',
    });
  });

  it('does not call the provider if no model is available', async () => {
    getAvailable.mockResolvedValue([]);
    await expect(createStatelessCompleter().complete(request)).rejects.toThrow(
      'AI_NOT_CONFIGURED',
    );
    expect(completeSimple).not.toHaveBeenCalled();
  });

  it('shares lazy configuration across concurrent calls and re-reads it after reset', async () => {
    const updated = { ...model, id: 'updated' };
    const getModelOptions = vi
      .fn<() => Promise<EvidenceModelOptions>>()
      .mockResolvedValueOnce({ modelRuntime, model, thinkingLevel: 'medium' })
      .mockResolvedValueOnce({
        modelRuntime,
        model: updated,
        thinkingLevel: 'high',
      });
    const completer = createStatelessCompleter({ getModelOptions });
    expect(getModelOptions).not.toHaveBeenCalled();
    await Promise.all([
      completer.complete(request),
      completer.complete(request),
    ]);
    expect(getModelOptions).toHaveBeenCalledOnce();
    expect(completeSimple).toHaveBeenCalledTimes(2);
    expect(completeSimple).toHaveBeenLastCalledWith(model, expect.anything(), {
      reasoning: 'medium',
    });

    completer.reset();
    await completer.complete({ ...request, reasoning: 'default' });
    expect(getModelOptions).toHaveBeenCalledTimes(2);
    expect(completeSimple).toHaveBeenLastCalledWith(
      updated,
      expect.anything(),
      {
        reasoning: 'high',
      },
    );
  });

  it('retries configuration after a failed lookup', async () => {
    const unavailable = new Error('AI_NOT_CONFIGURED');
    const getModelOptions = vi
      .fn<() => Promise<EvidenceModelOptions>>()
      .mockRejectedValueOnce(unavailable)
      .mockResolvedValue({ modelRuntime, model });
    const completer = createStatelessCompleter({ getModelOptions });
    await expect(completer.complete(request)).rejects.toBe(unavailable);
    expect(completeSimple).not.toHaveBeenCalled();
    await completer.complete(request);
    expect(getModelOptions).toHaveBeenCalledTimes(2);
    expect(completeSimple).toHaveBeenCalledOnce();
  });

  it('keeps the refreshed selection if a pre-reset lookup fails later', async () => {
    let rejectPrevious!: (error: Error) => void;
    const previous = new Promise<EvidenceModelOptions>((_resolve, reject) => {
      rejectPrevious = reject;
    });
    const getModelOptions = vi
      .fn<() => Promise<EvidenceModelOptions>>()
      .mockReturnValueOnce(previous)
      .mockResolvedValue({ modelRuntime, model });
    const completer = createStatelessCompleter({ getModelOptions });
    const failed = expect(completer.complete(request)).rejects.toThrow(
      'AI_NOT_CONFIGURED',
    );
    completer.reset();
    await completer.complete(request);
    rejectPrevious(new Error('AI_NOT_CONFIGURED'));
    await failed;
    await completer.complete(request);
    expect(getModelOptions).toHaveBeenCalledTimes(2);
  });

  it('does not look up configuration if the signal is already aborted', async () => {
    const getModelOptions = vi.fn();
    const completer = createStatelessCompleter({ getModelOptions });
    const signal = AbortSignal.abort();
    await expect(completer.complete({ ...request, signal })).rejects.toBe(
      signal.reason,
    );
    expect(getModelOptions).not.toHaveBeenCalled();
  });

  it('returns on cancellation during lookup and never starts that completion', async () => {
    let resolveOptions!: (value: EvidenceModelOptions) => void;
    const getModelOptions = vi.fn(
      () =>
        new Promise<EvidenceModelOptions>((resolve) => {
          resolveOptions = resolve;
        }),
    );
    const completer = createStatelessCompleter({ getModelOptions });
    const controller = new AbortController();
    const cancelled = expect(
      completer.complete({ ...request, signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await cancelled;
    resolveOptions({ modelRuntime, model });
    await completer.complete(request);
    expect(getModelOptions).toHaveBeenCalledOnce();
    expect(completeSimple).toHaveBeenCalledOnce();
  });

  it('returns on cancellation even if the provider ignores the signal', async () => {
    completeSimple.mockImplementationOnce(
      () =>
        new Promise(() => {
          // The stalled transport never settles, even after abort.
        }),
    );
    const completer = createStatelessCompleter({ modelRuntime, model });
    const controller = new AbortController();
    const signal = controller.signal;
    const cancelled = expect(
      completer.complete({ ...request, signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(completeSimple).toHaveBeenCalledOnce());
    controller.abort();
    await cancelled;
    expect(completeSimple).toHaveBeenCalledWith(model, expect.anything(), {
      signal,
    });
  });

  it.each(['error', 'aborted', 'length', 'toolUse'])(
    'rejects a partial %s response',
    async (stopReason) => {
      completeSimple.mockResolvedValue({
        stopReason,
        content: [{ type: 'text', text: 'partial' }],
      });
      await expect(
        createStatelessCompleter({ modelRuntime, model }).complete(request),
      ).rejects.toThrow('did not complete');
    },
  );

  it('rejects empty or reasoning-only output', async () => {
    completeSimple.mockResolvedValue({
      stopReason: 'stop',
      content: [{ type: 'thinking', thinking: 'hidden' }],
    });
    await expect(
      createStatelessCompleter({ modelRuntime, model }).complete(request),
    ).rejects.toThrow('empty response');
  });
});
