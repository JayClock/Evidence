import {
  activeCommandLayer,
  commandEditor,
  commandLocalNavigation,
  useCommandHotkeys,
} from '@evidence/desktop-ui-kit';
import type { CommandItem } from './commandRegistry';

const drawer = '[data-workbench-chain-debug]';
const storyReading = '[data-workbench-story-reading]';
const readingControl = `${commandLocalNavigation}, button, a, [role="button"]`;

export const useEditorShortcuts = (
  commands: readonly CommandItem[],
  {
    handoffModal,
    interruptRehearsal,
    temporaryPaneOpen,
  }: {
    handoffModal: (action: () => void) => void;
    interruptRehearsal: () => void;
    temporaryPaneOpen: boolean;
  },
): void => {
  useCommandHotkeys(
    commands.flatMap((command) => {
      const interruptsRehearsal =
        command.scope === 'story' ||
        command.scope === 'history' ||
        command.scope === 'dismiss';
      if (
        command.id === 'view.settings' ||
        !command.keys ||
        (command.disabled && !interruptsRehearsal)
      )
        return [];
      return [
        {
          keys: command.keys,
          run: (event, key) => {
            const target =
              event.target instanceof Element ? event.target : null;
            const layer = activeCommandLayer(target);
            if (layer) {
              const owner = layer.matches('[data-workbench-glossary]')
                ? 'glossary'
                : layer.matches('[data-workbench-delivery]')
                  ? 'delivery'
                  : undefined;
              if (
                command.disabled ||
                !key.mod ||
                !owner ||
                !command.layers?.includes(owner)
              )
                return;
              event.preventDefault();
              if (command.handoff) handoffModal(() => void command.perform());
              else void command.perform();
              return;
            }

            const typing = !!target?.closest(commandEditor);
            const inDrawer = !!target?.closest(drawer);
            const local = !!target?.closest(commandLocalNavigation);
            const inCanvas = !!target?.closest('[data-region="canvas-stage"]');
            const inStory =
              !!target?.closest(storyReading) &&
              (!target.closest(readingControl) ||
                !!target.closest('[data-story-step-toggle]'));
            if (command.scope === 'dismiss') {
              const emptySearch =
                temporaryPaneOpen &&
                target instanceof HTMLInputElement &&
                target.hasAttribute('data-workbench-flow-search') &&
                !target.value;
              if (
                inDrawer ||
                (typing &&
                  !emptySearch &&
                  !target?.closest('[data-canvas-composer]'))
              )
                return;
            } else if (key.mod && command.scope === 'editing') {
              // Explicit workbench commands may run while editing. Text undo/redo and bare keys stay local.
            } else {
              if (
                typing ||
                (local && !key.mod) ||
                (inDrawer && (key.alt || key.shift))
              )
                return;
              if (command.scope === 'canvas' && (!inCanvas || local)) return;
            }
            // The key pauses rehearsal even when focus or a navigation boundary rules out moving.
            if (interruptsRehearsal) interruptRehearsal();
            if (
              command.disabled ||
              (command.scope === 'story' && (!inStory || inDrawer)) ||
              (command.scope === 'history' &&
                ((!inStory && !inCanvas) || inDrawer))
            )
              return;
            event.preventDefault();
            void command.perform();
          },
        },
      ];
    }),
  );
};
