import {
  FLOW_HIGHLIGHT_STYLES,
  type FLOW_SEGMENT_LABELS,
} from './flowVisuals.js';

export function FlowDot({
  role,
  label,
}: {
  role: keyof typeof FLOW_SEGMENT_LABELS;
  label?: string;
}) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      title={label}
      className="size-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: FLOW_HIGHLIGHT_STYLES[role] }}
    />
  );
}
