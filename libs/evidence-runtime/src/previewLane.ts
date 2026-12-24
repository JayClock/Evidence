import { setImmediate } from 'node:timers/promises';
import { compactCanonicalJson, equalJsonData } from '@evidence/schema';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import type { StoryIndex } from '@evidence/model-core';
import {
  previewDelivery,
  previewSources,
  type PreviewInput,
} from './preview.js';

/** One editor session, one opening baseline and one draft analysis policy.
 * Never enqueue exports, checks or mutations here. */
export class PreviewLane {
  private running = false;
  private next?: () => void;
  private current?: {
    key: string;
    controller: AbortController;
    result: Promise<unknown>;
  };

  invalidate(reason = 'REVISION_CONFLICT') {
    this.current?.controller.abort(Error(reason));
    this.current = undefined;
    this.next = undefined;
  }

  request(input: PreviewInput, index: StoryIndex) {
    const sources = previewSources(input.rootPath);
    const { delivery, acceptance, digest, baselineError } = sources;
    const key = compactCanonicalJson([
      input.revision,
      delivery,
      acceptance,
      digest ?? null,
      baselineError ?? null,
    ]);
    if (this.current?.key === key) return this.current.result;
    this.invalidate();
    const controller = new AbortController();
    const { signal } = controller;
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const cancel = () => reject(signal.reason);
    signal.addEventListener('abort', cancel, { once: true });
    this.current = { key, controller, result: promise };
    const run = async () => {
      this.running = true;
      try {
        // Let queued story reads and newer edits run before starting compilation.
        await setImmediate(undefined, { signal });
        const preview = await previewDelivery(input, sources, index, signal);
        signal.throwIfAborted();
        // A configuration file can also be replaced outside the editor.
        const current = resolveWorkspaceConfig(
          readWorkspaceConfig(input.rootPath),
        );
        if (
          !equalJsonData(current.delivery, delivery) ||
          !equalJsonData(current.acceptance, acceptance)
        )
          throw Error('REVISION_CONFLICT');
        resolve(preview);
      } catch (error) {
        if (this.current?.controller === controller) this.current = undefined;
        reject(error);
      } finally {
        signal.removeEventListener('abort', cancel);
        this.running = false;
        const next = this.next;
        this.next = undefined;
        next?.();
      }
    };
    if (this.running) this.next = run;
    else void run();
    return promise;
  }
}
