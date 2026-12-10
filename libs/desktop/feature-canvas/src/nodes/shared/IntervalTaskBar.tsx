export const IntervalTaskBar = ({
  accent,
  textColor,
  window,
  start,
  deadline,
  standard,
}: {
  accent: string;
  textColor: string;
  window: string | null;
  start: string | undefined;
  deadline: string | undefined;
  standard: boolean;
}) => {
  const names = [start, deadline].filter(Boolean).join(' → ');
  const detail = (standard ? names || null : window) ?? '未设置';
  return (
    <span
      aria-label={`履行时段：${detail}`}
      data-start-attribute={start}
      data-end-attribute={deadline}
      data-node-shape="interval"
      title={detail}
      className={`flex w-full items-center gap-1 ${standard ? 'font-mono tabular-nums' : ''}`}
    >
      <span
        className="h-[6px] w-[6px] shrink-0 rounded-full"
        style={{ backgroundColor: accent }}
      />
      <span
        className="h-[4px] flex-1 rounded-full"
        style={{ backgroundColor: `${accent}66` }}
      />
      <span className="truncate text-[8px]" style={{ color: textColor }}>
        {detail === '未设置' ? '履行时段' : detail}
      </span>
      <span
        className="h-[4px] flex-1 rounded-full"
        style={{ backgroundColor: `${accent}66` }}
      />
      <span
        className="h-[6px] w-[6px] shrink-0 rounded-full"
        style={{ backgroundColor: accent }}
      />
    </span>
  );
};
