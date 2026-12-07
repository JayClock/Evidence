// Keep generated paths portable, including Windows device names with extensions.
const deviceName = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i;
export const outputIdPattern = new RegExp(
  `^(?!${deviceName.source.slice(1)})[a-z0-9]+(?:[.-][a-z0-9]+)*$`,
);

export function outputPathSegments(name: string): string[] {
  const segments = name.split('/');
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment.endsWith('.') ||
        segment.trimEnd() !== segment ||
        /[<>:"\\|?*]/.test(segment) ||
        [...segment].some((char) => char.charCodeAt(0) < 32) ||
        deviceName.test(segment),
    )
  )
    throw new Error('OUTPUT_NAME_INVALID: 输出必须是安全的相对文件路径');
  return segments;
}
