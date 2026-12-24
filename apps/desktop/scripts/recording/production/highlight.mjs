// Intersect the complements separately so intersecting targets stay protected
// too (one even-odd path would paint their overlap).
export function clipOutside(ctx, { x, y, width, height }) {
  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.rect(x, y, width, height);
  ctx.clip('evenodd');
}

/** Outline measured fields; dim only their surroundings, never their contents. */
export function drawHighlight(ctx, { highlights, targets }) {
  if (!highlights.length) return;
  const { width, height } = ctx.canvas;
  let left = width;
  let top = height;
  let right = 0;
  let bottom = 0;
  let strength = 0;
  ctx.save();
  for (const rect of targets) clipOutside(ctx, rect);
  for (const { rect, opacity } of highlights) {
    left = Math.min(left, rect.x);
    top = Math.min(top, rect.y);
    right = Math.max(right, rect.x + rect.width);
    bottom = Math.max(bottom, rect.y + rect.height);
    strength = Math.max(strength, opacity);
  }
  const inset = 24;
  left = Math.max(0, left - inset);
  top = Math.max(0, top - inset);
  right = Math.min(width, right + inset);
  bottom = Math.min(height, bottom + inset);
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * strength * 0.12;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, width, top);
  ctx.fillRect(0, bottom, width, height - bottom);
  ctx.fillRect(0, top, left, bottom - top);
  ctx.fillRect(right, top, width - right, bottom - top);

  ctx.lineJoin = 'round';
  const gap = 4;
  for (const {
    rect: { x, y, width: w, height: h },
    opacity,
  } of highlights) {
    ctx.globalAlpha = alpha * opacity;
    ctx.strokeStyle = '#382b17';
    ctx.lineWidth = 4;
    ctx.strokeRect(x - gap, y - gap, w + 2 * gap, h + 2 * gap);
    ctx.strokeStyle = '#ffcb69';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - gap, y - gap, w + 2 * gap, h + 2 * gap);
  }
  ctx.restore();
}
