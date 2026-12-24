import { clipOutside } from './highlight.mjs';

/** Render only recorded pointer positions and pointer-activated clicks. */
export function drawPointer(ctx, { pointer, click, highlights }) {
  if (!pointer && !click) return;
  ctx.save();
  if (click) {
    ctx.save();
    if (!click.pressed) {
      for (const { rect } of highlights) clipOutside(ctx, rect);
    }
    ctx.globalAlpha *= click.opacity;
    ctx.beginPath();
    ctx.arc(click.x, click.y, click.radius, 0, 2 * Math.PI);
    ctx.strokeStyle = '#382b17';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#ffcb69';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  if (pointer) {
    const { x, y, dx, dy } = pointer;
    ctx.translate(x, y);
    ctx.scale(dx, dy);
    ctx.lineJoin = 'round';
    // A hollow, small cursor and ring leave the pixels under the hotspot
    // readable; the glyph trails its tip rather than centering on a value.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 12);
    ctx.lineTo(9, 13);
    ctx.lineTo(13, 21);
    ctx.lineTo(10, 22);
    ctx.lineTo(6, 15);
    ctx.lineTo(1, 20);
    ctx.closePath();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}
