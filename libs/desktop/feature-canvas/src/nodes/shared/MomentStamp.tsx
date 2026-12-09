export const MomentStamp = ({
  accent,
  tint,
  textColor,
  time,
  label,
  attributeName,
}: {
  accent: string;
  tint: string;
  textColor: string;
  time: string | null;
  label: string;
  attributeName: string | undefined;
}) => (
  <span
    aria-label={`${label}：${time ?? '未设置'}`}
    data-time-attribute={attributeName}
    data-node-shape="moment"
    className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-[1px] text-[8px] font-semibold"
    style={{ borderColor: accent, backgroundColor: tint, color: textColor }}
  >
    <span
      className="h-[6px] w-[6px] shrink-0 rounded-full border"
      style={{ borderColor: accent }}
    />
    <span className="truncate">
      {label}
      {time === null ? '' : ` · ${time}`}
    </span>
  </span>
);
