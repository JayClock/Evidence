import { existsSync } from 'node:fs';

// A worktree has a .git file, while exports and package builds may have none.
if (
  process.env.HUSKY !== '0' &&
  process.env.NODE_ENV !== 'production' &&
  existsSync('.git')
) {
  const { default: install } = await import('husky');
  const error = install();
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
