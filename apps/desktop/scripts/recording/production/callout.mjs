import { GlobalFonts } from '@napi-rs/canvas';

export const width = 1920;
export const height = 1080;
export const captionInset = Math.ceil(height * 0.18);
export const colors = {
  background: '#101b2a',
  panel: '#182738',
  rule: '#30485d',
  text: '#f5f8fc',
  secondary: '#c2d1df',
  accent: '#ffd18b',
};

const cjkFamilies = [
  'Evidence Recording CJK', // Optional alias for a local font registered by the caller.
  'Noto Sans CJK SC',
  'Noto Sans SC',
  'Source Han Sans SC',
  'PingFang SC',
  'Hiragino Sans GB',
  'Microsoft YaHei',
  'WenQuanYi Zen Hei',
  'Arial Unicode MS',
];
const cjk = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u;
const latinFonts = 'Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
const wordSegments = new Intl.Segmenter('zh', { granularity: 'word' });
const graphemeSegments = new Intl.Segmenter('zh');
let cjkFont;

export const containsChinese = (text) => cjk.test(text);

function fontFamilies(value) {
  if (!containsChinese(value)) return latinFonts;
  cjkFont ??= cjkFamilies.find((family) => GlobalFonts.has(family));
  if (!cjkFont) {
    throw new Error(
      'No offline Chinese font found; install Noto Sans CJK SC or register a local font as Evidence Recording CJK',
    );
  }
  return `"${cjkFont}", ${latinFonts}`;
}

function textWidth(ctx, value) {
  const { width, actualBoundingBoxLeft, actualBoundingBoxRight } =
    ctx.measureText(value);
  return (
    Math.max(0, actualBoundingBoxLeft) + Math.max(width, actualBoundingBoxRight)
  );
}

function* wrapTokens(paragraph) {
  let sign = '';
  for (const { segment } of wordSegments.segment(paragraph)) {
    if (sign) {
      if (/^\p{N}/u.test(segment)) {
        yield sign + segment;
        sign = '';
        continue;
      }
      yield sign;
      sign = '';
    }
    if (/^[+−-]$/u.test(segment)) sign = segment;
    else yield segment;
  }
  if (sign) yield sign;
}

function wrap(ctx, value, available, maxLines) {
  const paragraphs = value.split('\n');
  if (maxLines === 1) {
    return paragraphs.length === 1 && textWidth(ctx, value) <= available
      ? paragraphs
      : undefined;
  }
  const lines = [];
  for (const paragraph of paragraphs) {
    let line = '';
    for (const segment of wrapTokens(paragraph)) {
      if (!segment.trim()) {
        if (line) line += segment;
        continue;
      }
      if (textWidth(ctx, line + segment) <= available) {
        line += segment;
        continue;
      }
      if (line) {
        lines.push(line.trimEnd());
        if (lines.length >= maxLines) return;
      }
      line = segment;
      if (textWidth(ctx, line) <= available) continue;
      if (/^[+−-]\p{N}/u.test(line)) return;
      line = '';
      for (const { segment: glyph } of graphemeSegments.segment(segment)) {
        if (textWidth(ctx, line + glyph) > available) {
          if (!line || textWidth(ctx, glyph) > available) return;
          lines.push(line);
          if (lines.length >= maxLines) return;
          line = '';
        }
        line += glyph;
      }
    }
    lines.push(line.trimEnd());
    if (lines.length > maxLines) return;
  }
  return lines;
}

export function layoutText(
  ctx,
  value,
  available,
  { size, minSize = size, weight = 500, maxLines = 1 },
) {
  const families = fontFamilies(value);
  for (let px = size; ; px = Math.max(minSize, px - 2)) {
    const font = `${weight} ${px}px ${families}`;
    ctx.font = font;
    const lines = wrap(ctx, value, available, maxLines);
    if (lines) {
      let left = 0;
      let right = 0;
      let ascent = 0;
      let descent = 0;
      for (const line of lines) {
        const m = ctx.measureText(line);
        left = Math.max(left, m.actualBoundingBoxLeft);
        right = Math.max(right, m.width, m.actualBoundingBoxRight);
        ascent = Math.max(ascent, m.actualBoundingBoxAscent);
        descent = Math.max(descent, m.actualBoundingBoxDescent);
      }
      if (left + right <= available) {
        const lineHeight = Math.ceil(Math.max(px * 1.26, ascent + descent));
        return {
          font,
          lines,
          left,
          lineHeight,
          width: left + right,
          height: lines.length * lineHeight,
          baseline: (lineHeight + ascent - descent) / 2,
        };
      }
    }
    if (px === minSize) return;
  }
}

