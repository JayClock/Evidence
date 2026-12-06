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
const renderIcon = (size, format, output) =>
  execFileSync('sips', [
    '-s',
    'format',
    format,
    '-z',
    String(size),
    String(size),
    path.join(assets, 'icon.svg'),
    '--out',
    output,
  ]);
const temp = mkdtempSync(path.join(tmpdir(), 'evidence-icons-'));
try {
  const iconset = path.join(temp, 'icon.iconset');
  mkdirSync(iconset);
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const name = `icon_${size}x${size}${scale === 1 ? '' : '@2x'}.png`;
      renderIcon(size * scale, 'png', path.join(iconset, name));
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
  // Merge the single-size ICOs produced by sips. It writes bitmap entries
  // for the small sizes and a PNG-compressed entry for 256 px.
  const windowsSizes = [16, 24, 32, 48, 256];
  const directory = Buffer.alloc(6 + 16 * windowsSizes.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(windowsSizes.length, 4);
  let nextOffset = directory.length;
  const images = windowsSizes.map((size, index) => {
    const output = path.join(temp, `icon-${size}.ico`);
    renderIcon(size, 'ico', output);
    const frame = readFileSync(output);
    if (
      frame.length < 22 ||
      frame.readUInt16LE(2) !== 1 ||
      frame.readUInt16LE(4) !== 1 ||
      frame[6] !== size % 256 ||
      frame[7] !== size % 256
    )
      throw new Error(`Expected one ${size}×${size} ICO entry from sips`);
    const length = frame.readUInt32LE(14);
    const offset = frame.readUInt32LE(18);
    if (!length || offset < 22 || offset + length > frame.length)
      throw new Error(`Invalid ${size}×${size} ICO image data`);

    const entry = 6 + index * 16;
    frame.copy(directory, entry, 6, 18);
    directory.writeUInt32LE(nextOffset, entry + 12);
    nextOffset += length;
    return frame.subarray(offset, offset + length);
  });
  writeFileSync(
    path.join(assets, 'icon.ico'),
    Buffer.concat([directory, ...images]),
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
