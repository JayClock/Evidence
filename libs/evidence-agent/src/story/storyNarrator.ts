import { createHash } from 'node:crypto';
import { compactCanonicalJson } from '@evidence-poc/evidence-schema';
import {
  abortable,
  createStatelessCompleter,
  type StatelessCompleter,
} from '../completion/statelessCompleter.js';
import { DST_CHAINED_STORY_PROMPT } from './prompts.js';
import { NarrationSchema, responseObject } from './responseSchemas.js';
import type {
  StoryNarrativeText,
  StoryScene,
  StoryStepHistoryItem,
} from './types.js';

const STEP_TIMEOUT_MS = 15_000;
const CACHE_LIMIT = 256;

export interface StoryDraft {
  readonly narrative: StoryNarrativeText;
}

export interface StoryNarrationStore {
  read(signal: AbortSignal): Promise<ReadonlyMap<string, StoryDraft>>;
  write(entries: ReadonlyMap<string, StoryDraft>): Promise<void>;
}

/** Enrich one scene, preserving authored prose and the exact causal context. */
export const createStoryNarrator = ({
  completer = createStatelessCompleter(),
  store,
}: {
  completer?: StatelessCompleter;
  store?: StoryNarrationStore;
} = {}) => {
  const cache = new Map<string, StoryDraft>();
  const remember = (key: string, draft: StoryDraft) => {
    cache.delete(key);
    cache.set(key, draft);
    if (cache.size > CACHE_LIMIT) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
  };

  return {
    async enrichStep(
      scene: StoryScene,
      storyHistory: readonly StoryStepHistoryItem[],
      options: {
        flowId?: string;
        signal?: AbortSignal;
        cacheOnly?: boolean;
      } = {},
    ): Promise<
      | {
          narrative: StoryNarrativeText;
          cached: boolean;
        }
      | undefined
    > {
      options.signal?.throwIfAborted();
      if (scene.narrative.status === 'authored') return undefined;
      const deadline = AbortSignal.timeout(STEP_TIMEOUT_MS);
      const signal = options.signal
        ? AbortSignal.any([options.signal, deadline])
        : deadline;
      const { activity, timing, documentCard, expectation, prerequisites } =
        scene;
      const keyAttributes = documentCard.keyAttributes.map(
        ({ label, value }) => ({ label, value }),
      );
      const story = {
        storyHistory,
        prerequisites,
        currentActivity: {
          storyId: scene.storyId,
          stepId: scene.stepId,
          stepIndex: scene.stepIndex,
          asOf: timing.displayDate,
          actor: activity.actor.roleLabel,
          recipient: activity.recipient?.roleLabel,
          actionPhrase: activity.actionPhrase,
          fulfillment: activity.fulfillment,
          workObject: activity.workObject.entityLabel,
          referenceCode: activity.workObject.referenceCode,
          rejectedExample: activity.rejectedExample,
          keyAttributes,
        },
        expectation,
      };
      const userPrompt = compactCanonicalJson(story);
      const key = createHash('sha256')
        .update(
          JSON.stringify([
            options.flowId,
            scene.stepIndex,
            scene.stepHash,
            DST_CHAINED_STORY_PROMPT,
            userPrompt,
          ]),
        )
        .digest('hex');
      let saved = cache.get(key);
      if (store && !saved) {
        const entries = await abortable(signal, () =>
          store.read(signal).catch(() => undefined),
        );
        saved = entries?.get(key) ?? saved;
      }
      signal.throwIfAborted();
      if (saved) {
        remember(key, saved);
        return { ...saved, cached: true };
      }
      if (options.cacheOnly) return undefined;
      const response = await abortable(signal, () =>
        completer.complete({
          systemPrompt: DST_CHAINED_STORY_PROMPT,
          userPrompt,
          signal,
          maxTokens: 384,
          reasoning: 'off',
        }),
      );
      signal.throwIfAborted();
      const draft = {
        narrative: {
          ...NarrationSchema.parse(responseObject(response)),
          headline: scene.narrative.headline,
        },
      };
      remember(key, draft);
      if (store)
        void store.write(new Map([[key, draft]])).catch(() => undefined);
      return { ...draft, cached: false };
    },
  };
};