export function requiredLayout(ctx, value, available, options, field) {
  const layout = layoutText(ctx, value, available, options);
  if (!layout) throw new Error(`${field} is too long to display legibly`);
  return layout;
}

export function drawText(ctx, layout, x, y, color = colors.text) {
  ctx.font = layout.font;
  ctx.fillStyle = color;
  x += layout.left;
  y += layout.baseline;
  for (const line of layout.lines) {
    if (line) ctx.fillText(line, x, y);
    y += layout.lineHeight;
  }
}

const bounds = {
  left: 64,
  right: width - 64,
  top: captionInset,
  bottom: height - captionInset,
};
const padX = 28;
const padY = 19;
const targetGap = 14;

function placement({ width, height }, blocked) {
  const xs = [bounds.left, bounds.right - width];
  const ys = [bounds.top, bounds.bottom - height];
  for (const { left, right, top, bottom } of blocked) {
    xs.push(right, left - width);
    ys.push(bottom, top - height);
  }
  for (const top of ys) {
    const bottom = top + height;
    if (top < bounds.top || bottom > bounds.bottom) continue;
    for (const left of xs) {
      const right = left + width;
      if (left < bounds.left || right > bounds.right) continue;
      if (
        !blocked.some(
          (b) =>
            left < b.right &&
            right > b.left &&
            top < b.bottom &&
            bottom > b.top,
        )
      ) {
        return { left, right, top, bottom };
      }
    }
  }
}

function calloutLayouts(ctx, text) {
  const layouts = [];
  for (const available of [640, 470, 310, 220]) {
    const content = layoutText(ctx, text, available, { size: 32, maxLines: 8 });
    if (!content) continue;
    const width = Math.ceil(content.width) + padX * 2;
    const height = content.height + padY * 2;
    if (
      !layouts.some(
        (layout) => layout.width === width && layout.height === height,
      )
    ) {
      layouts.push({ content, width, height });
    }
    if (content.width <= 220 && content.lines.length === 1) break;
  }
  return layouts;
}

export function planCallouts(annotations) {
  const layouts = new WeakMap();
  return (ctx, frame, targets) => {
    // Most frames have no active callouts. Measure each cue only once per context.
    let blocked;
    for (const cue of annotations) {
      if (frame < cue.inFrame || frame >= cue.outFrame) continue;
      blocked ??= targets.map(({ x, y, width, height }) => ({
        left: Math.floor(x - targetGap),
        right: Math.ceil(x + width + targetGap),
        top: Math.floor(y - targetGap),
        bottom: Math.ceil(y + height + targetGap),
      }));
      let cache = layouts.get(ctx);
      if (!cache) layouts.set(ctx, (cache = new Map()));
      if (!cache.has(cue)) cache.set(cue, calloutLayouts(ctx, cue.text));
      const options = cache.get(cue);
      if (!options.length)
        throw new Error('Annotation is too long to display legibly');
      let box;
      let layout;
      for (const option of options) {
        box = placement(option, blocked);
        if (box) {
          layout = option;
          break;
        }
      }
      if (!box)
        throw new Error(
          'No room for annotation outside protected targets and subtitle bands',
        );
      ctx.fillStyle = colors.background;
      ctx.fillRect(box.left, box.top, layout.width, layout.height);
      ctx.fillStyle = colors.accent;
      ctx.fillRect(box.left, box.top, 5, layout.height);
      drawText(ctx, layout.content, box.left + padX, box.top + padY);
      blocked.push({
        left: box.left - targetGap,
        right: box.right + targetGap,
        top: box.top - targetGap,
        bottom: box.bottom + targetGap,
      });
    }
  };
}
