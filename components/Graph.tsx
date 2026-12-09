import type { Day } from "@/lib/stats";

const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS: [number, string][] = [[1, "Mon"], [3, "Wed"], [5, "Fri"]];

/**
 * Contribution graph laid out the way GitHub draws it on a profile:
 * month labels on top, Mon/Wed/Fri down the side, one column per week, legend underneath.
 * Server-safe (no hooks), so the landing page and the story can both use it.
 */
export default function Graph({ days, caption, animate = true }: { days: Day[]; caption?: React.ReactNode; animate?: boolean }) {
  const firstWeek = days[0]?.week ?? 0;
  const weeks = (days.at(-1)?.week ?? firstWeek) - firstWeek + 1;

  // A month label goes on the first week column where that month begins.
  const months: { col: number; label: string }[] = [];
  for (const d of days) {
    if (d.date.endsWith("-01") || d === days[0]) {
      const col = d.week - firstWeek;
      const label = MONTH_ABBR[Number(d.date.slice(5, 7)) - 1];
      // Skip a label that would collide with the previous one (e.g. a year starting late in a week).
      if (!months.length || col - months[months.length - 1].col >= 3) months.push({ col, label });
    }
  }

  return (
    <figure className="graph-box">
      {caption && <figcaption className="graph-caption">{caption}</figcaption>}
      <div className="graph-scroll">
        <div
          className={`graph${animate ? " animate" : ""}`}
          role="img"
          aria-label="Contribution graph for the year"
          style={{ ["--weeks" as string]: weeks }}
        >
          {months.map((m) => (
            <span key={m.label + m.col} className="graph-month" style={{ gridColumn: m.col + 2 }}>{m.label}</span>
          ))}
          {DAY_LABELS.map(([row, label]) => (
            <span key={label} className="graph-day" style={{ gridRow: row + 2 }}>{label}</span>
          ))}
          {days.map((d) => (
            <i
              key={d.date}
              className={`l${d.level}`}
              title={`${d.count} contribution${d.count === 1 ? "" : "s"} on ${d.date}`}
              style={{ gridColumn: d.week - firstWeek + 2, gridRow: d.weekday + 2, ["--w" as string]: d.week - firstWeek }}
            />
          ))}
        </div>
      </div>
      <div className="graph-legend" aria-hidden>
        Less <i className="l0" /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> More
      </div>
    </figure>
  );
}
