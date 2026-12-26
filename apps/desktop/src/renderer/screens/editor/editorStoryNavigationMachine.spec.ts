import type { StoryLocation } from '@evidence/desktop-feature-story';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { resolveStoryTraces } from '@evidence/model-core';
import { createActor, type EventFrom } from 'xstate';
import { describe, expect, it, vi } from 'vitest';
import {
  editorStoryNavigationMachine,
  storyNavigationModel,
  type StoryNavigationChange,
} from './editorStoryNavigationMachine';

type Sync = Extract<
  EventFrom<typeof editorStoryNavigationMachine>,
  { type: 'SYNC' }
>;

function setupNavigation() {
  const document = createDesktopStoryFixture();
  const [author] = resolveStoryTraces(document);
  const [signed] = author!.steps;
  const first = {
    ...signed!,
    sequence: 1,
    ref: `first-signing/${signed!.ref}`,
  };
  const second = {
    ...signed!,
    sequence: 2,
    ref: `second-signing/${signed!.ref}`,
  };
  const journey = {
    ...author!,
    flowId: 'double-signing',
    journey: true as const,
    steps: [first, second],
  };
  const authored = { ...author!, steps: [signed!] };
  const workspace = {
    rootPath: '/procurement',
    persistenceId: 'open-1',
    revision: 1,
  };
  const model = storyNavigationModel(workspace, [journey, authored], document);
  const actor = createActor(editorStoryNavigationMachine).start();
  let view: Sync['view'] = {
    flowId: journey.flowId,
    sequence: first.sequence,
    lens: 'business',
    canReuse: true,
  };
  const apply = vi.fn((change: StoryNavigationChange) => {
    switch (change.type) {
      case 'locate':
        view = {
          ...view,
          flowId: change.flow.flowId,
          sequence: change.sequence,
          lens: change.restoreLens ?? change.reviewLens ?? view.lens,
          request: change.request,
        };
        break;
      case 'step':
        view = { ...view, sequence: change.sequence, request: undefined };
        break;
      case 'clear':
        view = { ...view, flowId: null, sequence: null, request: undefined };
        break;
      case 'clearRequest':
        view = { ...view, request: undefined };
        break;
    }
  });
  const sync = (next = model) =>
    actor.send({ type: 'SYNC', model: next, view, apply });
  sync();
  const locate = (
    location: StoryLocation,
    next = model,
    explicitNull = false,
  ) => {
    const accepted = vi.fn();
    actor.send({
      type: 'LOCATE',
      model: next,
      location,
      explicitNull,
      accepted,
      apply,
    });
    return accepted.mock.calls.length === 1;
  };
  return {
    actor,
    apply,
    authored,
    document,
    first,
    journey,
    locate,
    model,
    second,
    sync,
    workspace,
  };
}

