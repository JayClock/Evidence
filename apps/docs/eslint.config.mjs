import baseConfig from '../../eslint.config.mjs';

// VitePress serves the generated LikeC4 bundles from public in development.
export default [{ ignores: ['public/diagrams/c4/'] }, ...baseConfig];
