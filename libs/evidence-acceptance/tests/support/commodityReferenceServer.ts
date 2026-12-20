import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import type { AuthProfiles } from '../../src/runner/index.js';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { exampleRoot } from './fulfillmentExamples.js';

const root = exampleRoot('commodity-rfp');

export async function loadCommodityAuthProfiles(): Promise<AuthProfiles> {
  const { flows } = await readAcceptanceSuite(
    join(root, '.evidence/acceptance'),
  );
  const roles = new Set(
    flows.flatMap(({ steps }) =>
      steps.map(({ actingRoleRef }) => actingRoleRef),
    ),
  );
  // The example's loopback server accepts fixture actors scoped to tenant a or b.
  return {
    primary: Object.fromEntries(
      Array.from(roles, (role) => [role, { actor: `fixture-a:${role}` }]),
    ),
    foreign: Object.fromEntries(
      Array.from(roles, (role) => [role, { actor: `fixture-b:${role}` }]),
    ),
  };
}

export async function startCommodityReferenceServer() {
  const child = spawn(process.execPath, ['reference-server/server.mjs'], {
    cwd: root,
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = once(child, 'close');
  const close = async () => {
    child.kill();
    await closed;
  };
  const output = createInterface({ input: child.stdout });
  try {
    const [line] = await Promise.race([
      once(output, 'line', { signal: AbortSignal.timeout(5_000) }),
      closed.then(([code, signal]) => {
        throw new Error(
          `Commodity reference server exited before listening (${code ?? signal})`,
        );
      }),
    ]);
    const url =
      /^commodity-rfp reference server listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(
        line,
      )?.[1];
    if (!url)
      throw new Error(`Unexpected commodity server startup output: ${line}`);
    return { url, close };
  } catch (error) {
    await close();
    throw error;
  } finally {
    output.close();
  }
}
