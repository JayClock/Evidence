export function workspacePaneWidths(width: number) {
  const navigator = Math.round(Math.max(254, Math.min(width * 0.19, 300)));
  const available = width - navigator;
  const story = Math.max(560, Math.min(Math.round(available * 0.52), 760));
  return { navigator, companion: Math.max(384, available - story) };
}
