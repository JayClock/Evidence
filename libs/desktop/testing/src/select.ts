import { fireEvent, screen, within } from '@testing-library/react';

/** Exercise the same trigger and portalled option as a pointer user. */
export function chooseOption(trigger: HTMLElement, name: string | RegExp) {
  fireEvent.pointerDown(trigger, {
    button: 0,
    pointerType: 'mouse',
    ctrlKey: false,
  });
  fireEvent.click(
    within(screen.getByRole('listbox')).getByRole('option', { name }),
  );
}
