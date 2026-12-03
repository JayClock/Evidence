// Run on macOS with the system image tools after editing build-assets/icon.svg.
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const assets = fileURLToPath(new URL('../build-assets/', import.meta.url));
const temp = mkdtempSync(path.join(tmpdir(), 'evidence-icons-'));
try {
  const iconset = path.join(temp, 'icon.iconset');
  mkdirSync(iconset);
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const pixels = String(size * scale);
      const name = `icon_${size}x${size}${scale === 1 ? '' : '@2x'}.png`;
      execFileSync('sips', [
        '-s',
        'format',
        'png',
        '-z',
        pixels,
        pixels,
        path.join(assets, 'icon.svg'),
        '--out',
        path.join(iconset, name),
      ]);
    }
  }
  execFileSync('iconutil', [
    '-c',
    'icns',
    iconset,
    '-o',
    path.join(assets, 'icon.icns'),
  ]);
  writeFileSync(
    path.join(assets, 'icon.png'),
    readFileSync(path.join(iconset, 'icon_512x512.png')),
  );
  // ICO permits PNG-compressed entries. Zero width and height encode 256 pixels.
  const image = readFileSync(path.join(iconset, 'icon_256x256.png'));
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(image.length, 14);
  header.writeUInt32LE(header.length, 18);
  writeFileSync(path.join(assets, 'icon.ico'), Buffer.concat([header, image]));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
