export const MIN_NAVIGATOR_WIDTH = 190;
export const MIN_COMPANION_WIDTH = 320;
export const MIN_STORY_WIDTH = 360;
export const MAX_COMPANION_PERCENT = 56;

export function workspacePaneWidths(width: number) {
  const navigator = Math.round(Math.max(220, Math.min(width / 6, 300)));
  const companion = Math.round(
    Math.max(MIN_COMPANION_WIDTH, Math.min(width / 4, 480)),
  );
  return { navigator, companion };
}
