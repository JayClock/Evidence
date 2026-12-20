export function workspacePaneWidths(width: number) {
  return {
    navigator: Math.round(Math.max(254, Math.min(width * 0.19, 300))),
    companion: Math.round(Math.max(330, Math.min(width * 0.27, 480))),
  };
}