describe('editor story navigation', () => {
  it('records distinct calls within the same journey and applies a repeated destination once', () => {
    const { actor, apply, first, journey, locate, model, second, sync } =
      setupNavigation();
    const secondCall = {
      source: 'graph' as const,
      flowId: journey.flowId,
      stepKey: second.ref,
      fieldName: 'contractId',
    };
    expect(locate(secondCall)).toBe(true);
    expect(locate(secondCall)).toBe(true);
    sync();
    expect(apply).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: 'locate',
        sequence: second.sequence,
        request: expect.objectContaining({ stepKey: second.ref, nonce: 1 }),
      }),
    );

    const { cursor, past } = actor.getSnapshot().context;
    actor.send({
      type: 'RESTORE',
      direction: 'past',
      entry: past[0]!,
      model,
      from: cursor,
      apply,
    });
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'locate',
        sequence: first.sequence,
        request: expect.objectContaining({ stepKey: first.ref, nonce: 2 }),
      }),
    );

    const { cursor: restored, future } = actor.getSnapshot().context;
    actor.send({
      type: 'RESTORE',
      direction: 'future',
      entry: future[0]!,
      model,
      from: restored,
      apply,
    });
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'locate',
        sequence: second.sequence,
        request: expect.objectContaining({
          stepKey: second.ref,
          fieldName: 'contractId',
        }),
      }),
    );
  });

  it('issues a new review request when reopening an already displayed item', () => {
    const { apply, first, journey, locate, sync } = setupNavigation();
    const location: StoryLocation = {
      source: 'review',
      flowId: journey.flowId,
      stepKey: first.ref,
      item: { kind: 'dispute', id: 'disputed-signing' },
    };
    expect(locate(location)).toBe(true);
    expect(locate(location)).toBe(true);
    expect(apply).toHaveBeenCalledTimes(1);
    sync();

    expect(locate(location)).toBe(true);
    expect(apply).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'locate',
        request: expect.objectContaining({ item: location.item, nonce: 2 }),
      }),
    );
  });

  it('ignores playback commands from an earlier occurrence after leaving it and returning', () => {
    const { actor, apply, first, journey, locate, model, second } =
      setupNavigation();
    const from = actor.getSnapshot().context.cursor;
    expect(
      locate({ source: 'act', flowId: journey.flowId, stepKey: second.ref }),
    ).toBe(true);
    expect(
      locate({ source: 'act', flowId: journey.flowId, stepKey: first.ref }),
    ).toBe(true);
    apply.mockClear();
    actor.send({
      type: 'STEP',
      model,
      from,
      flowId: journey.flowId,
      stepRef: second.ref,
      apply,
    });
    expect(apply).not.toHaveBeenCalled();

    actor.send({
      type: 'STEP',
      model,
      from: actor.getSnapshot().context.cursor,
      flowId: journey.flowId,
      stepRef: second.ref,
      apply,
    });
    expect(apply).toHaveBeenCalledExactlyOnceWith({
      type: 'step',
      sequence: second.sequence,
    });
  });

  it('accepts a same-story step by ref and rejects an unrelated or repeated commit', () => {
    const { actor, apply, authored, first, journey, model, second } =
      setupNavigation();
    const from = actor.getSnapshot().context.cursor;
    const accepted = vi.fn();
    const event = { type: 'STEP', model, from, apply, accepted } as const;
    actor.send({
      ...event,
      flowId: journey.flowId,
      stepRef: authored.steps[0]!.ref,
    });
    actor.send({
      ...event,
      flowId: authored.flowId,
      stepRef: authored.steps[0]!.ref,
    });
    expect(accepted).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();
    actor.send({ ...event, flowId: journey.flowId, stepRef: second.ref });
    actor.send({ ...event, flowId: journey.flowId, stepRef: first.ref });
    expect(accepted).toHaveBeenCalledOnce();
    expect(apply).toHaveBeenCalledExactlyOnceWith({
      type: 'step',
      sequence: second.sequence,
    });
    expect(actor.getSnapshot().context.cursor?.entry.stepKey).toBe(second.ref);
    expect(actor.getSnapshot().context.past).toEqual([]);

    apply.mockClear();
    const focus = {
      ...event,
      from: actor.getSnapshot().context.cursor,
      flowId: journey.flowId,
      stepRef: second.ref,
    };
    actor.send(focus);
    expect(apply).not.toHaveBeenCalled();
    actor.send({ ...focus, focus: true });
    expect(apply).toHaveBeenCalledExactlyOnceWith({
      type: 'step',
      sequence: second.sequence,
    });
    expect(actor.getSnapshot().context.past).toEqual([]);
  });

  it('keeps the same ref through renumbering and discards it when the sequence is reused', () => {
    const {
      actor,
      apply,
      authored,
      document,
      first,
      journey,
      locate,
      model,
      second,
      sync,
      workspace,
    } = setupNavigation();
    expect(
      locate({ source: 'graph', flowId: journey.flowId, stepKey: second.ref }),
    ).toBe(true);
    const previous = actor.getSnapshot().context.cursor!;
    const moved = { ...second, sequence: 3 };
    const renumbered = storyNavigationModel(
      { ...workspace, revision: 2 },
      [{ ...journey, steps: [first, moved] }, authored],
      document,
    );
    apply.mockClear();
    sync(renumbered);
    expect(apply).toHaveBeenCalledExactlyOnceWith({
      type: 'step',
      sequence: moved.sequence,
    });

    apply.mockClear();
    actor.send({
      type: 'STEP',
      model,
      from: previous,
      flowId: journey.flowId,
      stepRef: first.ref,
      apply,
    });
    expect(locate(previous.request!, renumbered)).toBe(false);
    expect(apply).not.toHaveBeenCalled();

    const replacement = storyNavigationModel(
      { ...workspace, revision: 3 },
      [
        { ...journey, steps: [{ ...first, sequence: moved.sequence }] },
        authored,
      ],
      document,
    );
    sync(replacement);
    expect(apply).toHaveBeenCalledExactlyOnceWith({
      type: 'step',
      sequence: null,
    });
    expect(
      locate(
        { source: 'graph', flowId: journey.flowId, stepKey: second.ref },
        replacement,
      ),
    ).toBe(false);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('removes a deleted history location even when a surviving call has the same sequence', () => {
    const {
      actor,
      apply,
      authored,
      document,
      first,
      journey,
      locate,
      model,
      second,
      sync,
      workspace,
    } = setupNavigation();
    locate({ source: 'graph', flowId: journey.flowId, stepKey: second.ref });
    locate({ source: 'tree', flowId: authored.flowId });
    const old = actor.getSnapshot().context;
    const revised = storyNavigationModel(
      { ...workspace, revision: 2 },
      [
        { ...journey, steps: [{ ...first, sequence: second.sequence }] },
        authored,
      ],
      document,
    );
    sync(revised);
    apply.mockClear();
    actor.send({
      type: 'RESTORE',
      direction: 'past',
      entry: old.past[1]!,
      model,
      from: old.cursor,
      apply,
    });
    expect(apply).not.toHaveBeenCalled();
    const { cursor, past } = actor.getSnapshot().context;
    expect(past.map(({ stepKey }) => stepKey)).toEqual([first.ref]);
    actor.send({
      type: 'RESTORE',
      direction: 'past',
      entry: past[0]!,
      model: revised,
      from: cursor,
      apply,
    });
    expect(apply).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: 'locate',
        sequence: second.sequence,
        request: expect.objectContaining({ stepKey: first.ref }),
      }),
    );
  });

  it.each([
    { rootPath: '/procurement', persistenceId: 'open-2' },
    { rootPath: '/other', persistenceId: 'open-1' },
  ])(
    'scopes remembered calls and history to $rootPath with $persistenceId',
    (nextWorkspace) => {
      const {
        actor,
        apply,
        authored,
        document,
        first,
        journey,
        locate,
        model,
        second,
        sync,
        workspace,
      } = setupNavigation();
      locate({ source: 'graph', flowId: journey.flowId, stepKey: second.ref });
      locate({ source: 'tree', flowId: authored.flowId });
      expect(locate({ source: 'tree', flowId: journey.flowId })).toBe(true);
      expect(apply).toHaveBeenLastCalledWith(
        expect.objectContaining({
          type: 'locate',
          request: expect.objectContaining({ stepKey: second.ref }),
        }),
      );
      locate({ source: 'tree', flowId: authored.flowId });
      const old = actor.getSnapshot().context;
      const reopened = storyNavigationModel(
        { ...workspace, ...nextWorkspace },
        [journey, authored],
        document,
      );
      sync(reopened);
      apply.mockClear();
      actor.send({
        type: 'RESTORE',
        model,
        from: old.cursor,
        direction: 'past',
        entry: old.past.at(-1)!,
        apply,
      });
      expect(locate(old.cursor!.request!, reopened)).toBe(false);
      expect(apply).not.toHaveBeenCalled();
      expect(actor.getSnapshot().context.past).toEqual([]);

      expect(locate({ source: 'tree', flowId: journey.flowId }, reopened)).toBe(
        true,
      );
      expect(apply).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          type: 'locate',
          request: expect.objectContaining({
            stepKey: first.ref,
            workspace: reopened.workspace.rootPath,
          }),
        }),
      );
    },
  );

  it('restores a flow overview even when a step is remembered', () => {
    const { actor, apply, authored, journey, locate, model } =
      setupNavigation();
    expect(
      locate({ source: 'tree', flowId: journey.flowId }, model, true),
    ).toBe(true);
    expect(locate({ source: 'tree', flowId: authored.flowId })).toBe(true);
    const { cursor, past } = actor.getSnapshot().context;
    actor.send({
      type: 'RESTORE',
      direction: 'past',
      entry: past.at(-1)!,
      model,
      from: cursor,
      apply,
    });
    expect(apply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'locate',
        sequence: null,
        request: expect.objectContaining({
          flowId: journey.flowId,
          stepKey: undefined,
        }),
      }),
    );
  });
});
