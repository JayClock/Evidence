import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import path from 'node:path';

// Also used by the isolated CLI smoke jobs, which have no workspace install.
export async function hashFile(file, algorithm = 'sha256', encoding = 'hex') {
  const hash = createHash(algorithm);
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest(encoding);
}

export async function checksumLine(file) {
  return `${await hashFile(file)}  ${path.basename(file)}\n`;
}
