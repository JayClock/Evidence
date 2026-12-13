import type { ViteUserConfigFnObject } from 'vitest/config';

export function nodeProject(
  root: string,
  name?: string,
): ViteUserConfigFnObject;
export function reactProject(root: string): ViteUserConfigFnObject;
