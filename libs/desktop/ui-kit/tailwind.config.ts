import { CATEGORY_TOKENS } from './src/tokens/categoryVisuals';

// Publish the canvas palette to Tailwind without duplicating its color values.
export default {
  theme: {
    extend: {
      colors: Object.fromEntries(
        Object.entries(CATEGORY_TOKENS).map(
          ([category, { text, fill, stroke }]) => [
            `domain-${category}`,
            { DEFAULT: text, subtle: fill, border: stroke },
          ],
        ),
      ),
    },
  },
};
