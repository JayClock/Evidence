import { describe, expect, it, vi } from 'vitest';
import { commandFilter } from '@evidence/desktop-ui-kit';

import {
  CHORDS,
  COMMAND_GROUPS,
  buildCommands,
  groupCommands,
  type CommandCapabilities,
  type CommandHandlers,
} from './commandRegistry';

const capabilities = (
  overrides: Partial<CommandCapabilities> = {},
): CommandCapabilities => ({
  canUndo: true,
  canRedo: false,
  hasSelection: false,
  ...overrides,
});

const handlers = (): CommandHandlers => ({
  flush: vi.fn(),
  undo: vi.fn(),
  redo: vi.fn(),
  openGlossary: vi.fn(),
  openChainDebug: vi.fn(),
  openNextTriage: vi.fn(),
  toggleCanvasLens: vi.fn(),
  toggleSidebar: vi.fn(),
  zoomToSelection: vi.fn(),
  openDelivery: vi.fn(),
  rerunSensors: vi.fn(),
  startStorming: vi.fn(),
});

const find = (id: string, overrides: Partial<CommandCapabilities> = {}) =>
  buildCommands(capabilities(overrides), handlers()).find(
    (command) => command.id === id,
  );

describe('buildCommands', () => {
  it('covers the built-in groups; AI settings is registered by the workspace', () => {
    const commands = buildCommands(capabilities(), handlers());
    const groups = new Set(commands.map((command) => command.category));

    expect([...groups].sort()).toEqual(
      COMMAND_GROUPS.filter((group) => group.id !== 'agent')
        .map((group) => group.id)
        .sort(),
    );
  });

  it('prints the chord the shortcut map actually binds', () => {
    expect(find('model.flush')?.shortcut).toBe(CHORDS.flush);
    expect(find('view.concept-glossary')?.shortcut).toBe(CHORDS.glossary);
    expect(find('delivery.contract')?.shortcut).toBe(CHORDS.delivery);
  });

  it('keeps evidence storming and checks discoverable', () => {
    const spy = handlers();
    const commands = buildCommands(capabilities(), spy);
    commands.find((command) => command.id === 'model.storming')?.perform();
    commands.find((command) => command.id === 'diagnostics.rerun')?.perform();
    expect(spy.startStorming).toHaveBeenCalledOnce();
    expect(spy.rerunSensors).toHaveBeenCalledOnce();
  });

  it('opens delivery through its registered handler', () => {
    const spy = handlers();
    const commands = buildCommands(capabilities(), spy);

    commands.find((command) => command.id === 'delivery.contract')?.perform();

    expect(spy.openDelivery).toHaveBeenCalledTimes(1);
  });

  it('greys out history and view rows that would not change anything', () => {
    expect(find('model.redo')?.disabled).toBe(true);
    expect(find('model.undo')?.disabled).toBe(false);
    expect(find('view.graph')).toBeUndefined();
    expect(find('diagnostics.rerun', { checking: true })?.disabled).toBe(true);
    expect(find('view.zoom-selection')?.disabled).toBe(true);
    expect(find('view.zoom-selection', { hasSelection: true })?.disabled).toBe(
      false,
    );
  });

  it.each(['台账', '实体', 'ledger'])(
    'finds the same glossary command by its %s alias',
    (query) => {
      const spy = handlers();
      const commands = buildCommands(capabilities(), spy);
      const glossaryCommands = commands.filter(
        ({ id, keywords, shortcut, title }) =>
          shortcut === CHORDS.glossary &&
          commandFilter(id, query, [title, ...(keywords ?? [])]) > 0,
      );
      expect(glossaryCommands.map(({ id }) => id)).toEqual([
        'view.concept-glossary',
      ]);
      glossaryCommands[0].perform();
      expect(spy.openGlossary).toHaveBeenCalledOnce();
    },
  );

  it('offers the new workbench actions rather than retired surfaces', () => {
    const spy = handlers();
    const commands = buildCommands(capabilities(), spy);
    for (const id of ['chain.debug', 'triage.next'])
      commands.find((command) => command.id === id)?.perform();
    expect(spy.openChainDebug).toHaveBeenCalledOnce();
    expect(spy.openNextTriage).toHaveBeenCalledOnce();
    expect(commands.map(({ id }) => id)).not.toEqual(
      expect.arrayContaining(['view.journey']),
    );
    for (const id of [
      'story.start',
      'story.close',
      'view.rail-diagnostics',
      'diagnostics.problems',
    ])
      expect(find(id)).toBeUndefined();
    expect(
      buildCommands(capabilities(), { ...spy, openNextTriage: undefined }).find(
        ({ id }) => id === 'triage.next',
      )?.disabled,
    ).toBe(true);
  });

  it('runs the handler rather than reimplementing the action', () => {
    const spy = handlers();
    const save = buildCommands(capabilities(), spy).find(
      (command) => command.id === 'model.flush',
    );

    save?.perform();

    expect(spy.flush).toHaveBeenCalledTimes(1);
  });

  it('keeps disabled rows in the list so the feature reads as present', () => {
    const commands = buildCommands(
      capabilities({ canUndo: false }),
      handlers(),
    );

    expect(
      commands.find((command) => command.id === 'model.undo')?.disabled,
    ).toBe(true);
  });
});

describe('groupCommands', () => {
  it('orders buckets as declared and drops the empty ones', () => {
    const buckets = groupCommands([
      {
        id: 'ai-settings',
        title: '配置大模型',
        category: 'agent',
        perform: vi.fn(),
      },
      ...buildCommands(capabilities(), handlers()).filter(
        ({ category }) => category === 'model',
      ),
    ]);

    expect(buckets.map((bucket) => bucket.group.id)).toEqual([
      'model',
      'agent',
    ]);
  });
});
