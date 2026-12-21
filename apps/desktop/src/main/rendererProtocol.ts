import { readFile } from 'node:fs/promises';
import path from 'node:path';

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

/** The renderer origin serves only regular build assets inside the immutable ASAR. */
export async function rendererResponse(root: string, requestUrl: string) {
  try {
    const url = new URL(requestUrl);
    if (
      url.protocol !== 'evidence:' ||
      url.host !== 'app' ||
      url.username ||
      url.password
    )
      return new Response(null, { status: 403 });
    const segments = url.pathname.slice(1).split('/').map(decodeURIComponent);
    if (
      segments.some((part) => !part || part === '..' || /[\\/:\0]/.test(part))
    )
      return new Response(null, { status: 403 });
    const file = path.join(root, ...segments);
    return new Response(new Uint8Array(await readFile(file)), {
      headers: {
        'Content-Type':
          contentTypes[path.extname(file)] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'none'",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
