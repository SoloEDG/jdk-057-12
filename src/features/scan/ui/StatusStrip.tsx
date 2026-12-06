import type { SegmentBounds } from "../model/coverage";

export function StatusStrip({
  segments,
  threshold,
  selected,
  onPick,
}: {
  segments: SegmentBounds[];
  threshold: number;
  selected?: { start: number; end: number };
  onPick: (start: number, end: number) => void;
}) {
  if (!segments.length) return null;
  return (
    <div className="status-strip" role="group" aria-label="整段时段判读">
      {segments.map((segment) => (
        <button
          key={segment.index}
          className={`strip-${segment.status}${
            selected && selected.start === segment.start && selected.end === segment.end
              ? " strip-selected"
              : ""
          }`}
          title={`${segment.start}–${segment.end} s · ${segment.low.toFixed(3)} – ${segment.high.toFixed(3)} · 门槛 ${threshold}`}
          onClick={() => onPick(segment.start, segment.end)}
        >
          <span>T+{segment.start}</span>
          <strong>
            {segment.low.toFixed(2)}–{segment.high.toFixed(2)}
          </strong>
        </button>
      ))}
    </div>
  );
}
