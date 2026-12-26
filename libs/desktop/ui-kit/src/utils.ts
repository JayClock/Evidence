import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Tailwind learns these names from @theme; the runtime merger does not.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      spacing: ['control', 'control-md', 'control-xs', 'control-gap', 'card'],
      radius: ['control', 'card', 'dialog'],
      text: ['control', 'control-md', 'control-xs'],
    },
  },
});

/**
 * Joins conditional class names and lets the last Tailwind utility win.
 *
 * Components accept a `className` override, so a caller that narrows a border
 * or a padding must not fight the component's own utilities in the cascade.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
