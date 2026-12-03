import { execFile } from 'node:child_process';
import { userInfo } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const marker = '\0EVIDENCE_LOGIN_ENV\0';
export function mergeShellEnv(output: string, env: NodeJS.ProcessEnv) {
  const start = output.indexOf(marker);
  if (start < 0) return;
  for (const entry of output.slice(start + marker.length).split('\0')) {
    const split = entry.indexOf('=');
    const key = entry.slice(0, split);
    if (split < 1 || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    const value = entry.slice(split + 1);
    if (key === 'PATH') {
      env.PATH = [
        ...new Set(
          [value, env.PATH ?? '']
            .join(path.delimiter)
            .split(path.delimiter)
            .filter(path.isAbsolute),
        ),
      ].join(path.delimiter);
    } else if (
      env[key] === undefined &&
      !/^(?:EVIDENCE_|ELECTRON_|NODE_|DYLD_|LD_|PWD$|OLDPWD$|SHLVL$|_$)/.test(
        key,
      )
    ) {
      env[key] = value;
    }
  }
}

export async function importLoginEnvironment() {
  try {
    const shell = process.env.SHELL || userInfo().shell;
    if (!shell) return;
    const { stdout } = await promisify(execFile)(
      shell,
      ['-ilc', "printf '\\0EVIDENCE_LOGIN_ENV\\0'; /usr/bin/env -0"],
      { timeout: 1500, killSignal: 'SIGKILL' },
    );
    mergeShellEnv(stdout, process.env);
  } catch {
    // GUI startup and the built-in ACP search paths also work without a login shell.
  }
}
