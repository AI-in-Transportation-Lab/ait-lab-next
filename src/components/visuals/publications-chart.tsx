type PublicationsPerYearChartProps = {
  data: { year: number; count: number }[];
  highlightYear?: number;
};

const VB_W = 720;
const VB_H = 240;
const PAD = { top: 22, right: 8, bottom: 30, left: 8 };

/**
 * Publications per year as bars. The highlighted year is yellow, the rest a neutral ink tone.
 * Pure SVG and CSS, so it renders on the server and needs no client JS. Counts show on hover
 * and keyboard focus (a CSS :focus-visible / :hover rule on each bar group).
 */
export function PublicationsPerYearChart({ data, highlightYear }: PublicationsPerYearChartProps) {
  const rows = data.filter((d) => d.year > 0).sort((a, b) => a.year - b.year);
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((d) => d.count), 1);
  const total = rows.reduce((n, d) => n + d.count, 0);
  const first = rows[0].year;
  const last = rows[rows.length - 1].year;
  const innerW = VB_W - PAD.left - PAD.right;
  const innerH = VB_H - PAD.top - PAD.bottom;
  const slot = innerW / rows.length;
  const barW = Math.max(2, Math.min(34, slot * 0.64));
  const baseline = PAD.top + innerH;
  // Label every year when there is room, otherwise every second or fifth.
  const every = rows.length <= 12 ? 1 : rows.length <= 22 ? 2 : 5;
  // "509 publications from 2012 to 2026, shown by year. 2026 is highlighted." (the total, not a yearly rate)
  const caption = `${total} publications from ${first} to ${last}, shown by year.${
    highlightYear ? ` ${highlightYear} is highlighted.` : ""
  }`;

  return (
    <figure className="m-0">
      <style>{`
        .pub-bar .pub-count{opacity:0;transition:opacity 150ms var(--ease-road)}
        .pub-bar:hover .pub-count,.pub-bar:focus .pub-count{opacity:1}
        .pub-bar:focus{outline:none}
        .pub-bar:focus-visible .pub-ring{opacity:1}
        .pub-bar .pub-ring{opacity:0}
      `}</style>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        role="group"
        aria-label={caption}
        className="block h-auto w-full overflow-visible"
      >
        {[0.5, 1].map((f) => {
          const y = baseline - innerH * f;
          return <line key={f} x1={PAD.left} x2={VB_W - PAD.right} y1={y} y2={y} stroke="var(--line)" strokeWidth="1" />;
        })}
        <line x1={PAD.left} x2={VB_W - PAD.right} y1={baseline} y2={baseline} stroke="var(--line-strong)" strokeWidth="1" />
        {rows.map((d, i) => {
          const h = d.count === 0 ? 0 : Math.max(2, (d.count / max) * innerH);
          const cx = PAD.left + slot * i + slot / 2;
          const hi = d.year === highlightYear;
          return (
            <g
              key={d.year}
              className="pub-bar"
              tabIndex={0}
              role="img"
              aria-label={`${d.year}: ${d.count} publications`}
            >
              <rect x={cx - slot / 2} y={PAD.top - 18} width={slot} height={innerH + 18} fill="transparent" />
              <rect
                x={cx - barW / 2}
                y={baseline - h}
                width={barW}
                height={h}
                fill={hi ? "var(--paint)" : "var(--ink-3)"}
                fillOpacity={hi ? 1 : 0.55}
                stroke={hi ? "var(--paint-ink)" : "none"}
                strokeWidth={hi ? 1 : 0}
              />
              <rect
                className="pub-ring"
                x={cx - barW / 2 - 3}
                y={baseline - h - 3}
                width={barW + 6}
                height={h + 3}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2"
                rx="2"
              />
              <text
                className="pub-count"
                x={cx}
                y={baseline - h - 7}
                textAnchor="middle"
                fill="var(--ink)"
                fontFamily="var(--font-overpass-mono), ui-monospace, monospace"
                fontSize="13"
                style={{ fontVariantNumeric: "tabular-nums lining-nums" }}
              >
                {d.count}
              </text>
              {i % every === 0 || i === rows.length - 1 ? (
                <text
                  x={cx}
                  y={baseline + 20}
                  textAnchor="middle"
                  fill={hi ? "var(--ink)" : "var(--ink-3)"}
                  fontFamily="var(--font-overpass-mono), ui-monospace, monospace"
                  fontSize="12"
                  fontWeight={hi ? 600 : 400}
                  style={{ fontVariantNumeric: "tabular-nums lining-nums" }}
                >
                  {d.year}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <figcaption className="meta mt-2">{caption}</figcaption>
      <div className="sr-only">
        <table>
          <caption>Publications per year</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Publications</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.year}>
                <th scope="row">{d.year}</th>
                <td>{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
