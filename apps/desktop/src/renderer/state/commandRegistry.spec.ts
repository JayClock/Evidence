import { describe, expect, it, vi } from 'vitest';
import { commandKeys } from '@evidence/desktop-ui-kit';
import {
  COMMAND_GROUPS,
  buildCommands,
  groupCommands,
} from './commandRegistry';

describe('commandRegistry', () => {
  it('derives one visible command entry from the shared definition', () => {
    const flush = vi.fn();
    const commands = buildCommands({ 'model.flush': flush });
    const save = commands.find(({ id }) => id === 'model.flush');
    expect(save?.keys).toEqual(commandKeys.flush);
    expect(save?.disabled).toBe(false);
    save?.perform();
    expect(flush).toHaveBeenCalledOnce();
  });

  it('keeps unavailable commands visible and groups them in declared order', () => {
    const commands = buildCommands({});
    expect(commands.find(({ id }) => id === 'model.undo')?.disabled).toBe(true);
    expect(groupCommands(commands).map(({ group }) => group.id)).toEqual(
      COMMAND_GROUPS.map(({ id }) => id),
    );
  });

  it('binds glossary and delivery to the same command IDs used by surfaces', () => {
    const commands = buildCommands({
      'view.concept-glossary': vi.fn(),
      'delivery.contract': vi.fn(),
    });
    expect(
      commands.find(({ id }) => id === 'view.concept-glossary')?.keys,
    ).toEqual(commandKeys.glossary);
    expect(commands.find(({ id }) => id === 'delivery.contract')?.keys).toEqual(
      commandKeys.delivery,
    );
  });
});
