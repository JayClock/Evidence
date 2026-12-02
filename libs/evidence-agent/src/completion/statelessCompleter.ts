import path from 'node:path';
import type { EvidenceModelOptions } from '../session/evidenceAgentSession.js';

export interface StatelessCompletionRequest {
  readonly systemPrompt: string;
  readonly userPrompt: string;
  readonly signal?: AbortSignal;
  readonly maxTokens?: number;
  /** Defaults to the model's thinking level when no token limit is supplied. */
  readonly reasoning?: 'default' | 'off';
}

export interface StatelessCompleter {
  complete(request: StatelessCompletionRequest): Promise<string>;
  /** Clear the cached selection after model configuration changes. */
  reset(): void;
}

export interface StatelessCompleterOptions extends EvidenceModelOptions {
  /** Resolve host configuration on first use and after reset. */
  getModelOptions?: () => Promise<EvidenceModelOptions>;
}

const resolveModel = async (options: StatelessCompleterOptions) => {
  const modelOptions = options.getModelOptions
    ? await options.getModelOptions()
    : options;
  const { modelRuntime, model, thinkingLevel } = modelOptions;
  if (modelRuntime && model) return { modelRuntime, model, thinkingLevel };

  // Standalone callers (including the CLI) use Pi's global selection and
  // credentials, but never load working-copy instructions or extensions.
  const { getAgentDir, ModelRuntime, SettingsManager } = await import(
    '@earendil-works/pi-coding-agent'
  );
  const agentDir = modelOptions.agentDir ?? getAgentDir();
  const settings = SettingsManager.create(process.cwd(), agentDir, {
    projectTrusted: false,
  });
  const runtime =
    modelRuntime ??
    (await ModelRuntime.create({
      authPath: path.join(agentDir, 'auth.json'),
      modelsPath: path.join(agentDir, 'models.json'),
      allowModelNetwork: false,
    }));
  const provider = settings.getDefaultProvider();
  const id = settings.getDefaultModel();
  const available = model ? [] : await runtime.getAvailable();
  const selected =
    model ??
    available.find((m) => m.provider === provider && m.id === id) ??
    available[0];
  if (!selected) throw new Error('AI_NOT_CONFIGURED: no available model.');
  return {
    modelRuntime: runtime,
    model: selected,
    thinkingLevel: thinkingLevel ?? settings.getDefaultThinkingLevel(),
  };
};

// Return promptly even if a transport ignores cancellation. The worker checks
// the same signal before validating or committing any late response.
export const abortable = async <T>(
  signal: AbortSignal,
  work: () => Promise<T>,
): Promise<T> => {
  signal.throwIfAborted();
  let onAbort: () => void = () => undefined;
  const cancelled = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    return await Promise.race([cancelled, work()]);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
};

/** Send one prompt without tools or conversation history. */
export const createStatelessCompleter = (
  options: StatelessCompleterOptions = {},
): StatelessCompleter => {
  let selection: ReturnType<typeof resolveModel> | undefined;
  const getSelection = () => {
    if (selection) return selection;
    const pending = resolveModel(options).catch((error: unknown) => {
      if (selection === pending) selection = undefined;
      throw error;
    });
    selection = pending;
    return pending;
  };

  return {
    complete({ systemPrompt, userPrompt, signal, maxTokens, reasoning }) {
      const work = async () => {
        const { modelRuntime, model, thinkingLevel } = await getSelection();
        signal?.throwIfAborted();
        const response = await modelRuntime.completeSimple(
          model,
          {
            systemPrompt,
            messages: [
              { role: 'user', content: userPrompt, timestamp: Date.now() },
            ],
          },
          {
            signal,
            maxTokens,
            reasoning:
              maxTokens === undefined &&
              reasoning !== 'off' &&
              thinkingLevel !== 'off'
                ? thinkingLevel
                : undefined,
          },
        );
        signal?.throwIfAborted();
        if (response.stopReason !== 'stop')
          throw new Error('Model did not complete an assistant response.');
        const text = response.content
          .flatMap((part) => (part.type === 'text' ? [part.text] : []))
          .join('\n')
          .trim();
        if (!text) throw new Error('Model returned an empty response.');
        return text;
      };
      return signal ? abortable(signal, work) : work();
    },
    reset() {
      selection = undefined;
    },
  };
};
