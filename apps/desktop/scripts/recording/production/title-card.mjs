import {
  captionInset,
  colors,
  containsChinese,
  drawText,
  height,
  planCallouts,
  requiredLayout,
  width,
} from './callout.mjs';
import {
  cardBackground,
  cardLabel,
  graphicText,
  planComparison,
  sourceKind,
} from './comparison.mjs';

const hexDigest = /^[a-f0-9]{64}$/;

function reviewedBasis(source) {
  if (
    source?.type !== 'graphic' ||
    !Array.isArray(source.basis) ||
    !source.basis.length
  ) {
    throw new Error(
      'Cards require a graphic source with reviewed original basis',
    );
  }
  for (const basis of source.basis) {
    const { review } = basis ?? {};
    if (
      !sourceKind(basis?.type, false) ||
      !basis.run ||
      !basis.scene ||
      !basis.shot ||
      !hexDigest.test(basis.sha256 ?? '') ||
      !review?.reviewer ||
      !review.reviewedAt ||
      !hexDigest.test(review.sha256 ?? '')
    ) {
      throw new Error('Card basis must identify a reviewed original recording');
    }
  }
  return source.basis;
}

const mainX = 112;
const mainWidth = width - mainX * 2;

function titleLayout(ctx, { title, kicker, subtitle, sourceLabel, basis }) {
  const chinese = [title, kicker ?? '', subtitle ?? '', sourceLabel].some(
    containsChinese,
  );
  const categories = [
    ...new Set(basis.map(({ type }) => sourceKind(type, chinese))),
  ];
  const text = (value, size, field, options = {}) =>
    requiredLayout(ctx, value, mainWidth, { size, ...options }, field);
  const content = {
    marker: text(cardLabel(chinese), 25, 'Graphic label', { weight: 700 }),
    kicker:
      kicker && text(kicker, 31, 'Title kicker', { maxLines: 2, weight: 700 }),
    title: text(title, 100, 'Title', { minSize: 64, maxLines: 3, weight: 700 }),
    subtitle:
      subtitle &&
      text(subtitle, 42, 'Title subtitle', { minSize: 36, maxLines: 3 }),
    source: text(
      `${categories.join(' / ')} · ${sourceLabel}`,
      27,
      'Title source',
      { maxLines: 2 },
    ),
  };
  const top = captionInset + content.marker.height + 40;
  const bottom = height - captionInset - content.source.height - 36;
  const contentHeight =
    content.title.height +
    (content.kicker ? content.kicker.height + 18 : 0) +
    (content.subtitle ? content.subtitle.height + 20 : 0);
  if (contentHeight > bottom - top)
    throw new Error('Title contents do not fit between the subtitle bands');
  content.y = Math.floor((bottom + top - contentHeight) / 2);
  return content;
}

function planTitle(checked) {
  const cache = new WeakMap();
  return (ctx) => {
    if (!cache.has(ctx)) cache.set(ctx, titleLayout(ctx, checked));
    const { marker, title, kicker, subtitle, source, y } = cache.get(ctx);
    cardBackground(ctx);
    drawText(ctx, marker, mainX, captionInset + 12, colors.accent);
    let currentY = y;
    if (kicker) {
      drawText(ctx, kicker, mainX, currentY, colors.accent);
      currentY += kicker.height + 18;
    }
    drawText(ctx, title, mainX, currentY);
    if (subtitle)
      drawText(
        ctx,
        subtitle,
        mainX,
        currentY + title.height + 20,
        colors.secondary,
      );
    ctx.fillStyle = colors.rule;
    ctx.fillRect(
      mainX,
      height - captionInset - source.height - 25,
      mainWidth,
      1,
    );
    drawText(
      ctx,
      source,
      mainX,
      height - captionInset - source.height - 12,
      colors.secondary,
    );
  };
}

function planCard(graphic, source) {
  const basis = reviewedBasis(source);
  if (!graphic || !['title', 'comparison'].includes(graphic.type)) {
    throw new Error('Graphic type must be title or comparison');
  }
  const title = graphicText(graphic.title, 'title');
  const subtitle =
    graphic.subtitle === undefined
      ? undefined
      : graphicText(graphic.subtitle, 'subtitle');
  if (graphic.type === 'comparison')
    return planComparison({ title, subtitle, columns: graphic.columns }, basis);
  return planTitle({
    title,
    subtitle,
    basis,
    kicker:
      graphic.kicker === undefined
        ? undefined
        : graphicText(graphic.kicker, 'kicker'),
    sourceLabel: graphicText(graphic.sourceLabel, 'source label'),
  });
}

const noGraphics = () => undefined;

/**
 * Plan a cut from assembleProduction. Frame numbers are cut-local and targets
 * are protected output-space rectangles. A card replaces footage; use its own
 * reviewed copy instead of footage annotations.
 */
export function planGraphics(cut) {
  const { graphic, source, annotations, inFrame, outFrame } = cut;
  if (graphic === undefined && annotations.length === 0) return noGraphics;
  const label = `${source?.scene ?? 'unknown scene'} / ${cut.id}`;
  let render;
  try {
    if (graphic !== undefined) {
      if (annotations.length)
        throw new Error(
          'A full-frame card cannot also have footage annotations',
        );
      render = planCard(graphic, source);
    } else {
      render = planCallouts(annotations);
    }
  } catch (error) {
    throw new Error(`${label}: ${error.message}`, { cause: error });
  }
  const length = outFrame - inFrame;
  return (ctx, frame, targets = []) => {
    if (frame < 0 || frame >= length) return;
    ctx.save();
    try {
      ctx.resetTransform();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      render(ctx, frame, targets);
    } catch (error) {
      throw new Error(`${label}, frame ${frame}: ${error.message}`, {
        cause: error,
      });
    } finally {
      ctx.restore();
    }
  };
}
