export const IntervalTaskBar = ({
  accent,
  textColor,
  window,
  start,
  deadline,
}: {
  accent: string;
  textColor: string;
  window: string | null;
  start: string | undefined;
  deadline: string | undefined;
}) => (
  <span
    aria-label={`履行时段：${window ?? '未设置'}`}
    data-start-attribute={start}
    data-end-attribute={deadline}
    data-node-shape="interval"
    title={window ?? undefined}
    className="mt-0.5 flex w-full items-center gap-1"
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
      {window ?? '履行时段'}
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
