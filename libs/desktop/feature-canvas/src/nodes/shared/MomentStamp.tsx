export const MomentStamp = ({
  accent,
  tint,
  textColor,
  time,
  label,
  attributeName,
  standard,
}: {
  accent: string;
  tint: string;
  textColor: string;
  time: string | null;
  label: string;
  attributeName: string | undefined;
  standard: boolean;
}) => {
  const detail = standard ? attributeName : time;
  return (
    <span
      aria-label={`${label}：${detail ?? '未设置'}`}
      data-time-attribute={attributeName}
      data-node-shape="moment"
      className={`inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-px text-[8px] font-semibold ${standard ? 'self-start font-mono tabular-nums' : ''}`}
      style={{ borderColor: accent, backgroundColor: tint, color: textColor }}
    >
      <span
        className="h-[6px] w-[6px] shrink-0 rounded-full border"
        style={{ borderColor: accent }}
      />
      <span className="truncate">
        {standard ? (detail ?? label) : detail ? `${label} · ${detail}` : label}
      </span>
    </span>
  );
};
