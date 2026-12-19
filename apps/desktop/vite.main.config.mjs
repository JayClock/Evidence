import { desktopBoundary } from '../../tools/workspace-rules/desktop-bundle.mjs';
import { defineConfig } from 'vite';

/**
 * Workspace packages are consumed from `src` through the `@evidence/source`
 * export condition declared in their `package.json`, mirroring
 * `customConditions` in `tsconfig.base.json`. That keeps this config free of a
 * package-by-package alias table that has to be updated on every new library.
 *
 * Electron Forge adds `node` to the condition list for the main target, and
 * every Node built-in stays external via its own config.
 */
const SOURCE_CONDITIONS = [
  '@evidence/source',
  'module',
  'development|production',
];

export default defineConfig({
  plugins: [
    desktopBoundary('main'),
    {
      name: 'prism-uri-template-commonjs',
      enforce: 'pre',
      transform(code, id) {
        if (!id.endsWith('/uri-template-lite/index.js')) return;
        // uri-template-lite publishes URI via top-level `this`. Make the
        // CommonJS export explicit before Rolldown rewrites `this` to undefined.
        return code.replace('this.URI || (this.URI = {})', 'exports.URI = {}');
      },
    },
  ],
  resolve: {
    conditions: SOURCE_CONDITIONS,
    // Bruno calls require('ohm-js').grammar, but Ohm 16's `module` entry
    // only exposes grammar on the default export. Bundle its CommonJS entry.
    alias: [{ find: /^ohm-js$/, replacement: 'ohm-js/index.js' }],
  },
  build: {
    // `@electron-forge/plugin-vite` emits CJS without `build.ssr: true`, so
    // Vite 8's Rolldown defaults to `platform: 'browser'` and turns
    // `import.meta.url` into `{}.url` (`undefined`), breaking `createRequire`.
    rolldownOptions: {
      platform: 'node',
    },
  },
});
