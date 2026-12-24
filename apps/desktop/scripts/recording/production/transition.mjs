/** Opacity of this cut over the preceding cut; never changes timeline timing. */
export function transitionOpacity(cut, frame, enabled = true) {
  const { type, frames } = cut.transition;
  if (!enabled || type !== 'dissolve' || frame >= frames) return 1;
  // The preceding-only and incoming-only frames lie outside the overlap.
  return (frame + 1) / (frames + 1);
}
