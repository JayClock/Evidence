import { execFile } from 'node:child_process';
import { userInfo } from 'node:os';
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
    if (
      env[key] === undefined &&
      (key === 'NODE_EXTRA_CA_CERTS' ||
        !/^(?:EVIDENCE_|ELECTRON_|NODE_|DYLD_|LD_|PATH$|PWD$|OLDPWD$|SHLVL$|_$)/.test(
          key,
        ))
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
    // AI configuration can still use saved keys without a login shell.
  }
}
