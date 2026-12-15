import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const roots = ['apps/desktop/src/renderer', 'libs/desktop'];
const skeleton = 'libs/desktop/ui-kit/src/components/skeleton/Skeleton.tsx';
const forbiddenClass =
  /(?:^|[\s'"`:=])((?:transition-all|(?:backdrop-)?blur-(?:in|out)|backdrop-blur)(?=[-\s'"`]|$)|zoom-(?:in|out)-(?:50|75|95)(?=[\s'"`]|$)|(?:animation-)?duration-(?:\d+|\[[^\]\n]+\])(?=[\s'"`]|$)|\[(?:animation|transition)-duration:\s*[\d.]+m?s\]|ease-\[cubic-bezier\([^\]\n]+\)\]|animate-pulse(?=[\s'"`]|$))/g;
const layoutProperties = new Set([
  'width',
  'height',
  'top',
  'left',
  'right',
  'bottom',
  'all',
]);

export function motionViolations(file, source) {
  const failures = [];
  for (const [index, line] of source.split('\n').entries()) {
    const report = (message) =>
      failures.push(`${file}:${index + 1}: ${message}`);
    for (const match of line.matchAll(forbiddenClass)) {
      if (
        match[1] === 'animate-pulse' &&
        file === skeleton &&
        line.slice(0, match.index + 1).endsWith('motion-safe:')
      )
        continue;
      report(`Use a semantic motion token instead of ${match[1]}.`);
    }
    for (const [, properties] of line.matchAll(/transition-\[([^\]]+)\]/g)) {
      if (
        properties
          .split(/[, _]+/)
          .some((property) => layoutProperties.has(property))
      )
        report(`Do not transition layout properties (${properties}).`);
    }
    if (file.endsWith('.css')) {
      for (const [, value] of line.matchAll(
        /(?:^|[;{\s])transition(?:-property)?:\s*([^;]+)/g,
      )) {
        if (
          value
            .split(',')
            .some((item) => layoutProperties.has(item.trim().split(/\s/)[0]))
        )
          report(`Do not transition layout properties (${value}).`);
      }
      if (/\bbackdrop-filter\s*:\s*[^;]*\bblur\(/.test(line))
        report('Do not blur backdrop surfaces.');
    }
  }
  return failures;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const cwd = fileURLToPath(new URL('../../', import.meta.url));
  const paths = roots.flatMap((root) =>
    globSync(`${root}/**/*.{ts,tsx,css}`, {
      cwd,
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/out-tsc/**',
        '**/*.spec.*',
        '**/*.test.*',
      ],
    }),
  );
  const failures = paths.flatMap((file) =>
    motionViolations(
      file.split(path.sep).join('/'),
      readFileSync(path.join(cwd, file), 'utf8'),
    ),
  );
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
  }
}
