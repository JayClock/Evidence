import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { markTarget, observeActions, shotActions } from './coordinates.mjs';

export class MediaError extends Error {}

// CDP sends no frames during a hold. Retain the final image through the end mark.
export function timeline(timestamps, end) {
  assert(timestamps.length > 0, 'Empty capture');
  assert(Number.isFinite(end) && end > timestamps[0], 'Invalid end mark');
  const entries = timestamps.map((time, i) => {
    assert(Number.isFinite(time), 'Missing timestamp');
    const duration = (timestamps[i + 1] ?? end) - time;
    assert(duration >= 0, 'Frame timestamp moved backwards');
    return 'file ' + i + '.jpg\nduration ' + duration.toFixed(6);
  });
  return [
    'ffconcat version 1.0',
    ...entries,
    'file ' + (timestamps.length - 1) + '.jpg',
    '',
  ].join('\n');
}

export async function capture(
  page,
  directory,
  act,
  signal,
  { recordActions = false } = {},
) {
  await mkdir(directory);
  const session = await page.context().newCDPSession(page);
  const timestamps = [];
  const writes = new Set();
  const events = recordActions ? [] : undefined;
  let stopObserving;
  let failure;
  const failed = (error) => {
    failure ??= new MediaError(error.message, { cause: error });
  };
  const first = Promise.withResolvers();
  function receive({ sessionId, data }) {
    session.send('Page.screencastFrameAck', { sessionId }).catch(failed);
    if (writes.size >= 32) failed(new Error('Frame queue overflow'));
    if (failure) return;
    const index = timestamps.length;
    // CDP swap times can regress, especially across navigation. Use the same
    // first-frame receive time to anchor the encoded footage and input events.
    timestamps.push(performance.now() / 1000);
    const writing = writeFile(
      path.join(directory, index + '.jpg'),
      data,
      'base64',
    )
      .catch(failed)
      .finally(() => writes.delete(writing));
    writes.add(writing);
    first.resolve();
  }
  let end;
  try {
    if (events) stopObserving = await observeActions(session, events);
    session.on('Page.screencastFrame', receive);
    await session.send('Page.startScreencast', { format: 'jpeg', quality: 95 });
    await Promise.race([
      first.promise,
      delay(5000, null, { signal, ref: false }).then(() => {
        throw new MediaError('Screencast produced no frames');
      }),
    ]);
    if (failure) throw failure;
    await act(
      events &&
        (async (target, label) => {
          events.push(await markTarget(page, target, label));
        }),
    );
    await session.send('Page.stopScreencast');
    end = performance.now() / 1000;
  } finally {
    session.off('Page.screencastFrame', receive);
    await stopObserving?.().catch(failed);
    await session.detach().catch(failed);
    await Promise.all(writes);
  }
  if (failure) throw failure;
  const duration = end - timestamps[0];
  try {
    await writeFile(
      path.join(directory, 'frames.ffconcat'),
      timeline(timestamps, end),
    );
  } catch (error) {
    throw new MediaError(error.message, { cause: error });
  }
  return {
    frames: timestamps.length,
    duration,
    timestamps: timestamps.map((t) => +(t - timestamps[0]).toFixed(6)),
    ...(events && { actions: shotActions(events, timestamps[0], end) }),
  };
}
